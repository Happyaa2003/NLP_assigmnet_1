from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
from app.config import options, EMBED
from app.services.ollama_service import inventory, Unavailable
from app.services.ingestion_service import Library
from app.services.ontology_service import Ontology

print("Ontology triples:", len(Ontology().graph))
info = inventory()
print("Installed local models:", ", ".join(info["models"]) or "none detected")
if not info["online"]:
    print("Start Ollama or run ollama serve, then rerun this check.")
for model in [options.model, EMBED]:
    if model not in info["models"] and model + ":latest" not in info["models"]:
        print("Choose an installed model in .env or run: ollama pull", model)
try:
    db = Library()
    db.samples()
    print(len(db.docs), "documents and", len(db.chunks), "chunks indexed.")
except Unavailable as exc:
    print(exc, "After fixing the model run the venv Python with scripts/index.py --samples.")
