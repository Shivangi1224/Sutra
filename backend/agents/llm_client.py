"""Optional tiered fast-LLM helper (only invoked when deterministic code cannot parse)."""

import json
import os
from typing import Any, Dict, Tuple

import httpx


class LLMUnavailableError(RuntimeError):
    """Raised when no LLM API key is configured or the upstream call fails."""


# Approximate Gemini Flash pricing per 1M tokens (USD)
FLASH_INPUT_COST_PER_M = 0.075
FLASH_OUTPUT_COST_PER_M = 0.30


def call_fast_llm_json(system_prompt: str, user_text: str) -> Tuple[Dict[str, Any], int, int, float]:
    """Call Gemini Flash in JSON mode. Never called unless deterministic parsing fails."""
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise LLMUnavailableError("GEMINI_API_KEY not set; deterministic fallback only")

    model = os.getenv("GEMINI_FAST_MODEL", "gemini-2.0-flash")
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
    body = {
        "system_instruction": {"parts": [{"text": system_prompt}]},
        "contents": [{"role": "user", "parts": [{"text": user_text}]}],
        "generationConfig": {
            "temperature": 0.0,
            "responseMimeType": "application/json",
        },
    }

    with httpx.Client(timeout=15.0) as client:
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
    return json.loads(text), tokens_in, tokens_out, cost_usd
