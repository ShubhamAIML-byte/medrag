"use client";

import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { MODELS, DEFAULT_MODEL } from "@/lib/models.ts";
import { MODES, MODE_LABELS, type Mode } from "@/lib/modes.ts";

type Source = {
  n: number;
  title: string;
  source: string;
  score: number;
  snippet: string;
  bm25Rank?: number;
  denseRank?: number;
  rerankScore?: number;
};
type Msg = {
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
  emergency?: boolean;
  model?: string;
  ms?: number;
  modeLabel?: string;
  notes?: string[];
  timingsMs?: Record<string, number>;
};
type Status = { vectorConfigured: boolean; defaultMode: Mode; knowledgeBase: { topics: number; chunks: number } };

const PIPELINE_STEPS: Record<Mode, string[]> = {
  bm25: ["Question → BM25 keyword search", "Top-4 passages → prompt", "Groq LLM → cited answer"],
  dense: ["Question → embedding → Upstash Vector", "Top-4 passages → prompt", "Groq LLM → cited answer"],
  hybrid: ["BM25 top 20 + Upstash Vector top 20", "Reciprocal rank fusion", "Top-4 passages → Groq LLM"],
  hybrid_rerank: [
    "BM25 top 20 + Upstash Vector top 20",
    "Reciprocal rank fusion → top 10",
    "Groq LLM reranker → best 4",
    "Groq LLM → cited answer",
  ],
};

function provenance(s: Source): string {
  const parts: string[] = [];
  if (s.bm25Rank) parts.push(`BM25 #${s.bm25Rank}`);
  if (s.denseRank) parts.push(`Vector #${s.denseRank}`);
  if (s.rerankScore !== undefined) parts.push(`rerank ${s.rerankScore}/10`);
  return parts.join(" · ");
}
type Doc = { name: string; text: string };

const EXAMPLES = [
  "What are the warning signs of severe dengue?",
  "How is type 2 diabetes diagnosed?",
  "What do the BE-FAST stroke signs mean?",
  "When should I worry about a fever?",
];

// Some reasoning models emit <think>...</think>; hide it from the chat.
const stripThinking = (t: string) => t.replace(/<think>[\s\S]*?(<\/think>|$)/g, "").trimStart();

