// Dense retrieval: Upstash Vector (serverless vector database).
// The index is created with a built-in embedding model, so we upsert and
// query plain text and Upstash computes the embeddings. Similarity is cosine:
//   cos(q, d) = q·d / (||q|| ||d||)

import { Index } from "@upstash/vector";
import { KB_CHUNKS, KB_CHUNK_BY_ID, type Ranked } from "./retriever.ts";

// Bump when the knowledge base or chunking changes, so the index is rebuilt.
export const NAMESPACE = "kb-v2";

type Meta = { docId: string; title: string; source: string };

// Vercel's Upstash integration may add a prefix to the variable names,
// so accept the exact names or any variable ending with them.
function envBySuffix(suffix: string): string | undefined {
  if (process.env[suffix]) return process.env[suffix];
  const key = Object.keys(process.env).find((k) => k.endsWith(suffix) && process.env[k]);
  return key ? process.env[key] : undefined;
}

export function vectorConfigured(): boolean {
  return Boolean(envBySuffix("UPSTASH_VECTOR_REST_URL") && envBySuffix("UPSTASH_VECTOR_REST_TOKEN")) ||
    Boolean(envBySuffix("VECTOR_REST_URL") && envBySuffix("VECTOR_REST_TOKEN"));
}

let client: Index<Meta> | null = null;
function index(): Index<Meta> {
  if (!client) {
    const url = envBySuffix("UPSTASH_VECTOR_REST_URL") ?? envBySuffix("VECTOR_REST_URL");
    const token = envBySuffix("UPSTASH_VECTOR_REST_TOKEN") ?? envBySuffix("VECTOR_REST_TOKEN");
    if (!url || !token) throw new Error("Upstash Vector is not configured");
    client = new Index<Meta>({ url, token });
  }
  return client;
}

let ensured: Promise<{ upserted: number }> | null = null;

// Indexes the knowledge base once per namespace version. Idempotent:
// chunk ids are stable, so re-running only overwrites the same vectors.
export function ensureIndexed(): Promise<{ upserted: number }> {
  if (!ensured) {
    ensured = (async () => {
      const info = await index().info();
      const ns = info.namespaces?.[NAMESPACE];
      const have = (ns?.vectorCount ?? 0) + (ns?.pendingVectorCount ?? 0);
      if (have >= KB_CHUNKS.length) return { upserted: 0 };
      const nsIndex = index().namespace(NAMESPACE);
      for (let i = 0; i < KB_CHUNKS.length; i += 50) {
        const batch = KB_CHUNKS.slice(i, i + 50).map((c) => ({
          id: c.id,
          data: `${c.title}. ${c.text}`,
          metadata: { docId: c.docId, title: c.title, source: c.source },
        }));
        await nsIndex.upsert(batch);
      }
      return { upserted: KB_CHUNKS.length };
    })().catch((e) => {
      ensured = null; // retry on the next request
      throw e;
    });
  }
  return ensured;
}

export async function indexStatus() {
  const info = await index().info();
  const ns = info.namespaces?.[NAMESPACE];
  return {
    namespace: NAMESPACE,
    expected: KB_CHUNKS.length,
    vectorCount: ns?.vectorCount ?? 0,
    pendingVectorCount: ns?.pendingVectorCount ?? 0,
    dimension: info.dimension,
    similarity: info.similarityFunction,
  };
}

export async function denseSearch(query: string, k = 20): Promise<Ranked[]> {
  await ensureIndexed();
  const res = await index().namespace(NAMESPACE).query({ data: query, topK: k, includeMetadata: true });
  return res
    .map((r) => {
      const c = KB_CHUNK_BY_ID.get(String(r.id));
      return c ? { ...c, score: r.score } : null;
    })
    .filter((x): x is Ranked => x !== null);
}
