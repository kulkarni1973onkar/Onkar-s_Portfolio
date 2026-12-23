from langchain_core.messages import HumanMessage

from app.config import Settings
from app.generation import create_llm


def request_payload(model: str) -> dict:
    llm = create_llm(Settings(llm_model=model, llm_api_key="test", llm_reasoning_effort=""))
    return llm._get_request_payload([HumanMessage("hi")], stream=True)


def test_gpt6_requests_switch_reasoning_off():
    payload = request_payload("gpt-6-luna")
    assert payload["reasoning_effort"] == "none"
    assert payload["temperature"] == 0.2
    assert payload["max_completion_tokens"] == 600
    assert "max_tokens" not in payload
    assert "messages" in payload  # Chat Completions, not the Responses API


def test_other_models_get_no_reasoning_setting():
    assert "reasoning_effort" not in request_payload("llama-3.2")
