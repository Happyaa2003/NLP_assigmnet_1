import re
import networkx as nx
from rdflib import Graph, Namespace, RDF, RDFS, OWL, Literal, URIRef
from app.config import ROOT

NS = Namespace("https://unicare.example/support#")


def name(term):
    return str(term).split("#")[-1]


def label(term):
    return re.sub(r"(?<=[a-z])(?=[A-Z])", " ", name(term))


class Ontology:
    def __init__(self, directory=ROOT / "ontology"):
        g = self.graph = Graph().parse(directory / "student_support.ttl")
        self.tree = nx.DiGraph((name(a), name(b)) for a, b in g.subject_objects(RDFS.subClassOf))
        self.concepts = {}
        for row in g.query((directory / "ontology_queries.sparql").read_text()):
            item = self.concepts.setdefault(name(row.concern), dict(
                id=name(row.concern), group=name(row.type), terms=str(row.terms).split("|"),
                ancestors=sorted(nx.descendants(self.tree, name(row.type))),
                guides=[], related=[], referrals=[]))
            for field, value in (("guides", row.guide), ("related", row.related), ("referrals", row.referral)):
                if value and name(value) not in item[field]:
                    item[field].append(name(value))
        if not nx.is_directed_acyclic_graph(self.tree) or len(self.concepts) < 7 or any(
            "StudentConcern" not in x["ancestors"] for x in self.concepts.values()
        ):
            raise ValueError("Invalid concern hierarchy or missing mappings")

    def match(self, text):
        def strength(c):
            return max([len(term.split()) * 100 + len(term) for term in c["terms"]
                        if re.search(r"\b" + re.escape(term) + r"\b", text, re.I)] or [0])
        matches = sorted(filter(strength, self.concepts.values()), key=strength, reverse=True)
        return matches[:3]

    def export(self):
        g = self.graph
        nodes, edges = [], []
        for subject in sorted(set(g.subjects())):
            if not str(subject).startswith(str(NS)):
                continue
            t = g.value(subject, RDF.type)
            if t in (OWL.ObjectProperty, OWL.DatatypeProperty):
                continue
            props = {name(p): str(o) for p, o in g.predicate_objects(subject) if isinstance(o, Literal)}
            nodes.append(dict(id=name(subject), label=props.get("resourceTitle", label(subject)),
                              group=name(t), properties=props))
            for p, o in sorted(g.predicate_objects(subject)):
                if isinstance(o, URIRef) and str(o).startswith(str(NS)):
                    edges.append(dict(source=name(subject), target=name(o), label=name(p)))
        return dict(nodes=nodes, edges=edges, triples=len(g))
