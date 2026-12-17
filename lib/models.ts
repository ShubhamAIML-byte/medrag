// Groq production/preview models current as of Dec 2026.
// Llama 3.3 70B and Llama 3.1 8B were retired by Groq on 16 Aug 2026.
// Check https://console.groq.com/docs/models if a model stops working.
export const MODELS = [
  { id: "openai/gpt-oss-120b", label: "GPT-OSS 120B (best quality)" },
  { id: "openai/gpt-oss-20b", label: "GPT-OSS 20B (fastest)" },
  { id: "qwen/qwen3.6-27b", label: "Qwen3.6 27B" },
] as const;

export const DEFAULT_MODEL = MODELS[0].id;

export function resolveModel(requested?: string): string {
  const ids = MODELS.map((m) => m.id as string);
  if (requested && ids.includes(requested)) return requested;
  const envModel = process.env.GROQ_MODEL;
  if (envModel && ids.includes(envModel)) return envModel;
  return DEFAULT_MODEL;
}
