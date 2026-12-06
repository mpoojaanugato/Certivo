"""Embeddings client for the vector knowledge base.

Speaks the OpenAI-compatible ``POST /embeddings`` API, so it works with
OpenAI, OpenRouter, Together, Ollama (http://localhost:11434/v1), LiteLLM,
or any compatible gateway. Configured via ``EMBEDDING_*`` env vars.
"""

from __future__ import annotations

import math
import time
from typing import Optional

import httpx

from app.config import settings


def embeddings_configured() -> bool:
    return bool(settings.embedding_api_key)


def embed_texts(texts: list[str]) -> list[list[float]]:
    """Embed a batch of texts. Returns one vector per input."""
    if not embeddings_configured():
        raise RuntimeError("EMBEDDING_API_KEY is not configured")
    vectors: list[list[float]] = []
    # Batch in groups of 96 to stay within common provider limits.
    for i in range(0, len(texts), 96):
        batch = texts[i : i + 96]
        # Retry on 429/5xx with exponential backoff — free-tier embedding
        # quotas are per-minute, so waiting is usually enough.
        resp = None
        for attempt in range(6):
            resp = httpx.post(
                f"{settings.embedding_base_url.rstrip('/')}/embeddings",
                headers={"Authorization": f"Bearer {settings.embedding_api_key}"},
                json={
                    "model": settings.embedding_model,
                    "input": batch,
                    "dimensions": settings.embedding_dimensions,
                },
                timeout=60.0,
            )
            if resp.status_code not in (429, 500, 502, 503, 504):
                break
            retry_after = resp.headers.get("retry-after")
            delay = float(retry_after) if retry_after else min(5 * 2**attempt, 60)
            time.sleep(delay)
        resp.raise_for_status()
        data = resp.json()["data"]
        # OpenAI returns an explicit "index" per item; Gemini's compatible
        # endpoint omits it and relies on response order instead.
        if all("index" in item for item in data):
            data.sort(key=lambda item: item["index"])
        vectors.extend(item["embedding"] for item in data)
    return vectors


def embed_query(text: str) -> list[float]:
    return embed_texts([text])[0]


def chat_completion(messages: list[dict[str, str]], temperature: float = 0.2) -> str:
    """Call an OpenAI-compatible /chat/completions endpoint (Ollama, OpenAI, …)."""
    base_url = (settings.chat_base_url or settings.embedding_base_url).rstrip("/")
    api_key = settings.chat_api_key or settings.embedding_api_key
    if not api_key:
        raise RuntimeError("No chat/embedding API key configured")
    resp = httpx.post(
        f"{base_url}/chat/completions",
        headers={"Authorization": f"Bearer {api_key}"},
        json={
            "model": settings.chat_model,
            "messages": messages,
            "temperature": temperature,
        },
        timeout=120.0,
    )
    resp.raise_for_status()
    return resp.json()["choices"][0]["message"]["content"]


def cosine_similarity(a: list[float], b: list[float]) -> float:
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    norm_a = math.sqrt(sum(x * x for x in a))
    norm_b = math.sqrt(sum(x * x for x in b))
    if not norm_a or not norm_b:
        return 0.0
    return dot / (norm_a * norm_b)
