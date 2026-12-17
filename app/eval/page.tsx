"use client";

import { useState } from "react";

type M = { hit1: number; recall4: number; mrr10: number; ndcg10: number; precision4: number };
type ModeResult = {
  mode: string;
  label: string;
  overall: M;
  keyword: M;
  paraphrase: M;
  latencyMs: { mean: number; p50: number; p95: number };
  fellBack: number;
};
type RetrievalReport = {
  ranAt: string;
  durationS: number;
  testSet: { questions: number; keyword: number; paraphrase: number };
  corpus: { chunks: number };
  results: ModeResult[];
};
type AnswerReport = {
  ranAt: string;
  durationS: number;
  generatorModel: string;
  retrievalMode: string;
  summary: {
    questions: number;
    judged: number;
    faithfulness: number;
    claimsSupported: string;
    answerRelevance: number;
    citationRate: number;
    contextHasRightTopic: number;
  };
  rows: { id: string; question: string; faithfulness: number | null; relevance: number; cites: number }[];
};

const METRICS: { key: keyof M; label: string }[] = [
  { key: "hit1", label: "Hit@1" },
  { key: "recall4", label: "Recall@4" },
  { key: "mrr10", label: "MRR@10" },
  { key: "ndcg10", label: "nDCG@10" },
  { key: "precision4", label: "Precision@4" },
];

function download(name: string, data: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

function best(results: ModeResult[], slice: "overall" | "keyword" | "paraphrase", key: keyof M) {
  return Math.max(...results.map((r) => r[slice][key]));
}

function MetricTable({ results, slice }: { results: ModeResult[]; slice: "overall" | "keyword" | "paraphrase" }) {
  return (
    <table className="eval-table">
      <thead>
        <tr>
          <th>Variant</th>
          {METRICS.map((m) => (
            <th key={m.key}>{m.label}</th>
          ))}
          {slice === "overall" && <th>Latency mean / p95</th>}
        </tr>
      </thead>
      <tbody>
        {results.map((r) => (
          <tr key={r.mode}>
            <td>{r.label}</td>
            {METRICS.map((m) => {
              const v = r[slice][m.key];
              return (
                <td key={m.key} className={v === best(results, slice, m.key) ? "best" : ""}>
                  {v.toFixed(3)}
                </td>
              );
            })}
            {slice === "overall" && (
              <td>
                {r.latencyMs.mean} / {r.latencyMs.p95} ms
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function EvalPage() {
  const [retrieval, setRetrieval] = useState<RetrievalReport | null>(null);
  const [answers, setAnswers] = useState<AnswerReport | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(suite: "retrieval" | "answers") {
    setBusy(suite);
    setError(null);
    try {
      const res = await fetch(`/api/eval?suite=${suite}${suite === "answers" ? "&n=10" : ""}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `Failed (${res.status})`);
      if (suite === "retrieval") setRetrieval(data);
      else setAnswers(data);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const maxNdcg = retrieval ? Math.max(...retrieval.results.map((r) => r.overall.ndcg10), 0.0001) : 1;

  return (
    <main className="eval">
      <a href="/" className="back">
        ← Back to chat
      </a>
      <h1>
        Med<span>RAG</span> evaluation
      </h1>
      <p className="lead">
        Ablation study of the retrieval pipeline on a labelled test set of 50 medical questions (25 topics × one
        keyword question and one paraphrased lay question), plus an LLM-judged check of answer faithfulness.
      </p>

      <section className="card">
        <div className="card-head">
          <h2>1. Retrieval ablation</h2>
          <div>
            <button onClick={() => run("retrieval")} disabled={busy !== null}>
              {busy === "retrieval" ? "Running… (~30–60 s)" : "Run retrieval evaluation"}
            </button>
            {retrieval && (
              <button className="secondary" onClick={() => download("medrag-retrieval-eval.json", retrieval)}>
                Download JSON
              </button>
            )}
          </div>
        </div>
        <p className="small">
          Metrics are computed on the ranked passages each variant returns. A passage is relevant if it comes from the
          question’s labelled topic. Best value in each column is highlighted.
        </p>
        {retrieval && (
          <>
            <p className="small">
              Ran {new Date(retrieval.ranAt).toLocaleString()} · {retrieval.testSet.questions} questions ·{" "}
              {retrieval.corpus.chunks} passages · {retrieval.durationS} s
            </p>
            <h3>All questions</h3>
            <MetricTable results={retrieval.results} slice="overall" />
            <div className="bars">
              {retrieval.results.map((r) => (
                <div key={r.mode} className="bar-row">
                  <span>{r.label}</span>
                  <div className="bar">
                    <div style={{ width: `${(r.overall.ndcg10 / maxNdcg) * 100}%` }} />
                  </div>
                  <b>{r.overall.ndcg10.toFixed(3)}</b>
                </div>
              ))}
              <small>nDCG@10 by variant</small>
            </div>
            <h3>Keyword questions ({retrieval.testSet.keyword})</h3>
            <MetricTable results={retrieval.results} slice="keyword" />
            <h3>Paraphrased lay questions ({retrieval.testSet.paraphrase})</h3>
            <MetricTable results={retrieval.results} slice="paraphrase" />
            {retrieval.results.some((r) => r.fellBack > 0) && (
              <p className="warn">
                Some queries fell back to a simpler mode (vector database or reranker unavailable); see JSON.
              </p>
            )}
          </>
        )}
      </section>

      <section className="card">
        <div className="card-head">
          <h2>2. Answer quality (LLM judge)</h2>
          <div>
            <button onClick={() => run("answers")} disabled={busy !== null}>
              {busy === "answers" ? "Running… (~30–90 s)" : "Run answer evaluation (10 questions)"}
            </button>
            {answers && (
              <button className="secondary" onClick={() => download("medrag-answer-eval.json", answers)}>
                Download JSON
              </button>
            )}
          </div>
        </div>
        <p className="small">
          The full pipeline answers 10 test questions. A judge model splits each answer into factual claims and checks
          each against the retrieved passages (faithfulness = supported ÷ total claims), and rates relevance 1–5.
        </p>
        {answers && (
          <>
            <div className="kpis">
              <div>
                <b>{answers.summary.faithfulness.toFixed(3)}</b>
                <span>Faithfulness ({answers.summary.claimsSupported} claims)</span>
              </div>
              <div>
                <b>{answers.summary.answerRelevance.toFixed(2)} / 5</b>
                <span>Answer relevance</span>
              </div>
              <div>
                <b>{Math.round(answers.summary.citationRate * 100)}%</b>
                <span>Answers with [n] citations</span>
              </div>
              <div>
                <b>{Math.round(answers.summary.contextHasRightTopic * 100)}%</b>
                <span>Context had the right topic</span>
              </div>
            </div>
            <table className="eval-table">
              <thead>
                <tr>
                  <th>Question</th>
                  <th>Faithfulness</th>
                  <th>Relevance</th>
                  <th>Cites</th>
                </tr>
              </thead>
              <tbody>
                {answers.rows.map((r) => (
                  <tr key={r.id}>
                    <td className="q">{r.question}</td>
                    <td>{r.faithfulness === null ? "n/a" : r.faithfulness.toFixed(2)}</td>
                    <td>{r.relevance || "n/a"}</td>
                    <td>{r.cites ? "yes" : "no"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="small">
              Generator and judge: {answers.generatorModel} · retrieval: {answers.retrievalMode} · {answers.durationS} s.
              Judge scores are an automatic estimate, not a clinical review.
            </p>
          </>
        )}
      </section>

      {error && <div className="error">{error}</div>}
    </main>
  );
}
