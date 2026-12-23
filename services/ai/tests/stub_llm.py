"""Minimal OpenAI-compatible server used by tests only. It is never deployed.

    uvicorn tests.stub_llm:app --port 8099
"""

import json

from fastapi import FastAPI, Request
from fastapi.responses import StreamingResponse

app = FastAPI()
app.state.requests = []

WORDS = ["Onkar ", "has ", "backend ", "experience ", "with ", "Java ", "and ", "Spring ", "Boot."]


@app.post("/v1/chat/completions")
async def completions(request: Request):
    body = await request.json()
    app.state.requests.append(body)

    def chunk(delta: dict, **extra) -> str:
        payload = {"id": "stub", "object": "chat.completion.chunk", "created": 0, "model": body["model"], **extra}
        payload.setdefault("choices", [{"index": 0, "delta": delta, "finish_reason": None}])
        return f"data: {json.dumps(payload)}\n\n"

    def stream():
        yield chunk({"role": "assistant", "content": ""})
        for word in WORDS:
            yield chunk({"content": word})
        yield chunk({}, choices=[{"index": 0, "delta": {}, "finish_reason": "stop"}])
        yield chunk({}, choices=[], usage={"prompt_tokens": 321, "completion_tokens": 9, "total_tokens": 330})
        yield "data: [DONE]\n\n"

    return StreamingResponse(stream(), media_type="text/event-stream")
