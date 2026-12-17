# MedRAG — Medical GenAI Assistant (Groq + RAG)

A medical question-answering chatbot that combines **retrieval-augmented generation (RAG)** with **large language models served by Groq**. It answers health questions using a curated medical knowledge base (and the user's own uploaded notes), cites the passages it used, detects emergencies, and streams answers in real time.

> Educational project. Not a medical device and not a substitute for a doctor.

---

## 1. Features

| Feature | Details |
|---|---|
| LLM inference | Groq API: `openai/gpt-oss-120b`, `openai/gpt-oss-20b`, `qwen/qwen3.6-27b` (selectable) |
| Retrieval | BM25 ranking in pure TypeScript, no vector DB required |
| Knowledge base | 15 curated topics (diabetes, hypertension, dengue, malaria, TB, typhoid, anaemia, thyroid, asthma, heart attack, stroke, ORS, fever, migraine, antibiotics) |
| User documents | Upload `.txt` / `.md` / `.csv` notes; they are chunked and searched together with the KB |
| Grounded answers | Answers cite passages as `[1]`, `[2]`; sources shown with BM25 scores |
| Safety | Emergency detection banner (112 / 108, Tele-MANAS 14416), no diagnosis or dosing rules in the system prompt |
| Streaming | Token-by-token streaming from Groq to the browser |
| Deployment | One-click Vercel deploy; no MLOps pipeline or database needed |

## 2. Architecture

```
User question
     │
     ▼
┌──────────────┐   top-k passages   ┌──────────────────┐   stream   ┌────────────┐
│ BM25         │ ─────────────────► │ Prompt builder   │ ─────────► │ Groq LLM   │
│ retriever    │                    │ (system + context│            │ (GPT-OSS / │
│ (KB + uploads)│                   │  + chat history) │            │  Qwen)     │
└──────────────┘                    └──────────────────┘            └─────┬──────┘
                                                                          │ tokens
                                                     Next.js UI ◄─────────┘
                                             (answer + citations + sources)
```

### Retrieval formula (BM25)

For a query Q = {q₁,…,qₙ} and a chunk D:

score(D, Q) = Σᵢ IDF(qᵢ) · f(qᵢ, D)(k₁ + 1) / [ f(qᵢ, D) + k₁(1 − b + b·|D|/avgdl) ]

IDF(qᵢ) = ln( (N − n(qᵢ) + 0.5) / (n(qᵢ) + 0.5) + 1 )

where f = term frequency in the chunk, |D| = chunk length, avgdl = average chunk length, N = number of chunks, n(qᵢ) = chunks containing qᵢ; k₁ = 1.5, b = 0.75.

Chunks are ~900 characters with 150-character overlap, split on sentence boundaries.

## 3. Project structure

```
medrag/
├── app/
│   ├── api/chat/route.ts   # RAG pipeline: retrieve → augment → Groq stream
│   ├── page.tsx            # Chat UI (model picker, uploads, sources)
│   ├── layout.tsx
│   └── globals.css
├── lib/
│   ├── retriever.ts        # BM25, tokenizer, chunker, synonyms
│   ├── prompt.ts           # System prompt + emergency detection
│   └── models.ts           # Allowed Groq models
├── data/knowledge.ts       # Medical knowledge base
├── scripts/test-retriever.ts
├── .env.example
└── package.json
```

## 4. Get a Groq API key

1. Go to https://console.groq.com and sign in (free tier available).
2. Open **API Keys** → **Create API Key** → copy the key (starts with `gsk_`).
3. Keep it secret — never commit it to GitHub.

## 5. Run locally

Requires Node.js 18.18+ (20 or 22 recommended).

```bash
npm install
cp .env.example .env.local      # then paste your key into .env.local
npm run dev                     # open http://localhost:3000
```

Test the retriever offline (no key needed, Node 22+):

```bash
npm run test:retriever          # expected: Top-1 accuracy 8/8
```

## 6. Deploy on Vercel

1. Push the project to a GitHub repository (`.env.local` is git-ignored).
2. On https://vercel.com → **Add New → Project** → import the repo (framework auto-detected as Next.js).
3. In **Environment Variables** add `GROQ_API_KEY` = your key (optionally `GROQ_MODEL`).
4. Click **Deploy**. Future pushes redeploy automatically.

CLI alternative: `npm i -g vercel && vercel && vercel env add GROQ_API_KEY && vercel --prod`.

## 7. API

`POST /api/chat`

```json
{
  "model": "openai/gpt-oss-120b",
  "messages": [{ "role": "user", "content": "What are the warning signs of severe dengue?" }],
  "documents": [{ "name": "notes.txt", "text": "..." }]
}
```

Response: streamed `text/plain` answer. Header `X-MedRAG-Meta` (URL-encoded JSON) carries `model`, `emergency`, and `sources[]`.

Errors: `401` invalid key, `429` rate limit, `404` model unavailable, `500` missing key.

## 8. Extending the project (ideas for the report / viva)

- **Dense retrieval:** replace or combine BM25 with embeddings (hybrid search, reciprocal rank fusion).
- **Bigger KB:** load MedlinePlus / WHO fact sheets, or PubMed abstracts, into `data/`.
- **Evaluation:** measure retrieval Recall@k / MRR on a labelled question set and answer faithfulness (RAGAS-style metrics).
- **Guardrails:** add a safety classifier model before generation.
- **Voice input:** Groq also serves Whisper for speech-to-text.

## 9. Limitations

- Keyword retrieval can miss paraphrases with no shared terms (partly mitigated by the synonym map).
- The knowledge base is small and general; answers outside it are flagged as general knowledge.
- Groq model lineups change; if a model is retired, update `lib/models.ts` (see https://console.groq.com/docs/models).

## 10. Disclaimer

MedRAG provides general health information for education only. It does not diagnose, treat or prescribe. Always consult a qualified healthcare professional. In an emergency in India call 112 or 108.