export default function Home() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [model, setModel] = useState<string>(DEFAULT_MODEL);
  const [docs, setDocs] = useState<Doc[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [mode, setMode] = useState<Mode | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then((s: Status) => {
        setStatus(s);
        setMode((m) => m ?? s.defaultMode);
      })
      .catch(() => setMode((m) => m ?? "bm25"));
  }, []);

  const activeMode: Mode = mode ?? "bm25";

  // Block body on purpose: newer Chrome returns a Promise from scrollIntoView,
  // and React would try to call a returned value as the effect's cleanup.
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  async function onFiles(files: FileList | null) {
    if (!files) return;
    const added: Doc[] = [];
    for (const f of Array.from(files).slice(0, 5)) {
      if (!/\.(txt|md|csv)$/i.test(f.name)) continue;
      added.push({ name: f.name, text: await f.text() });
    }
    setDocs((d) => [...d, ...added].slice(0, 5));
  }

  async function send(question: string) {
    const q = question.trim();
    if (!q || loading) return;
    setError(null);
    setInput("");
    const history: Msg[] = [...messages, { role: "user", content: q }];
    setMessages([...history, { role: "assistant", content: "" }]);
    setLoading(true);
    const t0 = performance.now();

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          mode: activeMode,
          documents: docs,
          messages: history.map(({ role, content }) => ({ role, content })),
        }),
      });

      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? `Request failed (${res.status})`);
      }

      const metaRaw = res.headers.get("X-MedRAG-Meta");
      const meta = metaRaw ? JSON.parse(decodeURIComponent(metaRaw)) : {};

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let text = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        text += decoder.decode(value, { stream: true });
        setMessages((m) => {
          const copy = [...m];
          copy[copy.length - 1] = {
            role: "assistant",
            content: stripThinking(text),
            sources: meta.sources,
            emergency: meta.emergency,
            model: meta.model,
            modeLabel: meta.modeLabel,
            notes: meta.notes,
            timingsMs: meta.timingsMs,
          };
          return copy;
        });
      }
      const ms = Math.round(performance.now() - t0);
      setMessages((m) => {
        const copy = [...m];
        copy[copy.length - 1] = { ...copy[copy.length - 1], ms };
        return copy;
      });
    } catch (e) {
      setError((e as Error).message);
      setMessages((m) => m.slice(0, -1));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="app">
      <aside className={`sidebar ${menuOpen ? "open" : ""}`}>
        <div className="brand">
          <h1>
            Med<span>RAG</span>
          </h1>
          <button
            className="menu-toggle"
            onClick={() => setMenuOpen((o) => !o)}
            aria-expanded={menuOpen}
          >
            {menuOpen ? "Close ▴" : "Settings ▾"}
          </button>
        </div>
        <div className="sidebar-body">
        <p className="tag">Medical Q&amp;A with retrieval-augmented generation on Groq</p>

        <label className="label">Model</label>
        <select value={model} onChange={(e) => setModel(e.target.value)}>
          {MODELS.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>

        <label className="label">Retrieval</label>
        <select value={activeMode} onChange={(e) => setMode(e.target.value as Mode)}>
          {MODES.map((m) => (
            <option key={m} value={m} disabled={m !== "bm25" && status !== null && !status.vectorConfigured}>
              {MODE_LABELS[m]}
            </option>
          ))}
        </select>
        {status && !status.vectorConfigured && (
          <small className="hint">Vector database not connected: BM25 only.</small>
        )}

        <label className="label">Your documents (.txt, .md, .csv)</label>
        <input type="file" multiple accept=".txt,.md,.csv" onChange={(e) => onFiles(e.target.files)} />
        {docs.length > 0 && (
          <ul className="docs">
            {docs.map((d, i) => (
              <li key={i}>
                {d.name} <small>({Math.round(d.text.length / 1000)}k chars)</small>
                <button onClick={() => setDocs(docs.filter((_, j) => j !== i))} aria-label="Remove">
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="pipeline">
          <b>Pipeline</b>
          <ol>
            {PIPELINE_STEPS[activeMode].map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          {status && (
            <small>
              Knowledge base: {status.knowledgeBase.topics} topics, {status.knowledgeBase.chunks} passages
            </small>
          )}
        </div>

        <a className="eval-link" href="/eval">
          Evaluation dashboard →
        </a>

        <button
          className="clear"
          onClick={() => {
            setMessages([]);
            setMenuOpen(false);
          }}
          disabled={loading}
        >
          New chat
        </button>
        <p className="disclaimer">
          Educational tool only. Not a substitute for a doctor. In an emergency call 112 / 108 (India).
        </p>
        </div>
      </aside>

      <section className="chat">
        <div className="messages">
          {messages.length === 0 && (
            <div className="empty">
              <h2>Ask a health question</h2>
              <div className="examples">
                {EXAMPLES.map((ex) => (
                  <button key={ex} onClick={() => send(ex)}>
                    {ex}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m, i) => (
            <div key={i} className={`msg ${m.role}`}>
              {m.emergency && (
                <div className="emergency">
                  ⚠️ This may be an emergency. Call <b>112</b> or <b>108</b> now. For mental-health crisis
                  support in India call Tele-MANAS <b>14416</b>.
                </div>
              )}
              {m.role === "assistant" ? (
                m.content ? (
                  <ReactMarkdown>{m.content}</ReactMarkdown>
                ) : (
                  <span className="typing">Retrieving and thinking…</span>
                )
              ) : (
                <p>{m.content}</p>
              )}
              {m.sources && m.sources.length > 0 && m.content && (
                <details className="sources">
                  <summary>Sources ({m.sources.length})</summary>
                  {m.sources.map((s) => (
                    <div key={s.n} className="source">
                      <b>
                        [{s.n}] {s.title}
                      </b>{" "}
                      <small>
                        {s.source}
                        {provenance(s) && ` · ${provenance(s)}`}
                      </small>
                      <p>{s.snippet}</p>
                    </div>
                  ))}
                </details>
              )}
              {m.notes && m.notes.length > 0 && m.content && (
                <small className="meta note">{m.notes.join(" ")}</small>
              )}
              {m.ms && (
                <small className="meta">
                  {m.modeLabel ? `${m.modeLabel} · ` : ""}
                  {m.model} · retrieval {m.timingsMs?.total ?? "?"} ms · total {(m.ms / 1000).toFixed(2)} s
                </small>
              )}
            </div>
          ))}
          {error && <div className="error">{error}</div>}
          <div ref={endRef} />
        </div>

        <form
          className="composer"
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
        >
          <textarea
            value={input}
            placeholder="Type a medical question…"
            rows={2}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send(input);
              }
            }}
          />
          <button type="submit" disabled={loading || !input.trim()}>
            {loading ? "…" : "Send"}
          </button>
        </form>
      </section>
    </main>
  );
}
