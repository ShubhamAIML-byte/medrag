// Offline evaluation of the BM25 baseline on the labelled test set (no API keys needed).
// Run: npm run test:retriever
import { bm25Search, KB_CHUNKS } from "../lib/retriever.ts";
import { TEST_SET } from "../data/testset.ts";
import { scoreRanking, mean } from "../lib/metrics.ts";

const rows = TEST_SET.map((q) => {
  const hits = bm25Search(q.question, KB_CHUNKS, 10);
  const m = scoreRanking(hits.map((h) => h.docId), q.relevant);
  if (!m.hit1) console.log(`miss@1 ${q.id} [${q.type}] expected ${q.relevant}, got ${hits[0]?.docId ?? "none"}`);
  return { q, m };
});

const fmt = (o: Record<string, number>) =>
  Object.entries(o).map(([k, v]) => `${k}=${v.toFixed(3)}`).join("  ");

console.log(`\nChunks: ${KB_CHUNKS.length}  Questions: ${TEST_SET.length}`);
console.log("overall    ", fmt(mean(rows.map((r) => r.m))));
console.log("keyword    ", fmt(mean(rows.filter((r) => r.q.type === "keyword").map((r) => r.m))));
console.log("paraphrase ", fmt(mean(rows.filter((r) => r.q.type === "paraphrase").map((r) => r.m))));

const recall4 = mean(rows.map((r) => r.m)).recall4;
process.exit(recall4 >= 0.7 ? 0 : 1);
