// BM25 retriever: the "R" in RAG. Pure TypeScript, no vector DB or
// embedding API needed, so it runs inside a Vercel serverless function.
//
// BM25 score of document D for query Q = q1..qn:
//   score(D,Q) = sum_i IDF(qi) * f(qi,D)*(k1+1) / ( f(qi,D) + k1*(1 - b + b*|D|/avgdl) )
//   IDF(qi)    = ln( (N - n(qi) + 0.5) / (n(qi) + 0.5) + 1 )

import { KNOWLEDGE_BASE, type KBDoc } from "../data/knowledge.ts";

export type Chunk = { id: string; title: string; source: string; text: string };
export type Hit = Chunk & { score: number };
export type UserDoc = { name: string; text: string };

const K1 = 1.5;
const B = 0.75;
const CHUNK_CHARS = 900;
const CHUNK_OVERLAP = 150;

const STOPWORDS = new Set(
  ("a an and are as at be been but by can do does for from has have how i if in into is it its " +
    "me my of on or should so than that the their them then there these they this to was what when " +
    "which who why will with you your about after before also any could did get got had he her him his " +
    "she some such we were would").split(" ")
);

// Small synonym map so lay terms match clinical terms.
const SYNONYMS: Record<string, string[]> = {
  sugar: ["glucose", "diabetes"],
  bp: ["blood", "pressure", "hypertension"],
  tb: ["tuberculosis"],
  thyroid: ["hypothyroidism", "tsh"],
  loose: ["diarrhoea"],
  motion: ["diarrhoea"],
  diarrhea: ["diarrhoea"],
  anemia: ["anaemia"],
  hemoglobin: ["haemoglobin"],
  headache: ["migraine"],
  breathless: ["breath", "breathlessness"],
};

export function tokenize(text: string): string[] {
  const base = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOPWORDS.has(t))
    .map(stem);
  const out: string[] = [];
  for (const t of base) {
    out.push(t);
    for (const s of SYNONYMS[t] ?? []) out.push(stem(s));
  }
  return out;
}

// Very light suffix stripping (good enough for a small medical corpus).
function stem(t: string): string {
  if (t.length > 5 && t.endsWith("ies")) return t.slice(0, -3) + "y";
  if (t.length > 4 && t.endsWith("es") && !t.endsWith("sses")) return t.slice(0, -2);
  if (t.length > 3 && t.endsWith("s") && !t.endsWith("ss")) return t.slice(0, -1);
  return t;
}

export function chunkText(text: string, size = CHUNK_CHARS, overlap = CHUNK_OVERLAP): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= size) return clean ? [clean] : [];
  const chunks: string[] = [];
  let start = 0;
  while (start < clean.length) {
    let end = Math.min(start + size, clean.length);
    // try to end on a sentence boundary
    const dot = clean.lastIndexOf(". ", end);
    if (end < clean.length && dot > start + size * 0.5) end = dot + 1;
    chunks.push(clean.slice(start, end).trim());
    if (end >= clean.length) break;
    start = Math.max(end - overlap, start + 1);
  }
  return chunks;
}

function kbToChunks(docs: KBDoc[]): Chunk[] {
  return docs.flatMap((d) =>
    chunkText(d.text).map((text, i) => ({
      id: `${d.id}#${i}`,
      title: d.title,
      source: d.source,
      text,
    }))
  );
}

function userDocsToChunks(docs: UserDoc[]): Chunk[] {
  return docs.flatMap((d, di) =>
    chunkText(d.text).map((text, i) => ({
      id: `upload-${di}#${i}`,
      title: d.name,
      source: "Your uploaded document",
      text,
    }))
  );
}

const KB_CHUNKS = kbToChunks(KNOWLEDGE_BASE);

export function retrieve(query: string, userDocs: UserDoc[] = [], k = 4, minScore = 0.5): Hit[] {
  const corpus = [...KB_CHUNKS, ...userDocsToChunks(userDocs)];
  if (!corpus.length) return [];

  const docTokens = corpus.map((c) => tokenize(`${c.title} ${c.text}`));
  const N = corpus.length;
  const avgdl = docTokens.reduce((s, t) => s + t.length, 0) / N;

  // document frequency
  const df = new Map<string, number>();
  for (const toks of docTokens) for (const t of new Set(toks)) df.set(t, (df.get(t) ?? 0) + 1);

  const qTerms = [...new Set(tokenize(query))];
  const scored: Hit[] = corpus.map((c, i) => {
    const toks = docTokens[i];
    const tf = new Map<string, number>();
    for (const t of toks) tf.set(t, (tf.get(t) ?? 0) + 1);
    let score = 0;
    for (const q of qTerms) {
      const f = tf.get(q) ?? 0;
      if (!f) continue;
      const n = df.get(q) ?? 0;
      const idf = Math.log((N - n + 0.5) / (n + 0.5) + 1);
      score += (idf * f * (K1 + 1)) / (f + K1 * (1 - B + (B * toks.length) / avgdl));
    }
    return { ...c, score };
  });

  return scored
    .filter((h) => h.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}
