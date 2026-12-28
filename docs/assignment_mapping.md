# CW-01 implementation map

Paths are relative to the project root. Service filenames refer to backend/app/services. Evidence IDs refer to the [capture guide](screenshot_guide.md). Weights describe the supplied rubric.

| Requirement | Weight | Feature and code | Evidence to capture | Verification | Status and limitation |
|---|---:|---|---|---|---|
| Chatbot functionality and UX | 10 | Chat, sources, feedback, history, themes in frontend/src/Chat.tsx and main.tsx | E1, G5 | Browser walkthrough and test_api | Implemented for English, heuristic follow-ups |
| RAG architecture and retrieval | 20 | ingestion_service.py and retrieval_service.py implement persistent FAISS, BM25 and evidence checks | E3, E4, G4 | test_duplicate_persistence_and_delete, test_evidence and evaluation output | Implemented for a small corpus, no OCR |
| Ollama integration | 10 | ollama_service.py discovers installed models, embeds and streams | E2 | test_offline, test_embedding_prefix and real generated rows | Requires local models, timings are machine-specific |
| Ontology design and implementation | 15 | ontology/student_support.ttl, .owl and ontology_service.py | E5, G1 | test_rdf, test_relationships | Explicit traversal with limited vocabulary |
| System integration | 15 | backend/app/main.py, chat_service.py, frontend/src/Tools.tsx | E6, E7, G5 | test_ontology_contribution and live comparison | Implemented. Source identifiers do not establish factual support |
| Testing and critical analysis | 10 | backend/tests, evaluation/datasets, evaluation_service.py, frontend/src/Evaluation.tsx | E8, G2, G3, G7 | pytest, JSON and CSV outputs | Fictional development set. Human scoring remains manual |
| Privacy, ethics and safety | 5 | safety_service.py, API local access checks and browser preferences | E8, G6 | test_safety_routes, test_validation, test_api | Rule-based protections, no clinical assurance |
| PDF report quality | 5 | docs/report_outline.md and docs/diagrams | Figures E1–E8 | Check final PDF pagination and readability | Outline and diagrams supplied. Final report requires authorship and review |
| Screenshots and evidence hyperlinks | 5 | docs/screenshot_guide.md and screenshots/ | E1–E8, G1–G7 | Verify captions, privacy and links after export | Guide supplied. Final evidence selection and hyperlinks require review |
| Reproducibility and presentation | 5 | README.md, setup.ps1, start.ps1, stop.ps1, setup.sh, start.sh | G6, G7 | Setup and build checks | Windows workspace. Other operating systems require separate validation |
| Total | 100 | | | | |

No grade is predicted.
