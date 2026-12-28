import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
from app.config import options
from app.services.evaluation_service import evaluate
from app.services.ingestion_service import Library
from app.services.ontology_service import Ontology

if __name__ == "__main__":
    result = evaluate(Library(), Ontology(), options, "--generate" in sys.argv)
    print(json.dumps(result["summary"], indent=2))
    print("Saved results in evaluation/results")
