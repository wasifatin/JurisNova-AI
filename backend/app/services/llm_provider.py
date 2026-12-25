import json
import time
from typing import Any, Dict, Optional
import httpx
from app.core.config import settings


class LLMProviderService:
    """
    Transparent LLM provider abstraction supporting Google Gemini, OpenAI, and
    explicitly labeled local deterministic fallback when live keys are absent
    or DEMO_MODE is active.
    """

    @classmethod
    def get_active_runtime_info(cls) -> Dict[str, Any]:
        provider = (settings.LLM_PROVIDER or "local").lower()
        if not settings.DEMO_MODE:
            if provider == "gemini" and settings.GEMINI_API_KEY:
                return {
                    "provider": "google_gemini",
                    "model": settings.LLM_MODEL,
                    "inference_mode": "live_llm",
                    "live_llm_available": True,
                }
            if provider == "openai" and settings.OPENAI_API_KEY:
                return {
                    "provider": "openai",
                    "model": settings.OPENAI_MODEL,
                    "inference_mode": "live_llm",
                    "live_llm_available": True,
                }
        return {
            "provider": "local_deterministic",
            "model": "jurisnova-deterministic-rag-v2",
            "inference_mode": "deterministic_fallback",
            "live_llm_available": False,
        }

    @classmethod
    def generate_structured_reasoning(
        cls,
        system_prompt: str,
        user_prompt: str,
        timeout_seconds: float = 10.0,
    ) -> Dict[str, Any]:
        """
        Invokes configured live LLM when enabled and keyed; otherwise immediately
        returns an explicit deterministic fallback status without fabricating token counts.
        """
        runtime = cls.get_active_runtime_info()
        started = time.perf_counter()

        if runtime["inference_mode"] != "live_llm":
            return {
                "success": False,
                "provider": runtime["provider"],
                "model": runtime["model"],
                "inference_mode": "deterministic_fallback",
                "content": None,
                "parsed_json": None,
                "prompt_tokens": 0,
                "completion_tokens": 0,
                "total_tokens": 0,
                "latency_ms": int((time.perf_counter() - started) * 1000),
                "fallback_reason": "DEMO_MODE active or no live API key configured",
            }

        try:
            if runtime["provider"] == "google_gemini":
                url = (
                    f"https://generativelanguage.googleapis.com/v1beta/models/"
                    f"{settings.LLM_MODEL}:generateContent"
                )
                payload = {
                    "systemInstruction": {"parts": [{"text": system_prompt}]},
                    "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
                    "generationConfig": {"temperature": 0.1, "responseMimeType": "application/json"},
                }
                res = httpx.post(url, headers={"x-goog-api-key": settings.GEMINI_API_KEY}, json=payload, timeout=timeout_seconds)
                latency_ms = int((time.perf_counter() - started) * 1000)
                if res.status_code == 200:
                    body = res.json()
                    text = (
                        body.get("candidates", [{}])[0]
                        .get("content", {})
                        .get("parts", [{}])[0]
                        .get("text", "")
                    )
                    usage = body.get("usageMetadata", {})
                    parsed = cls._try_parse_json(text)
                    if not isinstance(parsed, dict) or not parsed:
                        raise ValueError("Provider returned no structured result")
                    return {
                        "success": True,
                        "provider": "google_gemini",
                        "model": settings.LLM_MODEL,
                        "inference_mode": "live_llm",
                        "content": text,
                        "parsed_json": parsed,
                        "prompt_tokens": int(usage.get("promptTokenCount", 0)),
                        "completion_tokens": int(usage.get("candidatesTokenCount", 0)),
                        "total_tokens": int(usage.get("totalTokenCount", 0)),
                        "latency_ms": latency_ms,
                        "fallback_reason": None,
                    }

            if runtime["provider"] == "openai":
                url = "https://api.openai.com/v1/chat/completions"
                headers = {"Authorization": f"Bearer {settings.OPENAI_API_KEY}"}
                payload = {
                    "model": settings.OPENAI_MODEL,
                    "temperature": 0.1,
                    "response_format": {"type": "json_object"},
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                }
                res = httpx.post(url, headers=headers, json=payload, timeout=timeout_seconds)
                latency_ms = int((time.perf_counter() - started) * 1000)
                if res.status_code == 200:
                    body = res.json()
                    text = body["choices"][0]["message"]["content"]
                    usage = body.get("usage", {})
                    parsed = cls._try_parse_json(text)
                    if not isinstance(parsed, dict) or not parsed:
                        raise ValueError("Provider returned no structured result")
                    return {
                        "success": True,
                        "provider": "openai",
                        "model": settings.OPENAI_MODEL,
                        "inference_mode": "live_llm",
                        "content": text,
                        "parsed_json": parsed,
                        "prompt_tokens": int(usage.get("prompt_tokens", 0)),
                        "completion_tokens": int(usage.get("completion_tokens", 0)),
                        "total_tokens": int(usage.get("total_tokens", 0)),
                        "latency_ms": latency_ms,
                        "fallback_reason": None,
                    }
        except Exception as exc:
            return {
                "success": False,
                "provider": "local_deterministic",
                "model": "jurisnova-deterministic-rag-v2",
                "inference_mode": "deterministic_fallback",
                "content": None,
                "parsed_json": None,
                "prompt_tokens": 0,
                "completion_tokens": 0,
                "total_tokens": 0,
                "latency_ms": int((time.perf_counter() - started) * 1000),
                "fallback_reason": f"Live LLM invocation failed safely: {type(exc).__name__}",
            }

        return {
            "success": False,
            "provider": "local_deterministic",
            "model": "jurisnova-deterministic-rag-v2",
            "inference_mode": "deterministic_fallback",
            "content": None,
            "parsed_json": None,
            "prompt_tokens": 0,
            "completion_tokens": 0,
            "total_tokens": 0,
            "latency_ms": int((time.perf_counter() - started) * 1000),
            "fallback_reason": "Live LLM returned non-200 status",
        }

    @staticmethod
    def _try_parse_json(raw_text: Optional[str]) -> Optional[Dict[str, Any]]:
        if not raw_text:
            return None
        try:
            return json.loads(raw_text)
        except Exception:
            return None
