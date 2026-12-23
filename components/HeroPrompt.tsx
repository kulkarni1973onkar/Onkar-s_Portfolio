"use client";

import { useEffect, useState, type FormEvent } from "react";
import { SUGGESTIONS, askAssistant } from "@/lib/prompts";
import { Icon } from "./Icon";

const EXAMPLES = SUGGESTIONS.slice(1, 6);
const CHIPS = [
  { label: "Strongest backend work", question: SUGGESTIONS[3] },
  { label: "AI and RAG projects", question: SUGGESTIONS[2] },
  { label: "Availability", question: SUGGESTIONS[5] },
];

/** A question box in the hero that hands the question to the site's assistant. */
export function HeroPrompt() {
  const [value, setValue] = useState("");
  const [hint, setHint] = useState(EXAMPLES[0]);

  // Type out example questions, one after another, as a moving placeholder.
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let example = 0;
    let length = EXAMPLES[0].length;
    let erasing = true;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const text = EXAMPLES[example];
      let wait = erasing ? 16 : 34;
      if (erasing && length === 0) {
        erasing = false;
        example = (example + 1) % EXAMPLES.length;
      } else if (!erasing && length === text.length) {
        erasing = true;
        wait = 2200;
      } else length += erasing ? -1 : 1;
      setHint(EXAMPLES[example].slice(0, length));
      timer = setTimeout(tick, wait);
    };
    timer = setTimeout(tick, 2600);
    return () => clearTimeout(timer);
  }, []);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    askAssistant(value.trim() || undefined);
    setValue("");
  }

  return (
    <div className="prompt-wrap">
      <p className="prompt-label" id="prompt-label">
        <Icon name="sparkle" size={14} />
        Or ask my AI assistant
      </p>
      <form className="prompt" onSubmit={onSubmit}>
        <input
          aria-labelledby="prompt-label"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          maxLength={800}
          autoComplete="off"
          enterKeyHint="send"
        />
        {!value && (
          <span className="prompt-hint" aria-hidden="true">
            {hint}
            <i className="stream-caret" />
          </span>
        )}
        <button type="submit" className="prompt-send">
          <Icon name="arrow" size={18} />
          <span className="sr-only">Ask the assistant</span>
        </button>
      </form>
      <ul className="prompt-chips" aria-label="Example questions">
        {CHIPS.map((chip) => (
          <li key={chip.label}>
            <button type="button" onClick={() => askAssistant(chip.question)}>
              {chip.label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
