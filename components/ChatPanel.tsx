"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { SUGGESTIONS } from "@/lib/prompts";
import { createSseParser } from "@/lib/sse";
import { Icon } from "./Icon";

export interface Source {
  title: string;
  url: string;
}
export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
  failed?: boolean;
}

const STORE = "assistant-history";
const SESSION = "assistant-session";
const MAX_INPUT = 800;

const WELCOME =
  "Hi! I'm Onkar's AI portfolio assistant. I can help you explore his backend engineering experience, AI projects, technical skills and professional background.";

function loadHistory(): ChatMessage[] {
  try {
    return JSON.parse(sessionStorage.getItem(STORE) || "[]");
  } catch {
    return [];
  }
}

function sessionId(): string {
  let id = sessionStorage.getItem(SESSION);
  if (!id) sessionStorage.setItem(SESSION, (id = crypto.randomUUID()));
  return id;
}

interface Props {
  open: boolean;
  onClose: () => void;
  email: string;
  /** A question asked from elsewhere on the page, such as a project card. */
  ask?: { id: number; text: string };
}

export function ChatPanel({ open, onClose, email, ask }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>(loadHistory);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [available, setAvailable] = useState<boolean | null>(null);
  const [copied, setCopied] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const abort = useRef<AbortController | null>(null);
  const log = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const stick = useRef(true);
  const asked = useRef(0);

  useEffect(() => {
    if (!open) return;
    field.current?.focus();
    fetch("/api/chat")
      .then((r) => r.json())
      .then((b: { available: boolean }) => setAvailable(b.available))
      .catch(() => setAvailable(false));
  }, [open]);

  useEffect(() => {
    sessionStorage.setItem(STORE, JSON.stringify(messages.slice(-30)));
    // Follow the stream unless the visitor has scrolled up to read.
    if (stick.current && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages, open]);

  async function send(text: string) {
    const question = text.trim();
    if (!question || busy || available === false) return;
    const history = messages
      .filter((m) => !m.failed && m.content)
      .slice(-6)
      .map(({ role, content }) => ({ role, content: content.slice(0, 2000) }));
    stick.current = true;
    setInput("");
    setBusy(true);
    setMessages((m) => [...m, { role: "user", content: question }, { role: "assistant", content: "" }]);

    const update = (patch: (m: ChatMessage) => ChatMessage) =>
      setMessages((all) => (all.length ? [...all.slice(0, -1), patch(all[all.length - 1])] : all));

    const controller = new AbortController();
    abort.current = controller;
    let answer = "";
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: sessionId(), message: question, history }),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error || "The assistant is unavailable right now.");
      }
      const parse = createSseParser();
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let finished = false;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        for (const { event, data } of parse(value)) {
          const payload = JSON.parse(data);
          if (event === "token") {
            answer += payload.text;
            update((m) => ({ ...m, content: answer }));
          } else if (event === "sources") update((m) => ({ ...m, sources: payload.sources }));
          else if (event === "error") throw new Error(payload.message);
          else if (event === "done") finished = true;
        }
      }
      if (!finished) throw new Error("The answer was interrupted. Please try again.");
      setAnnouncement(answer);
    } catch (error) {
      const message = controller.signal.aborted ? "Stopped." : (error as Error).message;
      update((m) => ({ ...m, content: answer ? `${answer}\n\n${message}` : message, failed: true }));
      setAnnouncement(message);
    } finally {
      setBusy(false);
      abort.current = null;
    }
  }

  // Send a question passed in from the page once, waiting for any answer in progress.
  useEffect(() => {
    if (!ask || busy || asked.current === ask.id) return;
    asked.current = ask.id;
    void send(ask.text);
  }, [ask, busy]);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void send(input);
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void send(input);
    }
  }

  function clear() {
    abort.current?.abort();
    setMessages([]);
    sessionStorage.removeItem(SESSION);
    field.current?.focus();
  }

  async function copy(text: string, index: number) {
    await navigator.clipboard.writeText(text);
    setCopied(index);
    setTimeout(() => setCopied(null), 1500);
  }

  return (
    <div
      className="chat-panel"
      role="dialog"
      aria-labelledby="chat-title"
      hidden={!open}
      onKeyDown={(e) => e.key === "Escape" && onClose()}
    >
      <div className="chat-head">
        <span className="chat-avatar" aria-hidden="true">
          <Icon name="sparkle" size={16} />
        </span>
        <div>
          <h2 id="chat-title">Onkar&apos;s AI Portfolio Assistant</h2>
          <p>An AI assistant, not Onkar. Check important details with him.</p>
        </div>
        <button type="button" onClick={clear} disabled={!messages.length}>
          Clear
        </button>
        <button type="button" onClick={onClose} aria-label="Close assistant">
          ✕
        </button>
      </div>

      <div
        className="chat-log"
        ref={log}
        tabIndex={0}
        aria-label="Conversation"
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
        }}
      >
        <div className="bubble assistant">{WELCOME}</div>
        {available === false && (
          <div className="bubble notice">
            The live assistant is offline right now. You can still explore the <Link href="/#projects" onClick={onClose}>projects</Link> and{" "}
            <Link href="/#experience" onClick={onClose}>experience</Link>, or email <a href={`mailto:${email}`}>{email}</a>.
          </div>
        )}
        {!messages.length && available !== false && (
          <ul className="suggestions" aria-label="Suggested questions">
            {SUGGESTIONS.map((s) => (
              <li key={s}>
                <button type="button" onClick={() => void send(s)}>
                  {s}
                </button>
              </li>
            ))}
          </ul>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`bubble ${m.role}${m.failed ? " failed" : ""}`}>
            <span className="sr-only">{m.role === "user" ? "You: " : "Assistant: "}</span>
            {m.content || (
              <span className="typing">
                <i aria-hidden="true" />
                <i aria-hidden="true" />
                <i aria-hidden="true" />
                <span className="sr-only">Thinking…</span>
              </span>
            )}
            {busy && i === messages.length - 1 && m.content && <i className="stream-caret" aria-hidden="true" />}
            {!!m.sources?.length && (
              <ul className="sources" aria-label="Sources">
                {m.sources.map((s) => (
                  <li key={s.url + s.title}>
                    <Link href={s.url} onClick={onClose}>
                      {s.title}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {m.role === "assistant" && m.content && !m.failed && !(busy && i === messages.length - 1) && (
              <button type="button" className="copy" onClick={() => void copy(m.content, i)}>
                {copied === i ? "Copied" : "Copy"}
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Announce only finished answers, not every streamed token. */}
      <p className="sr-only" role="status">
        {announcement}
      </p>

      <form className="chat-input" onSubmit={onSubmit}>
        <label htmlFor="chat-message" className="sr-only">
          Ask about Onkar&apos;s background
        </label>
        <textarea
          id="chat-message"
          ref={field}
          rows={1}
          maxLength={MAX_INPUT}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Ask about his work"
          disabled={available === false}
        />
        {busy ? (
          <button type="button" className="btn btn-small" onClick={() => abort.current?.abort()}>
            Stop
          </button>
        ) : (
          <button type="submit" className="btn btn-primary btn-small" disabled={!input.trim() || available === false}>
            Send
          </button>
        )}
      </form>
      <p className="privacy">
        Privacy: your chat history stays in this browser tab. Messages are sent to this site&apos;s server and an AI model
        provider to generate replies. This site doesn&apos;t save your text; the provider may keep it briefly under its own
        policy. Don&apos;t share personal information.
      </p>
    </div>
  );
}
