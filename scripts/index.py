import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
from app.services.ingestion_service import Library
from app.services.ontology_service import Ontology

ontology = Ontology()
if "--export" in sys.argv:
    ontology.graph.serialize(Path(__file__).resolve().parents[1] / "ontology/student_support.owl", format="xml")
library = Library()
if "--samples" in sys.argv:
    library.samples()
if "--rebuild" in sys.argv or ("--samples" not in sys.argv and library.docs):
    library.commit(library.docs, rebuild=True)
print(f"{len(ontology.graph)} triples | {len(library.docs)} documents | {len(library.chunks)} chunks")
