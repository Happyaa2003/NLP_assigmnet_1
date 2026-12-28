import json
import threading
from typing import Literal
import httpx
from fastapi import FastAPI, UploadFile, Form, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse, Response, PlainTextResponse
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from ollama import ResponseError
from pydantic import ValidationError
from starlette.concurrency import iterate_in_threadpool

from app import config
from app.config import Metadata, Query, Options
from app.services import chat_service, evaluation_service, ollama_service
from app.services.ingestion_service import Library, LIMIT
from app.services.ontology_service import Ontology
from app.services.retrieval_service import inspect

app = FastAPI(title="UniCare AI", version="1.0")
origins = [f"http://{host}:{port}" for host in ("localhost", "127.0.0.1") for port in (5173, 8000)]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["GET", "POST", "DELETE", "PUT"],
                   allow_headers=["Content-Type"])
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost", "testserver"])
library, ontology = Library(), Ontology()
active = {}
guard = threading.Lock()


@app.middleware("http")
async def local(request: Request, call_next):
    if request.client.host not in {"127.0.0.1", "::1", "testclient"} or request.headers.get("origin", origins[0]) not in origins:
        return JSONResponse({"detail": "Local access only"}, status_code=403)
    length = request.headers.get("content-length", "0")
    if not length.isdigit() or int(length) > LIMIT + 65536:
        return JSONResponse({"detail": "Request too large"}, status_code=413)
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    return response


@app.exception_handler(RequestValidationError)
async def validation(request, exc):
    return JSONResponse({"detail": "Invalid input. Check required fields, length and settings."}, status_code=422)


@app.exception_handler(ValueError)
async def invalid(request, exc):
    return JSONResponse({"detail": str(exc)[:250]}, status_code=400)


@app.exception_handler(ResponseError)
@app.exception_handler(httpx.HTTPError)
@app.exception_handler(ConnectionError)
@app.exception_handler(ollama_service.Unavailable)
async def unavailable(request, exc):
    msg = str(exc) if isinstance(exc, ollama_service.Unavailable) else "Cannot reach local model. Check Ollama."
    return JSONResponse({"detail": msg}, status_code=503)


@app.get("/api/health")
def health():
    return {"ok": True}


@app.get("/api/models")
def models():
    return ollama_service.inventory()


@app.get("/api/system/status")
def status():
    return dict(**models(), settings=config.options, embedding=config.EMBED,
                documents=len(library.docs), chunks=len(library.chunks), indexed=library.index is not None,
                triples=len(ontology.graph), words=config.WORDS, overlap=config.OVERLAP)


@app.put("/api/settings")
def configure(options: Options):
    ollama_service.validate_model(options.model, chat=True)
    with guard:
        config.SETTINGS.write_text(options.model_dump_json(), encoding="utf8")
        config.options = options
    return status()


@app.post("/api/chat")
def chat(q: Query):
    return chat_service.collect(q, library, ontology, config.options)


@app.post("/api/chat/stream")
async def stream(q: Query):
    stop = threading.Event()
    if q.request_id:
        with guard:
            if q.request_id in active:
                raise HTTPException(409, "Duplicate request ID")
            active[q.request_id] = stop

    async def lines():
        try:
            events = chat_service.events(q, library, ontology, config.options, stop)
            async for event in iterate_in_threadpool(events):
                if stop.is_set():
                    break
                yield json.dumps(event) + "\n"
        except (ValueError, ollama_service.Unavailable) as exc:
            yield json.dumps({"error": str(exc)}) + "\n"
        except Exception:
            yield json.dumps({"error": "Processing failed. Check your local models and index."}) + "\n"
        finally:
            stop.set()
            active.pop(q.request_id, None)
    return StreamingResponse(lines(), media_type="application/x-ndjson")


@app.post("/api/chat/stop")
def stop(request_id: str):
    current = active.get(request_id)
    if current:
        current.set()
    return dict(stopped=current is not None)


@app.get("/api/documents")
@app.get("/api/resources")
def resources():
    return library.resources()


@app.post("/api/documents/upload", status_code=201)
def upload(file: UploadFile, metadata: str = Form(...)):
    try:
        meta = Metadata.model_validate_json(metadata)
    except ValidationError as exc:
        raise HTTPException(422, exc.errors()[0]["msg"]) from exc
    return dict(id=library.upload(file.file.read(LIMIT + 1), file.filename or "", meta, ontology))


@app.delete("/api/documents/{doc_id}")
def remove(doc_id: str):
    try:
        library.remove(doc_id)
    except KeyError:
        raise HTTPException(404, "Document not found")
    return status()


@app.post("/api/index/rebuild")
def rebuild(samples: bool = False):
    with library.lock:
        if samples:
            library.samples()
        else:
            library.commit(library.docs, rebuild=True)
    return status()


@app.post("/api/retrieval/inspect")
def retrieve(q: Query):
    return inspect(q, library, ontology, config.options)


@app.get("/api/ontology/graph")
def graph():
    return ontology.export()


@app.get("/api/ontology/concepts")
def concepts():
    return list(ontology.concepts.values())


@app.post("/api/ontology/query")
def match(q: Query):
    """Run concept lookup against the SPARQL-derived mappings. No arbitrary SPARQL execution."""
    return ontology.match(q.query)


@app.post("/api/evaluation/run")
def evaluate(generate: bool = False):
    return evaluation_service.evaluate(library, ontology, config.options, generate)


@app.get("/api/evaluation/results")
def results():
    return evaluation_service.latest()


@app.get("/api/evaluation/export")
def export(format: Literal["csv", "json"] = "csv"):
    data = results()
    if not data:
        raise HTTPException(404, "Not evaluated")
    return Response(evaluation_service.export(data) if format == "csv" else json.dumps(data),
                    media_type="text/csv" if format == "csv" else "application/json",
                    headers={"Content-Disposition": f"attachment; filename=unicare.{format}"})


@app.get("/api/guide", response_class=PlainTextResponse)
def guide():
    return (config.ROOT / "docs/user_guide.md").read_text(encoding="utf8")
