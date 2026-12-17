// Retrieval modes (the ablation variants). Kept free of server imports so the UI can use it.
export const MODES = ["bm25", "dense", "hybrid", "hybrid_rerank"] as const;
export type Mode = (typeof MODES)[number];
export const MODE_LABELS: Record<Mode, string> = {
  bm25: "BM25 only (baseline)",
  dense: "Dense only (Upstash Vector)",
  hybrid: "Hybrid (RRF)",
  hybrid_rerank: "Hybrid (RRF) + LLM rerank",
};
export function isMode(x: unknown): x is Mode {
  return typeof x === "string" && (MODES as readonly string[]).includes(x);
}
