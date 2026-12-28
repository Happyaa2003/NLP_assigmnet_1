import json
from threading import Event
from time import perf_counter
from app.services import safety_service as safety
from app.services.ollama_service import generate
from app.services.retrieval_service import inspect


def events(request, library, ontology, options, stop=None, generator=generate):
    stop = stop or Event()
    trace = inspect(request, library, ontology, options)
    yield {"trace": trace}
    if not trace["sufficient"]:
        yield {"delta": trace["message"]}
        yield {"done": True, "generation_ms": None, "generated": False, "rejected": 0}
        return
    sources = trace["context"]
    prompt = json.dumps({
        "question": trace["contextual"],
        "excerpts": [{"id": f"[{i}]", "status": d["document"]["authorization"],
                      "verification": d["document"]["verification"], "text": d["text"]}
                     for i, d in enumerate(sources, 1)],
    }, ensure_ascii=False)
    start = perf_counter()
    pending, accepted, rejected = "", 0, 0
    for part in generator(prompt, options, stop):
        if stop.is_set():
            return
        pending += part
        while "\n" in pending:
            line, pending = pending.split("\n", 1)
            if not line.strip():
                continue
            if safety.validate_line(line, len(sources)):
                yield {"delta": line.strip() + "\n\n"}
                accepted += 1
            else:
                rejected += 1
    if stop.is_set():
        return
    if pending.strip():
        if safety.validate_line(pending, len(sources)):
            yield {"delta": pending.strip()}
            accepted += 1
        else:
            rejected += 1
    if not accepted:
        yield {"delta": "I couldn’t validate a cited answer. Please review the passages below or retry."}
    yield {"done": True, "generation_ms": round((perf_counter() - start) * 1000, 2),
           "generated": bool(accepted), "rejected": rejected}


def collect(*args, **kwargs):
    result = {"answer": ""}
    for event in events(*args, **kwargs):
        if "delta" in event:
            result["answer"] += event["delta"]
        else:
            result.update(event)
    result["answer"] = result["answer"].strip()
    return result
