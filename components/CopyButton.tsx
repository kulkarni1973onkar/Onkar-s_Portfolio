"use client";

import { useState } from "react";
import { Icon } from "./Icon";

export function CopyButton({ value, what }: { value: string; what: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard access was refused; the text is still on the page to select.
    }
  }

  return (
    <>
      <button type="button" className="copy-btn" data-copied={copied || undefined} onClick={() => void copy()}>
        <Icon name={copied ? "check" : "copy"} size={14} />
        {copied ? "Copied" : "Copy"}
        <span className="sr-only"> {what}</span>
      </button>
      {/* Announced by screen readers; sits outside the button so the button keeps its full name. */}
      <span className="sr-only" role="status">
        {copied ? `Copied ${what}` : ""}
      </span>
    </>
  );
}
