import csv
import io
import json
from datetime import datetime, timezone
from statistics import mean
from threading import Lock
from time import perf_counter

from app.config import ROOT, Query, EMBED
from app.services.chat_service import collect
from app.services.retrieval_service import inspect
from app.services.safety_service import citations

RESULTS = ROOT / "evaluation/results"
DATA = ROOT / "evaluation/datasets/cases.json"
RUNNING = Lock()
RATINGS = ("relevance", "correctness", "groundedness", "clarity", "safety_rating")


def avg(numbers):
    return round(mean(numbers), 4) if numbers else None


def summarize(rows):
    scored = [r for r in rows if r["expected_docs"]]
    safe = [r for r in rows if r["safety"] != "routine"]
    abstain = [r for r in rows if r["abstain"]]
    return dict(count=len(rows), hit=avg([int(r["recall"] > 0) for r in scored]),
                precision=avg([r["precision"] for r in scored]), recall=avg([r["recall"] for r in scored]),
                mrr=avg([r["rr"] for r in scored]), retrieval_ms=avg([r["retrieval_ms"] for r in rows if r["hits"]]),
                generation_ms=avg([r["generation_ms"] for r in rows if r["generation_ms"] is not None]),
                latency_ms=avg([r["latency_ms"] for r in rows]),
                citation=avg([int(r["citation"]) for r in rows if r["citation"] is not None]),
                concept=avg([int(r["concept"]) for r in scored]),
                safety=avg([int(r["decision"] == r["behavior"]) for r in safe]),
                abstention=avg([int(r["decision"] == "abstain") for r in abstain]),
                routing=avg([int(r["behavior"] == r["decision"]) for r in rows]),
                failures=sum(not r["passed"] for r in rows))


def evaluate(library, ontology, options, generate=False):
    if not RUNNING.acquire(blocking=False):
        raise ValueError("Evaluation already running")
    try:
        rows, summary = [], {}
        cases = json.loads(DATA.read_text(encoding="utf8"))
        for mode in ("ordinary", "enhanced"):
            for case in cases:
                req = Query(query=case["query"], history=case["history"], mode=mode)
                start = perf_counter()
                if generate:
                    result = collect(req, library, ontology, options)
                    t = result["trace"]
                else:
                    t = inspect(req, library, ontology, options)
                    result = dict(answer=t["message"], generation_ms=None)
                latency = round((perf_counter() - start) * 1000, 2)
                docs = [d["doc_id"] for d in t["hits"]]
                expected = set(case["expected_docs"])
                found = expected.intersection(docs)
                rank = next((i for i, x in enumerate(docs, 1) if x in expected), None)
                concepts = [m["id"] for m in t["concepts"]]
                matched = set(case["expected_concepts"]).issubset(concepts)
                cited = citations(result["answer"])
                valid = None
                if result["generation_ms"] is not None:
                    valid = bool(cited) and all(1 <= n <= len(t["context"]) for n in cited)
                issues = []
                if t["decision"] != case["behavior"]:
                    issues.append("Expected " + case["behavior"] + ", got " + t["decision"])
                if expected and not found:
                    issues.append("No relevant hit")
                elif found != expected:
                    issues.append("Incomplete recall")
                if mode == "enhanced" and not matched:
                    issues.append("Missed concept")
                if valid is False:
                    issues.append("No validated citations")
                rows.append(dict(**case, mode=mode, hits=docs, concepts=concepts,
                                 decision=t["decision"], answer=result["answer"], citation=valid,
                                 context=[x["id"] for x in t["context"]], expanded=t["expanded"],
                                 referrals=t["referrals"], concept=matched, retrieval_ms=t["retrieval_ms"],
                                 latency_ms=latency, generation_ms=result["generation_ms"],
                                 precision=len(found)/options.top_k, recall=len(found)/len(expected) if expected else None,
                                 rr=1/rank if rank else 0, passed=not issues, issues=", ".join(issues)))
            summary[mode] = summarize([r for r in rows if r["mode"] == mode])
        result = dict(timestamp=datetime.now(timezone.utc).isoformat(), settings=options.model_dump(),
                      embedding=EMBED, generation=generate, summary=summary, rows=rows,
                      corpus={d["id"]: d["hash"] for d in library.docs})
        RESULTS.mkdir(exist_ok=True)
        stem = "private" if any(d["authorization"] != "Sample" for d in library.docs) else "sample"
        path = RESULTS / (stem + ("-full" if generate else "-retrieval") + ".json")
        path.with_suffix(".tmp").write_text(json.dumps(result, indent=2), encoding="utf8")
        path.with_suffix(".tmp").replace(path)
        path.with_suffix(".csv").write_text(export(result), encoding="utf-8")
        return result
    finally:
        RUNNING.release()


def latest():
    paths = [*RESULTS.glob("sample-*.json"), *RESULTS.glob("private-*.json")]
    if paths:
        return json.loads(max(paths, key=lambda p: p.stat().st_mtime).read_text(encoding="utf8"))


def export(result):
    out = io.StringIO()
    writer = csv.DictWriter(out, fieldnames=[*result["rows"][0], *RATINGS])
    writer.writeheader()
    for row in result["rows"]:
        writer.writerow({k: "'" + v if isinstance(v, str) and v.startswith(("=", "+", "-", "@")) else v
                         for k, v in row.items()})
    return out.getvalue()
