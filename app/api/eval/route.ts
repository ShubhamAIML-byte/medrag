import Groq from "groq-sdk";
import { TEST_SET, type TestQuestion } from "@/data/testset.ts";
import { retrieve, MODES, MODE_LABELS, isMode, type Mode } from "@/lib/pipeline.ts";
import { scoreRanking, mean, mapLimit, type QMetrics } from "@/lib/metrics.ts";
import { buildSystemPrompt } from "@/lib/prompt.ts";
import { DEFAULT_MODEL } from "@/lib/models.ts";
import { vectorConfigured } from "@/lib/vector.ts";
import { KB_CHUNKS } from "@/lib/retriever.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const round = (x: number, d = 3) => Number(x.toFixed(d));
const roundAll = (m: QMetrics) =>
  Object.fromEntries(Object.entries(m).map(([k, v]) => [k, round(v)])) as QMetrics;

// GET /api/eval?suite=retrieval[&modes=bm25,dense]   -> ablation over the 50-question test set
// GET /api/eval?suite=answers[&n=10]                  -> generation quality judged by an LLM
export async function GET(req: Request) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return Response.json({ error: "GROQ_API_KEY is not set" }, { status: 500 });
  const groq = new Groq({ apiKey });
  const url = new URL(req.url);
  const suite = url.searchParams.get("suite") ?? "retrieval";

  if (suite === "answers") {
    const n = Math.min(Math.max(Number(url.searchParams.get("n") ?? 10) || 10, 2), 20);
    return Response.json(await answerSuite(groq, n));
  }

  const requested = (url.searchParams.get("modes") ?? MODES.join(","))
    .split(",")
    .filter(isMode);
  const modes: Mode[] = vectorConfigured() ? requested : requested.filter((m) => m === "bm25");
  return Response.json(await retrievalSuite(groq, modes));
}

async function retrievalSuite(groq: Groq, modes: Mode[]) {
  const started = Date.now();
  const results = [];
  const perQuestion: Record<string, Record<string, { top: string; hit1: number; mrr10: number }>> = {};

  for (const mode of modes) {
    const limit = mode === "hybrid_rerank" ? 5 : 8;
    const rows = await mapLimit(TEST_SET, limit, async (q) => {
      const r = await retrieve(q.question, { mode, depth: 10, groq });
      const m = scoreRanking(r.hits.map((h) => h.docId), q.relevant);
      return { q, m, ms: r.timingsMs.total, modeUsed: r.modeUsed, top: r.hits[0]?.docId ?? "-" };
    });
    const fellBack = rows.filter((r) => r.modeUsed !== mode).length;
    const byType = (t: TestQuestion["type"]) => roundAll(mean(rows.filter((r) => r.q.type === t).map((r) => r.m)));
    const latencies = rows.map((r) => r.ms).sort((a, b) => a - b);
    results.push({
      mode,
      label: MODE_LABELS[mode],
      overall: roundAll(mean(rows.map((r) => r.m))),
      keyword: byType("keyword"),
      paraphrase: byType("paraphrase"),
      latencyMs: {
        mean: Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length),
        p50: Math.round(latencies[Math.floor(latencies.length * 0.5)]),
        p95: Math.round(latencies[Math.min(latencies.length - 1, Math.floor(latencies.length * 0.95))]),
      },
      fellBack,
    });
    for (const r of rows) {
      perQuestion[r.q.id] ??= {};
      perQuestion[r.q.id][mode] = { top: r.top, hit1: r.m.hit1, mrr10: round(r.m.mrr10) };
    }
  }

  return {
    suite: "retrieval",
    ranAt: new Date().toISOString(),
    durationS: round((Date.now() - started) / 1000, 1),
    testSet: { questions: TEST_SET.length, keyword: TEST_SET.filter((q) => q.type === "keyword").length, paraphrase: TEST_SET.filter((q) => q.type === "paraphrase").length },
    corpus: { chunks: KB_CHUNKS.length },
    results,
    perQuestion,
  };
}

const JUDGE_SYSTEM = `You evaluate answers from a retrieval-augmented medical assistant.
Given a QUESTION, the CONTEXT passages the assistant was given, and its ANSWER:
1. List each factual claim in the ANSWER (skip the disclaimer line, greetings and advice to see a doctor).
2. Mark each claim supported=true only if the CONTEXT states or directly implies it.
3. Rate relevance 1-5: how well the ANSWER addresses the QUESTION (5 = fully).
Reply with JSON only: {"claims":[{"claim":"...","supported":true}],"relevance":5}`;

async function answerSuite(groq: Groq, n: number) {
  const started = Date.now();
  const step = TEST_SET.length / n;
  const picked = Array.from({ length: n }, (_, i) => TEST_SET[Math.floor(i * step)]);

  const rows = await mapLimit(picked, 3, async (q) => {
    const r = await retrieve(q.question, { mode: vectorConfigured() ? "hybrid_rerank" : "bm25", depth: 4, groq });
    const context = buildSystemPrompt(r.hits);
    const gen = await groq.chat.completions.create({
      model: DEFAULT_MODEL,
      temperature: 0.2,
      max_completion_tokens: 900,
      messages: [
        { role: "system", content: context },
        { role: "user", content: q.question },
      ],
    });
    const answer = gen.choices[0]?.message?.content ?? "";
    const passages = r.hits.map((h, i) => `[${i + 1}] ${h.text}`).join("\n\n");
    let claims: { claim: string; supported: boolean }[] = [];
    let relevance = 0;
    try {
      const j = await groq.chat.completions.create({
        model: DEFAULT_MODEL,
        temperature: 0,
        max_completion_tokens: 1500,
        reasoning_effort: "low",
        messages: [
          { role: "system", content: JUDGE_SYSTEM },
          { role: "user", content: `QUESTION: ${q.question}\n\nCONTEXT:\n${passages}\n\nANSWER:\n${answer}` },
        ],
      });
      const raw = j.choices[0]?.message?.content ?? "";
      const parsed = JSON.parse(raw.match(/\{[\s\S]*\}/)?.[0] ?? "{}");
      claims = Array.isArray(parsed.claims) ? parsed.claims : [];
      relevance = Number(parsed.relevance) || 0;
    } catch {
      /* judged as unparseable; counted below */
    }
    const supported = claims.filter((c) => c.supported === true).length;
    return {
      id: q.id,
      question: q.question,
      faithfulness: claims.length ? supported / claims.length : null,
      claims: claims.length,
      supported,
      relevance,
      cites: /\[\d+\]/.test(answer) ? 1 : 0,
      topicRetrieved: r.hits.some((h) => h.docId === q.relevant) ? 1 : 0,
    };
  });

  const judged = rows.filter((r) => r.faithfulness !== null);
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  return {
    suite: "answers",
    ranAt: new Date().toISOString(),
    durationS: round((Date.now() - started) / 1000, 1),
    generatorModel: DEFAULT_MODEL,
    judgeModel: DEFAULT_MODEL,
    retrievalMode: vectorConfigured() ? "hybrid_rerank" : "bm25",
    summary: {
      questions: rows.length,
      judged: judged.length,
      faithfulness: round(avg(judged.map((r) => r.faithfulness as number))),
      claimsSupported: `${judged.reduce((s, r) => s + r.supported, 0)}/${judged.reduce((s, r) => s + r.claims, 0)}`,
      answerRelevance: round(avg(rows.filter((r) => r.relevance).map((r) => r.relevance)), 2),
      citationRate: round(avg(rows.map((r) => r.cites))),
      contextHasRightTopic: round(avg(rows.map((r) => r.topicRetrieved))),
    },
    rows,
  };
}
