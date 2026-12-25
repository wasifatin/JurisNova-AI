"""Run with python -m scripts.check_provider from backend. Sends no user data."""
from app.services.llm_provider import LLMProviderService

if __name__ == "__main__":
    runtime = LLMProviderService.get_active_runtime_info()
    if not runtime["live_llm_available"]:
        raise SystemExit("Live model unavailable. Configure a provider and disable demo mode.")
    result = LLMProviderService.generate_structured_reasoning(
        "Respond in JSON only.", 'Return exactly {"ready": true} without other fields.'
    )
    if not result["success"] or result["parsed_json"] != {"ready": True}:
        raise SystemExit("Provider check failed or did not return the expected JSON.")
    print("Verified", result["provider"], result["model"], result["latency_ms"], "ms")
