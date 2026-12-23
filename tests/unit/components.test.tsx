// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ChatPanel } from "@/components/ChatPanel";
import { ContactForm } from "@/components/ContactForm";

afterEach(cleanup);
beforeEach(() => sessionStorage.clear());

const fill = (values: Record<string, string>) => {
  for (const [label, value] of Object.entries(values)) fireEvent.change(screen.getByLabelText(label), { target: { value } });
};
const valid = { Name: "Ada", Email: "ada@example.com", Subject: "Role", Message: "We are hiring a backend engineer." };
const submit = () => fireEvent.click(screen.getByRole("button", { name: "Send message" }));

describe("contact form", () => {
  it("shows accessible errors and sends nothing when invalid", () => {
    const request = vi.fn();
    vi.stubGlobal("fetch", request);
    render(<ContactForm email="o@example.com" />);
    submit();
    expect(screen.getByLabelText("Name").getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(screen.getByLabelText("Name"));
    expect(screen.getByText("Enter a valid email address.")).toBeTruthy();
    expect(request).not.toHaveBeenCalled();
  });

  it("falls back to EmailJS when the server asks it to relay", async () => {
    const request = vi.fn().mockResolvedValueOnce(Response.json({ status: "relay" })).mockResolvedValueOnce(new Response("OK"));
    vi.stubGlobal("fetch", request);
    render(<ContactForm email="o@example.com" />);
    fill(valid);
    submit();
    await screen.findByText(/your message has been sent/i);
    expect(request.mock.calls[1][0]).toContain("api.emailjs.com");
  });

  it("points to email when delivery fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    render(<ContactForm email="o@example.com" />);
    fill(valid);
    submit();
    expect(await screen.findByText(/email o@example.com directly/)).toBeTruthy();
  });
});

describe("assistant panel", () => {
  const stream = (text: string) => new Response(text, { headers: { "Content-Type": "text/event-stream" } });
  const open = () => render(<ChatPanel open onClose={() => {}} email="o@example.com" />);
  const ask = (question: string) => {
    fireEvent.change(screen.getByLabelText("Ask about Onkar's background"), { target: { value: question } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
  };
  const mockChat = (reply: Response) =>
    vi.stubGlobal("fetch", vi.fn((_url: string, init?: RequestInit) =>
      Promise.resolve(init?.method === "POST" ? reply : Response.json({ available: true }))));

  it("renders a streamed answer with sources and keeps it for the session", async () => {
    mockChat(stream(
      'event: token\ndata: {"text":"He used "}\n\nevent: token\ndata: {"text":"Kafka."}\n\n' +
        'event: sources\ndata: {"sources":[{"title":"Experience","url":"/#experience"}]}\n\nevent: done\ndata: {}\n\n',
    ));
    open();
    ask("Kafka?");
    expect(await screen.findByText("He used Kafka.", { selector: "[role=status]" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Experience" }).getAttribute("href")).toBe("/#experience");
    expect(sessionStorage.getItem("assistant-history")).toContain("He used Kafka.");
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.queryByRole("link", { name: "Experience" })).toBeNull();
  });

  it("flags an interrupted stream", async () => {
    mockChat(stream('event: token\ndata: {"text":"Half"}\n\n'));
    open();
    ask("Kafka?");
    expect(await screen.findByText(/interrupted/, { selector: "[role=status]" })).toBeTruthy();
  });

  it("explains when the assistant is offline", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ available: false })));
    open();
    expect(await screen.findByText(/offline right now/)).toBeTruthy();
    await waitFor(() => expect((screen.getByRole("button", { name: "Send" }) as HTMLButtonElement).disabled).toBe(true));
  });
});
