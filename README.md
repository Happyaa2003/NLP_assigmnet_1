<img src="frontend/public/logo.svg" width="62" alt="UniCare AI logo">

# UniCare AI
### Intelligent Undergraduate Student Support Assistant

A locally hosted English-language demonstration of ontology-enhanced retrieval-augmented generation for undergraduate guidance. Compare ordinary and ontology-enhanced retrieval, inspect evidence, run fictional test cases and audit the loaded graph.

![Student chat in the running application](screenshots/chat.png)

[Mobile](screenshots/mobile.png) · [Dark theme](screenshots/chat-dark.png) · [Generated answer](screenshots/generated-answer.png) · [Evaluation findings](docs/results.md)

**General Sir John Kotelawala Defence University**  
41_CS32082 · Natural Language Processing · CW-01  
MK.Majuwanagamage · D/BCS/24/0015

Design and Development of an Ontology-Enhanced RAG-Based Counselling Chatbot for Undergraduate Students

**Educational use only.** The ten included guides are original demonstration content. They carry no official KDU policy, entitlement or verified contact information. The app cannot diagnose, deliver therapy, monitor emergencies or replace qualified professionals. For immediate danger, contact local emergency services or someone you trust nearby. Do not enter private student data.

## Quick start on Windows

Install 64-bit Python 3.12 with venv and the Python launcher, Node.js 22.12+ with npm, and [Ollama](https://ollama.com/download). Reopen PowerShell in the repository root. If Python Install Manager only lists a newer runtime, use `py install --target=.runtime 3.12` to keep Python 3.12 within the checkout.

Start the Ollama desktop application or run `ollama serve` in another terminal. Check installed models before pulling anything. Only download missing models after checking available disk space and RAM.

```powershell
py -0p
node --version
npm.cmd --version
ollama list
# Only if missing
ollama pull nomic-embed-text
ollama pull llama3.2:3b

powershell -NoProfile -ExecutionPolicy Bypass -File .\setup.ps1
powershell -NoProfile -ExecutionPolicy Bypass -File .\start.ps1
```

Open [UniCare AI](http://127.0.0.1:5173) and [API explorer](http://127.0.0.1:8000/docs). The PowerShell policy option applies only to that process. Stop both app processes with the following command. Ollama runs separately.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\stop.ps1
```

Setup creates .venv, installs requirements and locked npm packages, initializes .env when absent, checks installed models and indexes samples. Rerunning restores deleted samples, preserves authorized uploads and reuses unchanged vectors. Stop the server before running setup or command-line indexing.

## Linux and macOS

Install Python 3.12 with venv, Node and npm, and Ollama. Run Ollama and check the same models as above. Use a platform with FAISS and PyMuPDF wheels.

```sh
bash setup.sh
bash start.sh
```

Use Ctrl+C to stop. Substitute `.venv/bin/python` for `.venv\Scripts\python.exe` and `npm` for `npm.cmd` in the commands below. These scripts are provided for portability. The development run used Windows.

## Manual installation

From the project root in PowerShell, when Python 3.12 is your default interpreter and the environment does not yet exist, run

```powershell
python -m venv .venv
# Optional activation in a PowerShell session that permits local scripts
.\.venv\Scripts\Activate.ps1
.\.venv\Scripts\python.exe -m pip install --upgrade pip setuptools wheel
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
npm.cmd --prefix frontend ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
.\.venv\Scripts\python.exe scripts/check.py
```

In Command Prompt, optional activation is `.venv\Scripts\activate`. Direct interpreter paths work without activation. Run the API and UI in separate terminals if you prefer foreground logs.

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000 --no-access-log --no-proxy-headers
npm.cmd --prefix frontend run dev
```

## Configuration and operation

- Edit `.env` using [.env.example](.env.example). Keep Ollama on loopback. Default models are llama3.2:3b and nomic-embed-text:latest. The installed chat model selector supports local alternatives such as qwen2.5 or gemma3 if installed and supported by your hardware. No cloud fallback or automatic model pull is used.
- Settings saves overrides in `.local/settings.json`. To return to environment defaults, stop the server and rename the override file. Changing the embedding model or chunking requires a restart and index rebuild.
- Try “I keep putting off my assignments.” Open a citation, then Retrieval trace. Repeat in Retrieval inspector in both modes. Search PoorTimeManagement in Ontology explorer to see the graph behind the recommendation.
- Knowledge base uploads are local. Supply the title, description, audience, applicable categories and authorization. Only attest verification after checking the material. File processing persists extracted text and vectors in `.local/library.sqlite`. The included examples remain in [knowledge_base/sample](knowledge_base/sample).
- Chat storage is opt-in browser localStorage. Turning it off clears the saved copy. Feedback is stored with the turn. Do not expose Vite, FastAPI or Ollama to a network. The app assumes one trusted workstation and one API worker. Model servers, browser extensions and local users may have access to data. Local operation does not guarantee confidentiality.
- No source website is fetched at inference time. External source links are user-initiated. Initial package and model installation require downloads.

## Architecture and project layout

![Architecture](docs/diagrams/architecture.svg)

| Directory | Contents |
|---|---|
| frontend/src | React, TypeScript, Vite, Tailwind CSS, DM Sans, Lucide, Framer Motion, React Flow, Recharts and Markdown |
| backend/app | FastAPI, Pydantic, Uvicorn, Ollama client, PyMuPDF, SQLite, FAISS, BM25, RDFLib and NetworkX |
| backend/tests | pytest unit and API tests including controlled test doubles |
| knowledge_base | Source registry and ten educational guides |
| ontology | Turtle, RDF/XML and SPARQL query |
| scripts | Environment checks and index maintenance |
| evaluation | Cases, runner, saved comparisons, Pandas and scikit-learn analysis |
| docs, screenshots | Documentation, diagrams and reviewed evidence |
| .local, .venv | Ignored runtime state and isolated Python environment |

See [architecture and API examples](docs/architecture.md), [ontology design](docs/ontology_design.md) and [user guide](docs/user_guide.md).

## Index, tests and evaluation

Use the virtual environment interpreter. The first command exports the graph and restores samples. The second is for an intentional full embedding rebuild. The tested package versions are also recorded in [the Windows Python 3.12 snapshot](backend/requirements-windows.lock).

```powershell
.\.venv\Scripts\python.exe scripts/index.py --samples --export
.\.venv\Scripts\python.exe scripts/index.py --rebuild
.\.venv\Scripts\python.exe -m pytest -q
npm.cmd --prefix frontend run typecheck
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run build
.\.venv\Scripts\python.exe evaluation/run_evaluation.py
.\.venv\Scripts\python.exe evaluation/run_evaluation.py --generate
.\.venv\Scripts\python.exe evaluation/analyze.py evaluation/results/sample-full.csv
```

For the optional live browser check, start the app with the samples and both models available, then run `node frontend/tests/browser.mjs` from the project root. It opens an isolated headless Chrome profile and tests three screen sizes. Set BROWSER_CHANNEL to msedge to use installed Edge. This check leaves the library unchanged.

The [42-case dataset](evaluation/datasets/cases.json) is separate from [measured results](evaluation/results). Both modes use identical index and model settings. The first run measures retrieval and routing. The second includes real generation for eligible questions. Evaluation shows the most recent saved run, including a previous machine’s results if supplied. Rerun to measure your own machine. Export CSV and JSON from the page. Fill human ratings on a private copy following the [testing methodology](docs/testing_methodology.md). A working reference number is insufficient proof of faithfulness.

## Troubleshooting

| Symptom | Recovery |
|---|---|
| Python wheel unavailable | Use 64-bit Python 3.12 and a fresh .venv. Check pip output and platform support. |
| npx or npm script policy error | Use npm.cmd from PowerShell. Run the supplied scripts with process-scoped commands above. |
| Ollama offline or missing model | Start Ollama, inspect `ollama list`, select an installed model or pull the missing one, then refresh Settings. |
| Slow first answer or timeout | Check `ollama ps`, available memory and GPU load. Choose a smaller local chat model or raise OLLAMA_TIMEOUT and restart. |
| No index or changed configuration | Check the embedding model then restore samples or rebuild in Knowledge base. |
| Port busy | Stop the earlier instance. Check .local/api.log and .local/ui.log. Leave unrelated services alone. |
| No answer or validation notice | Review the trace for evidence eligibility. Verify the document source or try another installed instruction-following model. |
| Invalid PDF | Use an unlocked, text-searchable file of up to 100 pages and 8 MiB. OCR is outside scope. |

## Assignment and acknowledgments

Use the [rubric map](docs/assignment_mapping.md), [report outline](docs/report_outline.md) and [evidence guide](docs/screenshot_guide.md). This is an AI-assisted implementation. Review the code and outputs, acknowledge assistance as required by the module, and independently author and verify the report. No official university resources were supplied. The logo and illustration are original SVG work. Third-party libraries, fonts and locally installed models retain their own licenses. Consult the package manifests and model distribution terms before redistribution. Exclude .env, private datasets, runtime databases, browser history and unreviewed captures from publication.
