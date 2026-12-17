import Groq from "groq-sdk";
import { retrieve, type UserDoc } from "@/lib/retriever.ts";
import { buildSystemPrompt, isEmergency } from "@/lib/prompt.ts";
import { resolveModel } from "@/lib/models.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Msg = { role: "user" | "assistant"; content: string };

const MAX_MESSAGES = 10; // conversation memory sent to the LLM
const MAX_MSG_CHARS = 4000;
const MAX_DOC_CHARS = 60_000; // per uploaded document
const MAX_DOCS = 5;

export async function POST(req: Request) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return Response.json(
      { error: "GROQ_API_KEY is not set. Add it to .env.local (local) or Vercel Environment Variables." },
      { status: 500 }
    );
  }

  let body: { messages?: Msg[]; model?: string; documents?: UserDoc[] };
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

  // 1) Retrieve  2) Augment the prompt  3) Generate with Groq
  const hits = retrieve(lastUser.content, documents, 4);
  const model = resolveModel(body.model);
  const groq = new Groq({ apiKey });

  let completion;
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
    emergency: isEmergency(lastUser.content),
    sources: hits.map((h, i) => ({
      n: i + 1,
      title: h.title,
      source: h.source,
      score: Number(h.score.toFixed(2)),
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
    },
  });
}
