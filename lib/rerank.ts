// LLM reranker on Groq: scores each (question, passage) pair jointly,
// like a cross-encoder, but using a small LLM so it runs on serverless.

import type Groq from "groq-sdk";
import type { Ranked } from "./retriever.ts";

export const RERANK_MODEL = "openai/gpt-oss-20b";

export async function llmRerank(
  groq: Groq,
  query: string,
  candidates: Ranked[]
): Promise<{ order: number[]; scores: number[] } | null> {
  if (candidates.length < 2) return null;
  const list = candidates
    .map((c, i) => `[${i}] ${c.title}: ${c.text.slice(0, 450)}`)
    .join("\n\n");
  try {
    const res = await groq.chat.completions.create({
      model: RERANK_MODEL,
      temperature: 0,
      max_completion_tokens: 700,
      reasoning_effort: "low",
      messages: [
        {
          role: "system",
          content:
            "You are a relevance grader for a medical search engine. For each passage, rate how well it helps answer the question on a 0-10 scale (10 = directly answers it, 0 = unrelated). Reply with JSON only, in the form {\"scores\":[s0,s1,...]} with one number per passage, in passage order.",
        },
        { role: "user", content: `Question: ${query}\n\nPassages:\n${list}` },
      ],
    });
    const text = res.choices[0]?.message?.content ?? "";
    const json = text.match(/\{[\s\S]*\}/)?.[0];
    if (!json) return null;
    const scores: unknown = JSON.parse(json).scores;
    if (!Array.isArray(scores) || scores.length !== candidates.length) return null;
    const s = scores.map((x) => (typeof x === "number" && isFinite(x) ? x : 0));
    // stable sort: ties keep the fused order
    const order = s.map((_, i) => i).sort((a, b) => s[b] - s[a] || a - b);
    return { order, scores: s };
  } catch {
    return null;
  }
}
