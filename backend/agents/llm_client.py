"""Local Ollama (RTX 5060 qwen2.5:7b + nomic-embed-text) + optional Gemini fallback client."""

import json
import math
import os
from typing import Any, Dict, List, Optional, Tuple

import httpx


class LLMUnavailableError(RuntimeError):
    """Raised when neither local Ollama nor a cloud fallback key is reachable."""


FLASH_INPUT_COST_PER_M = 0.075
FLASH_OUTPUT_COST_PER_M = 0.30

_EMBED_CACHE: Dict[str, List[float]] = {}
_LAST_MODEL_USED: str = "ollama:qwen2.5:7b"


def get_last_model_used() -> str:
    return _LAST_MODEL_USED


def _call_ollama_json(system_prompt: str, user_text: str) -> Tuple[Dict[str, Any], int, int, float, str]:
    ollama_url = os.getenv("OLLAMA_URL", "http://localhost:11434").rstrip("/")
    model = os.getenv("OLLAMA_MODEL", "qwen2.5:7b")
    url = f"{ollama_url}/api/chat"
    body = {
        "model": model,
        "format": "json",
        "stream": False,
        "keep_alive": "30m",
        "options": {"temperature": 0.0},
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_text},
        ],
    }

    with httpx.Client(timeout=httpx.Timeout(45.0, connect=3.0)) as client:
        resp = client.post(url, json=body)
        resp.raise_for_status()
        data = resp.json()

    content = data["message"]["content"]
    tokens_in = int(data.get("prompt_eval_count", 0))
    tokens_out = int(data.get("eval_count", 0))
    # Local RTX 5060 inference has $0.000 API token cost
    return json.loads(content), tokens_in, tokens_out, 0.0, f"ollama:{model}"


def _call_gemini_json(system_prompt: str, user_text: str) -> Tuple[Dict[str, Any], int, int, float, str]:
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise LLMUnavailableError("No local Ollama reachable and GEMINI_API_KEY not set")

    model = os.getenv("GEMINI_FAST_MODEL", "gemini-2.0-flash")
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
    body = {
        "system_instruction": {"parts": [{"text": system_prompt}]},
        "contents": [{"role": "user", "parts": [{"text": user_text}]}],
        "generationConfig": {"temperature": 0.0, "responseMimeType": "application/json"},
    }

    with httpx.Client(timeout=httpx.Timeout(45.0, connect=3.0)) as client:
        resp = client.post(url, json=body)
        resp.raise_for_status()
        data = resp.json()

    text = data["candidates"][0]["content"]["parts"][0]["text"]
    usage = data.get("usageMetadata", {})
    tokens_in = int(usage.get("promptTokenCount", 0))
    tokens_out = int(usage.get("candidatesTokenCount", 0))
    cost_usd = round(
        (tokens_in / 1_000_000) * FLASH_INPUT_COST_PER_M
        + (tokens_out / 1_000_000) * FLASH_OUTPUT_COST_PER_M,
        6,
    )
    return json.loads(text), tokens_in, tokens_out, cost_usd, model


def call_fast_llm_json(system_prompt: str, user_text: str) -> Tuple[Dict[str, Any], int, int, float]:
    """Try local Ollama (qwen2.5:7b) first; fall back to Gemini or raise LLMUnavailableError."""
    global _LAST_MODEL_USED
    try:
        parsed, tin, tout, cost, used_model = _call_ollama_json(system_prompt, user_text)
        _LAST_MODEL_USED = used_model
        return parsed, tin, tout, cost
    except Exception:
        try:
            parsed, tin, tout, cost, used_model = _call_gemini_json(system_prompt, user_text)
            _LAST_MODEL_USED = used_model
            return parsed, tin, tout, cost
        except Exception as exc:
            raise LLMUnavailableError(f"Ollama and cloud LLM unavailable: {exc}") from exc


def get_embedding(text: str) -> Tuple[Optional[List[float]], str]:
    """Fetch and cache embeddings from local Ollama nomic-embed-text ($0.000)."""
    cleaned = text.strip().lower()
    if not cleaned:
        return None, "empty"
    if cleaned in _EMBED_CACHE:
        return _EMBED_CACHE[cleaned], "cache:nomic-embed-text"

    ollama_url = os.getenv("OLLAMA_URL", "http://localhost:11434").rstrip("/")
    embed_model = os.getenv("OLLAMA_EMBED_MODEL", "nomic-embed-text")
    try:
        with httpx.Client(timeout=8.0) as client:
            resp = client.post(
                f"{ollama_url}/api/embeddings",
                json={"model": embed_model, "prompt": text, "keep_alive": "30m"},
            )
            resp.raise_for_status()
            vec = resp.json().get("embedding")
            if isinstance(vec, list) and vec:
                _EMBED_CACHE[cleaned] = vec
                return vec, f"ollama:{embed_model}"
    except Exception:
        pass
    return None, "fallback:token_overlap"


def cosine_similarity(vec_a: Optional[List[float]], vec_b: Optional[List[float]]) -> float:
    """Compute cosine similarity between two equal-length embedding vectors."""
    if not vec_a or not vec_b or len(vec_a) != len(vec_b):
        return 0.0
    dot = sum(a * b for a, b in zip(vec_a, vec_b))
    norm_a = math.sqrt(sum(a * a for a in vec_a))
    norm_b = math.sqrt(sum(b * b for b in vec_b))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    return max(0.0, min(1.0, dot / (norm_a * norm_b)))
