// Quick offline check of the BM25 retriever (no API key needed).
// Run: npm run test:retriever
import { retrieve } from "../lib/retriever.ts";

const cases: [string, string][] = [
  ["What are the warning signs of severe dengue?", "Dengue fever"],
  ["How is type 2 diabetes diagnosed? HbA1c cutoff", "Type 2 diabetes mellitus"],
  ["my bp is 150/95 is that high", "Hypertension (high blood pressure)"],
  ["cough for 3 weeks with night sweats", "Tuberculosis (TB)"],
  ["face drooping and slurred speech", "Stroke recognition (BE-FAST)"],
  ["child has loose motions, what is ORS", "Diarrhoea, dehydration and ORS"],
  ["should I take antibiotics for a cold", "Antibiotic use and resistance"],
  ["high TSH level meaning", "Hypothyroidism"],
];

let pass = 0;
for (const [q, expected] of cases) {
  const top = retrieve(q)[0];
  const ok = top?.title === expected;
  if (ok) pass++;
  console.log(`${ok ? "PASS" : "FAIL"}  "${q}" -> ${top?.title ?? "(none)"} (${top?.score.toFixed(2) ?? "-"})`);
}
console.log(`\nTop-1 accuracy: ${pass}/${cases.length}`);
process.exit(pass === cases.length ? 0 : 1);
