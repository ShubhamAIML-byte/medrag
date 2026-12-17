import { vectorConfigured, indexStatus, ensureIndexed } from "@/lib/vector.ts";
import { defaultMode } from "@/lib/pipeline.ts";
import { KB_CHUNKS } from "@/lib/retriever.ts";
import { KNOWLEDGE_BASE } from "@/data/knowledge.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Health/status endpoint: what the app is configured with, and the vector index state.
// Calling it also builds the vector index the first time (idempotent).
export async function GET() {
  const base = {
    groqConfigured: Boolean(process.env.GROQ_API_KEY),
    vectorConfigured: vectorConfigured(),
    defaultMode: defaultMode(),
    knowledgeBase: { topics: KNOWLEDGE_BASE.length, chunks: KB_CHUNKS.length },
  };
  if (!base.vectorConfigured) return Response.json(base);
  try {
    const build = await ensureIndexed();
    return Response.json({ ...base, index: { ...(await indexStatus()), upsertedNow: build.upserted } });
  } catch (e) {
    return Response.json({ ...base, indexError: (e as Error).message }, { status: 200 });
  }
}
