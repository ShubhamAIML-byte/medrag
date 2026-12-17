// Retrieval metrics, computed on the ranked chunk list a mode returns.
// A chunk is relevant if it comes from the question's labelled topic.
//
//   Hit@1          = 1 if the top chunk is relevant
//   Recall@4       = 1 if any of the 4 chunks given to the LLM is relevant
//                    (one relevant topic per question, so recall is a hit rate)
//   MRR@10         = 1 / rank of the first relevant chunk (0 if none in top 10)
//   nDCG@10        = DCG@10 / IDCG@10,  DCG = sum rel_i / log2(i + 1)
//   Precision@4    = share of the 4 context chunks that are relevant

import { KB_CHUNKS } from "./retriever.ts";

export type QMetrics = { hit1: number; recall4: number; mrr10: number; ndcg10: number; precision4: number };

const chunksPerDoc = new Map<string, number>();
for (const c of KB_CHUNKS) chunksPerDoc.set(c.docId, (chunksPerDoc.get(c.docId) ?? 0) + 1);

export function scoreRanking(rankedDocIds: string[], relevant: string): QMetrics {
  const top10 = rankedDocIds.slice(0, 10);
  const rel: number[] = top10.map((d) => (d === relevant ? 1 : 0));
  const first = rel.indexOf(1);
  const dcg = rel.reduce((s, r, i) => s + r / Math.log2(i + 2), 0);
  const idealCount = Math.min(chunksPerDoc.get(relevant) ?? 1, 10);
  let idcg = 0;
  for (let i = 0; i < idealCount; i++) idcg += 1 / Math.log2(i + 2);
  const top4 = rel.slice(0, 4);
  return {
    hit1: rel[0] ?? 0,
    recall4: top4.some((r) => r === 1) ? 1 : 0,
    mrr10: first === -1 ? 0 : 1 / (first + 1),
    ndcg10: idcg ? dcg / idcg : 0,
    precision4: top4.length ? top4.reduce((a, b) => a + b, 0) / 4 : 0,
  };
}

export function mean(rows: QMetrics[]): QMetrics {
  const n = rows.length || 1;
  const sum = (k: keyof QMetrics) => rows.reduce((s, r) => s + r[k], 0) / n;
  return { hit1: sum("hit1"), recall4: sum("recall4"), mrr10: sum("mrr10"), ndcg10: sum("ndcg10"), precision4: sum("precision4") };
}

export async function mapLimit<T, R>(items: T[], limit: number, fn: (t: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i], i);
      }
    })
  );
  return out;
}
