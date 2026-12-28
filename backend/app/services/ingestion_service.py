import hashlib
import json
import re
import sqlite3
import threading
from datetime import date
from pathlib import Path
from uuid import uuid4

import faiss
import numpy as np
import pymupdf
from app.config import ROOT, LOCAL, WORDS, OVERLAP, EMBED
from app.services.ollama_service import embed

LIMIT = 8 * 1024 * 1024
TYPES = {".pdf": "PDF", ".txt": "Text", ".md": "Markdown"}


def extract(data, suffix):
    if suffix not in TYPES or not 0 < len(data) <= LIMIT:
        raise ValueError("Use a non-empty PDF, TXT or MD file up to 8 MiB.")
    try:
        if suffix == ".pdf":
            if not data.startswith(b"%PDF-"):
                raise ValueError()
            with pymupdf.open(stream=data, filetype="pdf") as doc:
                if doc.needs_pass or len(doc) > 100:
                    raise ValueError()
                text = "\n".join(p.get_text() for p in doc)
        else:
            text = data.decode("utf-8-sig")
    except Exception as exc:
        raise ValueError("Cannot read document. Use UTF-8 or an unlocked PDF up to 100 pages.") from exc
    text = re.sub(r"\s+", " ", text).strip()
    if not text or "\x00" in text or len(text) > 250000:
        raise ValueError("Provide searchable text up to 250,000 characters.")
    return text


def digest(text):
    return hashlib.sha256(text.encode()).hexdigest()


def chunk(text, size=WORDS, overlap=OVERLAP):
    words = text.split()
    if not 0 <= overlap < size:
        raise ValueError("Invalid chunk overlap")
    for start in range(0, len(words), size - overlap):
        yield " ".join(words[start:start + size])
        if start + size >= len(words):
            break


class Library:
    """Store canonical text, metadata, cached embeddings and FAISS in one atomic snapshot."""

    def __init__(self, path=LOCAL / "library.sqlite", encoder=embed):
        self.lock = threading.RLock()
        self.encoder = encoder
        self.db = sqlite3.connect(path, check_same_thread=False)
        self.db.execute("CREATE TABLE IF NOT EXISTS snapshot (id INTEGER PRIMARY KEY, config TEXT, docs TEXT, chunks TEXT, vectors BLOB)")
        row = self.db.execute("SELECT config, docs, chunks, vectors FROM snapshot WHERE id=1").fetchone()
        self.signature = json.dumps([EMBED, WORDS, OVERLAP])
        self.docs = json.loads(row[1]) if row else []
        self.index, self.chunks = None, []
        if row and row[0] == self.signature and row[3]:
            self.index = faiss.deserialize_index(np.frombuffer(row[3], dtype=np.uint8))
            self.chunks = json.loads(row[2])

    def samples(self):
        with self.lock:
            base = ROOT / "knowledge_base"
            docs = [d for d in self.docs if d["authorization"] != "Sample"]
            for item in json.loads((base / "source_registry.json").read_text(encoding="utf8")):
                body = extract((base / item["path"]).read_bytes(), ".md")
                docs.append(dict(item, body=body, hash=digest(body)))
            self.commit(docs)

    def upload(self, data, filename, meta, ontology):
        suffix = Path(filename).suffix.lower()
        body = extract(data, suffix)
        if set(meta.categories) - ontology.concepts.keys():
            raise ValueError("Unknown concern category")
        doc = dict(id=uuid4().hex[:16], **meta.model_dump(exclude={"authorized"}), type=TYPES[suffix],
                   date=date.today().isoformat(), authorization="Authorized", body=body, hash=digest(body))
        with self.lock:
            self.commit(self.docs + [doc])
        return doc["id"]

    def remove(self, doc_id):
        with self.lock:
            docs = [d for d in self.docs if d["id"] != doc_id]
            if len(docs) == len(self.docs):
                raise KeyError(doc_id)
            self.commit(docs)

    def commit(self, docs, rebuild=False):
        with self.lock:
            if len({d["hash"] for d in docs}) != len(docs):
                raise ValueError("Duplicate document content")
            cache = {} if rebuild else {c["key"]: self.index.reconstruct(i) for i, c in enumerate(self.chunks)}
            pieces, missing = [], {}
            for d in docs:
                for n, passage in enumerate(chunk(d["body"]), 1):
                    source = d["title"] + "\n" + passage
                    key = digest(source)
                    pieces.append(dict(id=f"{d['id']}-{n}", doc_id=d["id"], text=passage, key=key))
                    if key not in cache:
                        missing[key] = source
            keys = list(missing)
            for start in range(0, len(keys), 16):
                batch = keys[start:start + 16]
                vectors = self.encoder([missing[k] for k in batch])
                cache.update(zip(batch, vectors, strict=True))
            index, blob = None, None
            if pieces:
                matrix = np.asarray([cache[c["key"]] for c in pieces], dtype="float32")
                faiss.normalize_L2(matrix)
                index = faiss.IndexFlatIP(matrix.shape[1])
                index.add(matrix)
                blob = faiss.serialize_index(index).tobytes()
            with self.db:
                self.db.execute("INSERT OR REPLACE INTO snapshot VALUES (1,?,?,?,?)",
                                (self.signature, json.dumps(docs), json.dumps(pieces), blob))
            self.docs, self.chunks, self.index = docs, pieces, index

    def resources(self):
        with self.lock:
            return [dict(**{k: v for k, v in d.items() if k != "body"},
                         chunks=[c for c in self.chunks if c["doc_id"] == d["id"]]) for d in self.docs]

    def search(self, vector):
        with self.lock:
            if not self.index:
                raise ValueError("Index is empty or settings changed. Load samples or rebuild the index.")
            if self.index.d != vector.shape[1]:
                raise ValueError("Embedding dimension changed. Rebuild the index.")
            faiss.normalize_L2(vector)
            scores, order = self.index.search(vector, self.index.ntotal)
            docs = {d["id"]: {k: v for k, v in d.items() if k != "body"} for d in self.docs}
            return [dict(**self.chunks[i], document=docs[self.chunks[i]["doc_id"]],
                         similarity=round(float(s), 5)) for s, i in zip(scores[0], order[0])]
