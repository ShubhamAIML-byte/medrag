"use client";

import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { MODELS, DEFAULT_MODEL } from "@/lib/models.ts";

type Source = { n: number; title: string; source: string; score: number; snippet: string };
type Msg = {
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
  emergency?: boolean;
  model?: string;
  ms?: number;
};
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
  const endRef = useRef<HTMLDivElement>(null);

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
            <li>Question → BM25 retriever</li>
            <li>Top-4 passages → prompt</li>
            <li>Groq LLM → streamed answer</li>
            <li>Answer cites passages [n]</li>
          </ol>
        </div>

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
                        {s.source} · BM25 {s.score}
                      </small>
                      <p>{s.snippet}</p>
                    </div>
                  ))}
                </details>
              )}
              {m.ms && (
                <small className="meta">
                  {m.model} · {(m.ms / 1000).toFixed(2)} s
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
