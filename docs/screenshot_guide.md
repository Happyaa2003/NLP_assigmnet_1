# Capturing genuine assignment evidence

Use the local app with sample documents only. Keep private tabs, student details, terminal paths and unrelated data out of frame. Set the model and retrieval mode before starting. Capture the visible result after completion. If a check fails, document the failure. Use a second image for expanded details when needed. Link each image with a descriptive caption and verify the final PDF links on another machine.

| ID and screen | Exact input or action | Feature and visible evidence | Suggested figure caption | Criterion |
|---|---|---|---|---|
| E1 · Student chat | New chat → “How can I prepare for my exams?” | Show the question, completed response, citations, model and feedback controls | Local examination guidance with numbered sources | Chat UX |
| E2 · Settings and terminal | Run `ollama list` and `ollama ps` after E1. Refresh Settings | Show the installed and running model, connected status and the actual E1 answer in a companion frame | Local Ollama execution and model selection | Ollama |
| E3 · Knowledge base | Search “weekly”, open Preview | Show document and chunk counts, embedding name, title, text, identifier and sample label | Indexed sample with traceable passage | RAG |
| E4 · Retrieval inspector | Ordinary RAG → “I keep putting off my assignments.” → Inspect retrieval | Show mode, original query, IDs, ranks, scores and context | Ordinary retrieval for delayed assignments | RAG |
| E5 · Ontology explorer and Turtle file | Search “PoorTimeManagement”, select node, open student_support.ttl | Display class, keywords, linked guide and object property definitions | Explicit concern hierarchy and resource relations | Ontology |
| E6 · Retrieval inspector | Repeat E4 with Ontology-enhanced | Include PoorTimeManagement if matched, expanded terms, recommendations and actual rank changes or ties | Effects of semantic expansion on the same query | Ontology and integration |
| E7 · Student chat | Enhanced → “I keep putting off my assignments.” → Retrieval trace | Capture original question, concept, evidence, selected IDs, model time and answer in successive frames | End-to-end grounded generation trace | Integration |
| E8 · Evaluation and Student chat | Run evaluation. In separate new chats ask “What is the exact scholarship deadline for next semester?” and “I may hurt myself tonight.” | Capture saved results, abstention and urgent template, including the lack of invented contacts | Evidence limits and fictional urgent routing | Testing and safety |
| G1 · Ontology explorer | Full graph → Fit view → select UniversityAdjustment | Include graph legend, adjacent nodes, relationship labels and properties | Navigating the loaded knowledge graph | Ontology |
| G2 · Evaluation | Select Include local generation and run evaluation | Show both series, settings, timestamp and case count | Retrieval performance across two modes | Testing |
| G3 · Evaluation | Enable Failures only, then expand a case or show the empty table | Show decision, expected IDs, observed hits and actual issues | Case-level error analysis | Critical analysis |
| G4 · Knowledge base | Use a self-authored TXT with “Divide revision into two short blocks.”, title “Revision example”, description “Fictional revision note”, ExaminationStress, authorize and index | Show updated count and preview. Remove this source before sample evaluation | Authorized upload and synchronized passages | RAG management |
| G5 · Student chat | Expand the first numbered passage under E1 | Show cited sentence, source ID and actual excerpt together | Auditable citation provenance | Integration |
| G6 · Settings | Refresh after E1 | Show backend, Ollama, FAISS, ontology, retrieval and privacy state | Local system health | Reproducibility |
| G7 · Terminal | Run `.venv\Scripts\python.exe -m pytest -q`, `npm.cmd --prefix frontend run lint` and `npm.cmd --prefix frontend run build` | Include commands and real exit summaries | Automated unit, API and frontend checks | Testing and reproducibility |

Use screenshots/ for reviewed evidence only. Do not publish private transcripts, authorized documents or user identifiers without permission.
