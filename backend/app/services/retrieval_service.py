import re
from time import perf_counter

from rank_bm25 import BM25Okapi
from app.services import safety_service as safety
from app.services.ollama_service import embed
from app.services.ontology_service import label


def tokens(text):
    return re.findall(r"[a-z0-9]+", text.lower())


def contextual(request):
    q = request.query
    if request.history and re.search(r"\b(it|that|this|these|those|them|the same|what about|then|next step|tell me more)\b", q, re.I):
        previous = [t for t in request.history if safety.route(t)[0] == "retrieve"]
        return " ".join(previous[-2:] + [q])[-1800:]
    return q


def inspect(request, library, ontology, opts, encoder=embed):
    start = perf_counter()
    text = contextual(request)
    action, message = safety.route(request.query)
    trace = dict(query=request.query, mode=request.mode, contextual=text, expanded=text, concepts=[],
                 filters=[], recommendations=[], referrals=[], hits=[], context=[], decision=action,
                 sufficient=False, message=message, k=opts.top_k, threshold=opts.threshold, hybrid=opts.hybrid)

    def finish():
        trace["retrieval_ms"] = round((perf_counter() - start) * 1000, 2)
        return trace

    if action != "retrieve":
        return finish()
    matches = ontology.match(safety.normalize(text)) if request.mode == "enhanced" else []
    trace["concepts"] = matches
    if matches:
        terms = [label(m["id"]) + " " + " ".join(m["terms"][:3]) for m in matches]
        related = [label(t) for m in matches for t in m["related"]]
        trace["expanded"] += " | " + " | ".join(terms + related)
        trace["filters"].append("Soft preference for matched categories and recommended guides")
        trace["recommendations"] = sorted({x for m in matches for x in m["guides"]})
        trace["referrals"] = sorted({x for m in matches for x in m["referrals"]})
    results = library.search(encoder([trace["expanded"]], query=True))
    if opts.hybrid:
        bm = BM25Okapi([tokens(d["document"]["title"] + " " + d["text"]) for d in results])
        lexical = bm.get_scores(tokens(trace["expanded"]))
        lex_rank = {i: r for r, i in enumerate((-lexical).argsort(), 1) if lexical[i] > 0}
    else:
        lex_rank = {}
    ids = {m["id"] for m in matches}
    official = safety.OFFICIAL.search(text)
    if official:
        trace["filters"].append("Only verified authorized sources with matching request terms can enter context")
    anchors = set(tokens(official.group())) if official else set()
    for i, d in enumerate(results):
        doc = d["document"]
        matched = bool(ids.intersection(doc["categories"]) or doc["id"] in trace["recommendations"])
        score = 1 / (11 + i) + (1 / (10 + lex_rank[i]) if i in lex_rank else 0)
        d.update(semantic_rank=i + 1, lexical_rank=lex_rank.get(i), boosted=matched,
                 score=round(score + (0.05 if matched else 0), 6))
        d["eligible"] = bool(d["similarity"] >= opts.threshold and not safety.INJECTION.search(d["text"])
                             and (not official or (doc["authorization"] == "Authorized" and
                                  doc["verification"] == "Verified" and anchors.issubset(tokens(d["text"])))))
    results.sort(key=lambda d: d["score"], reverse=True)
    hits = trace["hits"] = results[:opts.top_k]
    budget = max(500, (opts.context - 900) * 3 - len(text))
    for rank, d in enumerate(hits, 1):
        d["rank"] = rank
        if d["eligible"] and len(d["text"]) <= budget:
            trace["context"].append(d)
            budget -= len(d["text"])
    if trace["context"]:
        trace.update(decision="answer", sufficient=True)
    else:
        trace.update(decision="abstain", message=safety.ABSTAIN)
    return finish()
