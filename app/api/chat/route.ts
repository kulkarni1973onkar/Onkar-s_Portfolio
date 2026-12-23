import { apiKey, parseChat, streamAnswer } from "@/lib/server/assistant";
import { allow, backendUrl, clientIp, isSameOrigin, proxyHeaders } from "@/lib/server/backend";

/*
 * With OPENAI_API_KEY set, this route answers by itself. With BACKEND_URL set,
 * it proxies to the Spring Boot service instead.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_BODY = 12_000;

const fail = (status: number, error: string) => Response.json({ error }, { status });

export async function GET() {
  const url = backendUrl();
  if (!url) return Response.json({ available: apiKey() !== null });
  try {
    const res = await fetch(`${url}/api/v1/chat/status`, { signal: AbortSignal.timeout(8000), cache: "no-store" });
    const body = (await res.json()) as { available?: boolean };
    return Response.json({ available: res.ok && body.available === true });
  } catch {
    return Response.json({ available: false });
  }
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail(403, "Cross-origin requests are not allowed.");
  if (!allow(`chat:${clientIp(request)}`, 12, 60_000)) return fail(429, "Too many messages. Please wait a minute.");

  const raw = await request.text();
  if (raw.length > MAX_BODY) return fail(413, "That message is too long.");
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return fail(400, "Invalid request.");
  }

  const url = backendUrl();
  if (!url) return answerDirectly(request, body);

  try {
    const upstream = await fetch(`${url}/api/v1/chat`, {
      method: "POST",
      headers: { ...proxyHeaders(request), Accept: "text/event-stream" },
      body: raw,
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(55_000)]),
      cache: "no-store",
    });
    if (!upstream.ok || !upstream.body) {
      const body = (await upstream.json().catch(() => null)) as { error?: string } | null;
      return fail(upstream.status >= 500 ? 502 : upstream.status, body?.error || "The assistant is unavailable right now.");
    }
    return new Response(upstream.body, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no",
      },
    });
  } catch {
    return fail(502, "The assistant did not respond in time. Please try again.");
  }
}

async function answerDirectly(request: Request, body: unknown) {
  const key = apiKey();
  if (!key) return fail(503, "The AI assistant is not connected yet.");
  const chat = parseChat(body);
  if (!chat) return fail(400, "Invalid request.");
  // Counted per server instance; the hard spending limit is the one set with the model provider.
  if (!allow("chat:all", Number(process.env.DAILY_CHAT_LIMIT) || 300, 86_400_000))
    return fail(429, "The assistant has reached today's usage limit.");

  try {
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(55_000)]);
    return (await streamAnswer(key, chat, signal)) ?? fail(502, "The assistant is unavailable right now.");
  } catch {
    return fail(502, "The assistant did not respond in time. Please try again.");
  }
}
