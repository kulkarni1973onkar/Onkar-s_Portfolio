"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { askAssistant } from "@/lib/prompts";
import { NAV } from "@/lib/site";
import { toggleTheme } from "@/lib/theme";
import { Icon, type IconName } from "./Icon";

export interface PaletteData {
  projects: { slug: string; name: string }[];
  notes: { slug: string; title: string }[];
  email: string;
  github: string;
  linkedin: string;
  resumeUrl: string;
}

interface Command {
  id: string;
  kind: string;
  label: string;
  icon: IconName;
  keywords?: string;
  /** Keep focus where it was (copying, switching theme) instead of moving to a new place. */
  stay?: boolean;
  run: () => void;
}

/** Keyboard-first menu: jump to any section, case study or note, run an action, or ask the assistant. */
export function CommandPalette({ data, onClose }: { data: PaletteData; onClose: (restoreFocus: boolean) => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const list = useRef<HTMLUListElement>(null);

  const commands = useMemo<Command[]>(() => {
    const go = (href: string) => () => router.push(href);
    const open = (url: string) => () => window.open(url, "_blank", "noopener,noreferrer");
    return [
      ...NAV.map((n): Command => ({ id: `nav-${n.label}`, kind: "Section", label: n.label, icon: "hash", run: go(n.href) })),
      ...data.projects.map(
        (p): Command => ({ id: `project-${p.slug}`, kind: "Case study", label: p.name, icon: "layers", keywords: "project", run: go(`/projects/${p.slug}`) }),
      ),
      ...data.notes.map(
        (n): Command => ({ id: `note-${n.slug}`, kind: "Note", label: n.title, icon: "note", keywords: "writing article", run: go(`/notes/${n.slug}`) }),
      ),
      { id: "all-notes", kind: "Page", label: "All engineering notes", icon: "note", run: go("/notes") },
      { id: "about-assistant", kind: "Page", label: "How the assistant works", icon: "sparkle", run: go("/assistant") },
      { id: "resume", kind: "Action", label: "Download resume", icon: "download", keywords: "cv pdf", run: () => window.location.assign(data.resumeUrl) },
      { id: "copy-email", kind: "Action", label: "Copy email address", icon: "copy", keywords: "contact mail", stay: true, run: () => void navigator.clipboard?.writeText(data.email) },
      { id: "github", kind: "Link", label: "GitHub profile", icon: "github", keywords: "code repositories", run: open(data.github) },
      { id: "linkedin", kind: "Link", label: "LinkedIn profile", icon: "linkedin", run: open(data.linkedin) },
      { id: "theme", kind: "Action", label: "Switch light or dark theme", icon: "moon", keywords: "mode appearance", stay: true, run: () => toggleTheme() },
      { id: "assistant", kind: "AI", label: "Open the AI assistant", icon: "sparkle", keywords: "chat ask question", run: () => askAssistant() },
    ];
  }, [data, router]);

  const text = query.trim();
  const results = useMemo(() => {
    const terms = text.toLowerCase().split(/\s+/).filter(Boolean);
    const found = commands.filter((c) => {
      const haystack = `${c.label} ${c.kind} ${c.keywords ?? ""}`.toLowerCase();
      return terms.every((term) => haystack.includes(term));
    });
    // Anything typed can also go to the assistant as a question.
    if (text) found.push({ id: "ask", kind: "AI", label: `Ask the assistant: “${text}”`, icon: "sparkle", run: () => askAssistant(text) });
    return found;
  }, [commands, text]);
  const active = results[Math.min(index, results.length - 1)];

  useEffect(() => {
    const root = document.documentElement;
    const previous = document.body.style.overflow;
    // Where the scrollbar takes up room, keep that room so the page does not jump sideways.
    if (window.innerWidth > root.clientWidth) root.style.scrollbarGutter = "stable";
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
      root.style.scrollbarGutter = "";
    };
  }, []);

  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function choose(command: Command) {
    onClose(!!command.stay);
    command.run();
  }

  function onKeyDown(event: KeyboardEvent) {
    const move = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (move) {
      event.preventDefault();
      setIndex((Math.min(index, results.length - 1) + move + results.length) % results.length);
    } else if (event.key === "Enter" && active) {
      event.preventDefault();
      choose(active);
    } else if (event.key === "Escape") {
      event.stopPropagation();
      onClose(true);
    } else if (event.key === "Tab") event.preventDefault(); // the search box is the only stop
  }

  return createPortal(
    <div className="palette-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose(true)}>
      <div className="palette" role="dialog" aria-modal="true" aria-label="Command menu" onKeyDown={onKeyDown}>
        <div className="palette-input">
          <Icon name="search" />
          <input
            autoFocus
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={active ? `palette-${active.id}` : undefined}
            aria-autocomplete="list"
            aria-label="Search pages, projects and actions, or ask a question"
            placeholder="Search or ask a question…"
            value={query}
            maxLength={200}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => {
              setQuery(e.target.value);
              setIndex(0);
            }}
          />
          <kbd>Esc</kbd>
        </div>
        <ul id="palette-list" ref={list} className="palette-list" role="listbox" aria-label="Results">
          {results.map((command) => (
            <li
              key={command.id}
              id={`palette-${command.id}`}
              role="option"
              aria-selected={command === active}
              onMouseMove={() => setIndex(results.indexOf(command))}
              onClick={() => choose(command)}
            >
              <Icon name={command.icon} size={16} />
              <span>{command.label}</span>
              <span className="kind">{command.kind}</span>
            </li>
          ))}
        </ul>
        <p className="palette-foot" aria-hidden="true">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> to move
          </span>
          <span>
            <kbd>↵</kbd> to select
          </span>
          <span>Type a question to ask the AI assistant</span>
        </p>
      </div>
    </div>,
    document.body,
  );
}
