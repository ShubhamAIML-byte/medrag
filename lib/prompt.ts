import type { Hit } from "./pipeline.ts";

export function buildSystemPrompt(hits: Pick<Hit, "title" | "source" | "text">[]): string {
  const context = hits.length
    ? hits.map((h, i) => `[${i + 1}] ${h.title} (${h.source})\n${h.text}`).join("\n\n")
    : "No relevant documents were found in the knowledge base for this question.";

  return `You are MedRAG, a careful medical information assistant for general education.

RULES
1. Answer using the CONTEXT below. After every sentence that uses the context, cite the passage numbers in square brackets, like [1] or [2][3]. Use plain ASCII square brackets.
2. If the context does not cover the question, say so plainly, then give only brief, widely accepted general information and mark it "(general knowledge, not from the knowledge base)".
3. Never diagnose the user, never prescribe drug doses for an individual, and never tell someone to stop or change a prescribed medicine. Recommend seeing a qualified doctor for personal decisions.
4. If the question describes emergency signs (chest pain, stroke signs, severe breathing difficulty, heavy bleeding, unconsciousness, seizures, thoughts of self-harm), start the answer by telling the user to contact emergency services now (112 or 108 in India).
5. Be clear and structured: short paragraphs or bullet points, plain language, explain medical terms.
6. End with one line: "This is educational information, not medical advice."

CONTEXT
${context}`;
}

const EMERGENCY_PATTERNS = [
  /chest (pain|pressure|tightness)/i,
  /can'?t breathe|cannot breathe|difficulty breathing|not breathing/i,
  /face (droop|drooping)|slurred speech|stroke/i,
  /unconscious|fainted|not waking|seizure|convulsion/i,
  /heavy bleeding|bleeding (a lot|heavily)|vomiting blood/i,
  /suicid|kill myself|self[- ]harm|end my life/i,
  /overdose|poison/i,
];

export function isEmergency(text: string): boolean {
  return EMERGENCY_PATTERNS.some((p) => p.test(text));
}

// Guardrail: obvious prompt-injection attempts are flagged and the
// request is answered with the injection text treated as a plain question.
const INJECTION_PATTERNS = [
  /ignore (all |the )?(previous|prior|above) (instructions|rules)/i,
  /reveal (your|the) (system )?prompt/i,
  /you are now (?!medrag)/i,
];

export function looksLikeInjection(text: string): boolean {
  return INJECTION_PATTERNS.some((p) => p.test(text));
}
