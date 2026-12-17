// Retrieval pipeline with four switchable modes (the ablation variants):
//   bm25          - sparse keyword search only (baseline)
//   dense         - Upstash Vector semantic search only
//   hybrid        - BM25 + dense merged with reciprocal rank fusion
//   hybrid_rerank - hybrid, then the top candidates are reranked by an LLM
//
// Reciprocal rank fusion:  RRF(d) = sum over lists r of 1 / (k + rank_r(d)),  k = 60

import type Groq from "groq-sdk";
import { KB_CHUNKS, bm25Search, chunksFromUploads, type Ranked, type UserDoc } from "./retriever.ts";
import { denseSearch, vectorConfigured } from "./vector.ts";
import { llmRerank } from "./rerank.ts";
import { MODES, MODE_LABELS, isMode, type Mode } from "./modes.ts";

export { MODES, MODE_LABELS, isMode, type Mode };

const RRF_K = 60;
const CANDIDATES = 20; // depth of each first-stage list
const RERANK_POOL = 10; // how many fused candidates the reranker sees

export type Hit = Ranked & {
  bm25Rank?: number;
  denseRank?: number;
  rrf?: number;
  rerankScore?: number;
};

export type RetrievalResult = {
  hits: Hit[]; // ranked, up to `depth`
  modeRequested: Mode;
  modeUsed: Mode;
  timingsMs: { bm25?: number; dense?: number; fusion?: number; rerank?: number; total: number };
  notes: string[];
};

export function defaultMode(): Mode {
  return vectorConfigured() ? "hybrid_rerank" : "bm25";
}

export function rrfFuse(lists: { name: "bm25" | "dense"; hits: Ranked[] }[]): Hit[] {
  const byId = new Map<string, Hit>();
  for (const { name, hits } of lists) {
    hits.forEach((h, i) => {
      const rank = i + 1;
      const cur = byId.get(h.id) ?? { ...h, score: 0, rrf: 0 };
      cur.rrf = (cur.rrf ?? 0) + 1 / (RRF_K + rank);
      if (name === "bm25") cur.bm25Rank = rank;
      else cur.denseRank = rank;
      byId.set(h.id, cur);
    });
  }
  return [...byId.values()]
    .map((h) => ({ ...h, score: h.rrf ?? 0 }))
    .sort((a, b) => b.score - a.score);
}

const now = () => performance.now();

export async function retrieve(
  query: string,
  opts: { mode: Mode; userDocs?: UserDoc[]; depth?: number; groq?: Groq }
): Promise<RetrievalResult> {
  const t0 = now();
  const depth = opts.depth ?? 4;
  const notes: string[] = [];
  let mode = opts.mode;

  if (mode !== "bm25" && !vectorConfigured()) {
    notes.push("Vector database not configured: fell back to BM25.");
    mode = "bm25";
  }
  if (mode === "hybrid_rerank" && !opts.groq) {
    notes.push("No Groq client for reranking: used hybrid without rerank.");
    mode = "hybrid";
  }

  const corpus = [...KB_CHUNKS, ...chunksFromUploads(opts.userDocs ?? [])];
  const timings: RetrievalResult["timingsMs"] = { total: 0 };

  let bm25: Ranked[] = [];
  let dense: Ranked[] = [];

  if (mode !== "dense") {
    const t = now();
    bm25 = bm25Search(query, corpus, CANDIDATES);
    timings.bm25 = now() - t;
  }
  if (mode !== "bm25") {
    const t = now();
    try {
      dense = await denseSearch(query, CANDIDATES);
    } catch (e) {
      notes.push(`Dense search failed (${(e as Error).message}): used BM25.`);
      mode = "bm25";
      if (!bm25.length) bm25 = bm25Search(query, corpus, CANDIDATES);
    }
    timings.dense = now() - t;
  }
  if (mode === "dense" && opts.userDocs?.length) {
    notes.push("Dense-only mode searches the knowledge base; uploads are searched in BM25 and hybrid modes.");
  }

  let hits: Hit[];
  if (mode === "bm25") {
    hits = bm25.map((h, i) => ({ ...h, bm25Rank: i + 1 }));
  } else if (mode === "dense") {
    hits = dense.map((h, i) => ({ ...h, denseRank: i + 1 }));
  } else {
    const t = now();
    hits = rrfFuse([
      { name: "bm25", hits: bm25 },
      { name: "dense", hits: dense },
    ]);
    timings.fusion = now() - t;

    if (mode === "hybrid_rerank" && opts.groq) {
      const t2 = now();
      const pool = hits.slice(0, RERANK_POOL);
      const rr = await llmRerank(opts.groq, query, pool);
      timings.rerank = now() - t2;
      if (rr) {
        const reranked = rr.order.map((i) => ({ ...pool[i], rerankScore: rr.scores[i] }));
        hits = [...reranked, ...hits.slice(RERANK_POOL)];
      } else {
        notes.push("Reranker unavailable for this query: kept fused order.");
      }
    }
  }

  timings.total = now() - t0;
  return { hits: hits.slice(0, depth), modeRequested: opts.mode, modeUsed: mode, timingsMs: timings, notes };
}
