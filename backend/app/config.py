import os
from pathlib import Path
from typing import Literal
from urllib.parse import urlparse

from dotenv import load_dotenv
from pydantic import BaseModel, ConfigDict, Field, field_validator

ROOT = Path(__file__).resolve().parents[2]
LOCAL = ROOT / ".local"
LOCAL.mkdir(exist_ok=True)
load_dotenv(ROOT / ".env")
HOST = os.getenv("OLLAMA_HOST", "http://127.0.0.1:11434")
if urlparse(HOST).hostname not in ("localhost", "127.0.0.1", "::1") or urlparse(HOST).scheme != "http":
    raise ValueError("OLLAMA_HOST must point to a local HTTP server.")
TIMEOUT = int(os.getenv("OLLAMA_TIMEOUT", "90"))
EMBED = os.getenv("EMBED_MODEL", "nomic-embed-text:latest")
WORDS = int(os.getenv("CHUNK_WORDS", "140"))
OVERLAP = int(os.getenv("OVERLAP_WORDS", "25"))
if not 0 <= OVERLAP < WORDS <= 500:
    raise ValueError("Require 0 <= OVERLAP_WORDS < CHUNK_WORDS <= 500")
SETTINGS = LOCAL / "settings.json"


class Options(BaseModel):
    model_config = ConfigDict(extra="forbid", validate_default=True)
    model: str = os.getenv("CHAT_MODEL", "llama3.2:3b")
    top_k: int = Field(int(os.getenv("TOP_K", 3)), ge=1, le=8)
    threshold: float = Field(float(os.getenv("MIN_SIMILARITY", 0.52)), ge=0, le=1)
    temperature: float = Field(float(os.getenv("TEMPERATURE", 0.2)), ge=0, le=1)
    context: int = Field(int(os.getenv("CONTEXT_LENGTH", 4096)), ge=2048, le=8192)
    hybrid: bool = os.getenv("HYBRID", "true").lower() == "true"


options = Options.model_validate_json(SETTINGS.read_text()) if SETTINGS.exists() else Options()


class Query(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    query: str = Field(min_length=1, max_length=1500)
    mode: Literal["ordinary", "enhanced"] = "enhanced"
    history: list[str] = Field(default_factory=list, max_length=4)
    request_id: str = Field(default="", max_length=64)

    @field_validator("history")
    @classmethod
    def limit(cls, values):
        return [v[:500] for v in values]


class Metadata(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    title: str = Field(min_length=2, max_length=120)
    description: str = Field(min_length=5, max_length=500)
    url: str = Field(default="", max_length=512)
    audience: str = Field(default="Undergraduates", min_length=2, max_length=100)
    categories: list[str] = Field(min_length=1, max_length=15)
    verification: Literal["Verified", "Unverified"] = "Unverified"
    authorized: Literal[True]

    @field_validator("url")
    @classmethod
    def safe_url(cls, value):
        if value and (urlparse(value).scheme != "https" or not urlparse(value).hostname or "\\" in value):
            raise ValueError("Provide a valid HTTPS source URL")
        return value
