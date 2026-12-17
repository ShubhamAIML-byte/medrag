import Groq from "groq-sdk";
import type { UserDoc } from "@/lib/retriever.ts";
import { retrieve, isMode, defaultMode, MODE_LABELS } from "@/lib/pipeline.ts";
import { buildSystemPrompt, isEmergency, looksLikeInjection } from "@/lib/prompt.ts";
import { resolveModel } from "@/lib/models.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Msg = { role: "user" | "assistant"; content: string };

const MAX_MESSAGES = 10;
const MAX_MSG_CHARS = 4000;
const MAX_DOC_CHARS = 60_000;
const MAX_DOCS = 5;
const CONTEXT_PASSAGES = 4;

export async function POST(req: Request) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return Response.json(
      { error: "GROQ_API_KEY is not set. Add it to .env.local (local) or Vercel Environment Variables." },
      { status: 500 }
    );
  }

  let body: { messages?: Msg[]; model?: string; documents?: UserDoc[]; mode?: string };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const messages: Msg[] = (body.messages ?? [])
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .map((m) => ({ role: m.role, content: m.content.slice(0, MAX_MSG_CHARS) }))
    .slice(-MAX_MESSAGES);

  const lastUser = [...messages].reverse().find((m) => m.role === "user");
  if (!lastUser || !lastUser.content.trim()) {
    return Response.json({ error: "No user question provided" }, { status: 400 });
  }

  const documents: UserDoc[] = (body.documents ?? [])
    .filter((d) => typeof d?.text === "string")
    .slice(0, MAX_DOCS)
    .map((d) => ({ name: String(d.name ?? "document").slice(0, 100), text: d.text.slice(0, MAX_DOC_CHARS) }));

  const groq = new Groq({ apiKey });
  const mode = isMode(body.mode) ? body.mode : defaultMode();

  // 1) Retrieve (sparse / dense / hybrid / rerank)
  const retrieval = await retrieve(lastUser.content, { mode, userDocs: documents, depth: CONTEXT_PASSAGES, groq });
  const hits = retrieval.hits;
  const model = resolveModel(body.model);
  const injection = looksLikeInjection(lastUser.content);

  // 2) Augment + 3) Generate
  let completion;
  const tGen = performance.now();
  try {
    completion = await groq.chat.completions.create({
      model,
      messages: [{ role: "system", content: buildSystemPrompt(hits) }, ...messages],
      temperature: 0.2,
      max_completion_tokens: 1200,
      stream: true,
    });
  } catch (err: unknown) {
    const status = (err as { status?: number })?.status ?? 500;
    const message =
      status === 401
        ? "Invalid Groq API key."
        : status === 429
        ? "Groq rate limit reached. Wait a moment and try again."
        : status === 404
        ? `Model "${model}" is not available on Groq. Pick another model.`
        : (err as Error)?.message ?? "Groq request failed.";
    return Response.json({ error: message }, { status });
  }

  const meta = {
    model,
    mode: retrieval.modeUsed,
    modeLabel: MODE_LABELS[retrieval.modeUsed],
    notes: injection ? [...retrieval.notes, "Possible prompt-injection text detected; treated as a normal question."] : retrieval.notes,
    timingsMs: Object.fromEntries(Object.entries(retrieval.timingsMs).map(([k, v]) => [k, Math.round(v ?? 0)])),
    emergency: isEmergency(lastUser.content),
    sources: hits.map((h, i) => ({
      n: i + 1,
      title: h.title,
      source: h.source,
      score: Number(h.score.toFixed(3)),
      bm25Rank: h.bm25Rank,
      denseRank: h.denseRank,
      rerankScore: h.rerankScore,
      snippet: h.text.slice(0, 220) + (h.text.length > 220 ? "..." : ""),
    })),
  };

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        for await (const chunk of completion) {
          const text = chunk.choices[0]?.delta?.content;
          if (text) controller.enqueue(encoder.encode(text));
        }
      } catch {
        controller.enqueue(encoder.encode("\n\n_[The response stream was interrupted. Please try again.]_"));
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-MedRAG-Meta": encodeURIComponent(JSON.stringify(meta)),
      "Server-Timing": `retrieval;dur=${Math.round(retrieval.timingsMs.total)}, ttfb-gen;dur=${Math.round(performance.now() - tGen)}`,
    },
  });
}
