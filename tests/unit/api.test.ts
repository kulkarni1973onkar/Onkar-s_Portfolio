import { beforeEach, describe, expect, it, vi } from "vitest";
import * as chat from "@/app/api/chat/route";
import * as contact from "@/app/api/contact/route";

let visitor = 0;
const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  new Request(`http://site.test${path}`, {
    method: "POST",
    headers: { host: "site.test", "x-real-ip": `10.0.0.${visitor}`, ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

const message = { name: "Ada", email: "ada@example.com", subject: "Role", message: "We are hiring." };

beforeEach(() => {
  visitor++; // a fresh rate-limit bucket per test
});

describe("chat proxy", () => {
  it("is unavailable without a backend", async () => {
    vi.stubEnv("BACKEND_URL", "");
    expect(await (await chat.GET()).json()).toEqual({ available: false });
    expect((await chat.POST(post("/api/chat", {}))).status).toBe(503);
  });

  it("streams from the backend with the proxy secret", async () => {
    vi.stubEnv("BACKEND_URL", "http://backend.test/");
    vi.stubEnv("PROXY_SHARED_SECRET", "s3cret");
    const upstream = vi.fn().mockResolvedValue(new Response("event: done\ndata: {}\n\n"));
    vi.stubGlobal("fetch", upstream);

    const response = await chat.POST(post("/api/chat", { message: "hi" }));

    expect(response.headers.get("content-type")).toContain("text/event-stream");
    expect(await response.text()).toContain("event: done");
    expect(upstream.mock.calls[0][0]).toBe("http://backend.test/api/v1/chat");
    expect(upstream.mock.calls[0][1].headers).toMatchObject({ "X-Proxy-Secret": "s3cret", "X-Client-Ip": `10.0.0.${visitor}` });
  });

  it("passes on the backend's limit message but hides server errors", async () => {
    vi.stubEnv("BACKEND_URL", "http://backend.test");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(Response.json({ error: "Daily limit." }, { status: 429 }))
      .mockRejectedValueOnce(new Error("ECONNREFUSED 10.1.1.1")));
    const limited = await chat.POST(post("/api/chat", {}));
    expect([limited.status, await limited.json()]).toEqual([429, { error: "Daily limit." }]);
    const down = await chat.POST(post("/api/chat", {}));
    expect(down.status).toBe(502);
    expect(await down.text()).not.toContain("10.1.1.1");
  });

  it("rejects cross-origin, oversized and malformed requests, then rate limits", async () => {
    vi.stubEnv("BACKEND_URL", "");
    expect((await chat.POST(post("/api/chat", {}, { origin: "http://evil.test" }))).status).toBe(403);
    expect((await chat.POST(post("/api/chat", "x".repeat(13_000)))).status).toBe(413);
    expect((await chat.POST(post("/api/chat", "{"))).status).toBe(400);
    for (let i = 0; i < 10; i++) await chat.POST(post("/api/chat", {}));
    expect((await chat.POST(post("/api/chat", {}))).status).toBe(429);
  });
});

describe("contact endpoint", () => {
  it("validates on the server", async () => {
    const response = await contact.POST(post("/api/contact", { ...message, email: "bad" }));
    expect(response.status).toBe(422);
    expect((await response.json()).errors).toHaveProperty("email");
  });

  it("asks the browser to relay when no mailer is configured", async () => {
    vi.stubEnv("BACKEND_URL", "");
    expect(await (await contact.POST(post("/api/contact", message))).json()).toEqual({ status: "relay" });
  });

  it("reports delivery only when the backend confirms it", async () => {
    vi.stubEnv("BACKEND_URL", "http://backend.test");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(Response.json({ status: "delivered" }))
      .mockResolvedValueOnce(new Response("oops", { status: 500 })));
    expect(await (await contact.POST(post("/api/contact", message))).json()).toEqual({ status: "delivered" });
    expect(await (await contact.POST(post("/api/contact", message))).json()).toEqual({ status: "relay" });
  });

  it("silently drops bots", async () => {
    const upstream = vi.fn();
    vi.stubGlobal("fetch", upstream);
    expect(await (await contact.POST(post("/api/contact", { ...message, website: "spam" }))).json()).toEqual({ status: "delivered" });
    expect(upstream).not.toHaveBeenCalled();
  });
});
