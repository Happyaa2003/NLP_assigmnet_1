# Implementation architecture

![System architecture](diagrams/architecture.svg)

A single FastAPI process owns the library and loaded graph. Vite serves the React application on the loopback interface and proxies /api to port 8000. The API checks host, originating site and client address. Never expose either port through a public tunnel or reverse proxy. A local process can still call the API. No multi-user isolation or administrator login is implemented.

## Sources and ingestion

![Ingestion and retrieval](diagrams/pipeline.svg)

The registry describes ten original English Markdown documents. Their normalized content hashes are recomputed at ingestion. An authorized upload uses a random identifier and stores only extracted UTF-8 text and metadata in SQLite. The original filename never becomes a filesystem path. Authorization and verification depend on the uploader. Uploaded documents are separate from samples even when restoring the sample corpus.

Text must be readable, nonempty and under 250,001 characters. PDF processing accepts at most 100 pages. There is no OCR. Reject duplicates by SHA-256 after whitespace normalization. Split by words with adjustable overlap. Prefix Nomic inputs with search_document or search_query and normalize vectors for cosine scoring by inner product.

A snapshot transaction stores text, chunks and the serialized FAISS index together. A changed document only needs new embeddings for previously unseen title and passage combinations. Deletion reassembles the exact index from retained vectors. A forced rebuild re-embeds all retained texts. An embedding name or chunk configuration change invalidates the previous snapshot until rebuilt. Avoid running a second writer, including indexing scripts, while serving. This design is for a small demonstration corpus.

## A student turn

![Integrated workflow](diagrams/workflow.svg)

The client sends up to four previous student questions. The server caps each at 500 characters and joins up to two eligible turns when a reference is recognized. Direct replies to vague or sensitive requests bypass generation. Otherwise the mode controls ontology use. Both modes embed the search string and optionally run BM25 over titles and passages.

For semantic rank r and positive lexical rank l (one-based), the score is **1/(10+r) + 1/(10+l)**. Omit the second term when no positive lexical match exists or hybrid search is off. A matched category or mapped ID earns 0.05 once in enhanced mode. These fixed heuristics give the top lexical and semantic ranks comparable weight while keeping a relevant item with no ontology match competitive. They have no probabilistic interpretation.

The top k are inspected for similarity, suspicious instructions, source status and context length. Requests recognized as institutional require verified authorized evidence and matching request terms. The context budget is an estimate in characters and can be conservative or inaccurate across tokenizers. Eligible excerpts get sequential IDs in the model prompt. The model stream is buffered by line so each visible step can first pass citation range and output checks. The service reports generation time including model validation. A cancelled request may finish an in-flight model operation before the iterator closes.

## Safety and trust boundaries

![Safety routing](diagrams/safety.svg)

English pattern matching can miss paraphrases, mixed languages, obfuscation, negation or complex risks. Urgent routing encourages immediate human support without supplying unverified contact details. Model output checks cannot prove entailment, rule out harmful language, or guarantee safety. There is no emergency monitoring, automatic referral or clinical assessment. Do not use real counselling records. Browser storage, application files, model-server logs and local backups may be accessible to other users. Deletion is logical and does not securely erase disk blocks.

## Example API calls

Run these in a POSIX shell while the service is running. Use http://127.0.0.1:8000/docs for interactive schemas. The ontology query endpoint accepts text and returns approved graph mappings.

```sh
curl http://127.0.0.1:8000/api/system/status
curl http://127.0.0.1:8000/api/ontology/graph
curl -H 'Content-Type: application/json' -d '{"query":"I keep putting off my assignments.","mode":"enhanced"}' http://127.0.0.1:8000/api/retrieval/inspect
curl -H 'Content-Type: application/json' -d '{"query":"How do I start that?","history":["I need a study plan."],"mode":"ordinary"}' http://127.0.0.1:8000/api/chat
curl -N -H 'Content-Type: application/json' -d '{"query":"How can I manage exam stress?","request_id":"example-1"}' http://127.0.0.1:8000/api/chat/stream
curl -X POST 'http://127.0.0.1:8000/api/chat/stop?request_id=example-1'
```

The streaming endpoint uses newline-delimited JSON with trace, delta, done or error events. Configuration and management endpoints only serve the trusted local environment.
