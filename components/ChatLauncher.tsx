"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { OPEN_CHAT_EVENT, askAssistant } from "@/lib/prompts";
import { Icon } from "./Icon";

// The chat panel is only downloaded when a visitor opens it.
const ChatPanel = dynamic(() => import("./ChatPanel").then((m) => m.ChatPanel), { ssr: false });

export function ChatLauncher({ email }: { email: string }) {
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [ask, setAsk] = useState<{ id: number; text: string } | undefined>();
  const launcher = useRef<HTMLButtonElement>(null);

  const show = useCallback((event?: Event) => {
    const question = (event as CustomEvent<{ question?: string }> | undefined)?.detail?.question;
    if (question) setAsk({ id: Date.now(), text: question });
    setLoaded(true);
    setOpen(true);
  }, []);

  const hide = useCallback(() => {
    setOpen(false);
    requestAnimationFrame(() => launcher.current?.focus());
  }, []);

  useEffect(() => {
    window.addEventListener(OPEN_CHAT_EVENT, show);
    return () => window.removeEventListener(OPEN_CHAT_EVENT, show);
  }, [show]);

  return (
    <>
      <button
        ref={launcher}
        type="button"
        className="chat-launcher"
        hidden={open}
        onClick={() => show()}
        aria-haspopup="dialog"
      >
        <Icon name="sparkle" />
        <span>Ask AI</span>
      </button>
      {/* Stays mounted after the first open so history and any stream survive closing. */}
      {loaded && <ChatPanel open={open} onClose={hide} email={email} ask={ask} />}
    </>
  );
}

export function OpenChatButton({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <button type="button" className={className} onClick={() => askAssistant()}>
      {children}
    </button>
  );
}

/** Opens the assistant with a question about the thing it sits next to. */
export function AskButton({ question, about }: { question: string; about: string }) {
  return (
    <button type="button" className="ask" onClick={() => askAssistant(question)}>
      <Icon name="sparkle" size={14} />
      Ask the assistant<span className="sr-only"> about {about}</span>
    </button>
  );
}
