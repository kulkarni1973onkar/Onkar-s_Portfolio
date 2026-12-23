/** Minimal parser for the Markdown subset used by engineering notes. Produces data, never raw HTML. */
export type Inline = { type: "text" | "code"; value: string };
export type Block =
  | { type: "h2" | "h3"; inline: Inline[] }
  | { type: "p"; inline: Inline[] }
  | { type: "ul"; items: Inline[][] }
  | { type: "code"; lang: string; value: string };

export interface NoteMeta {
  title: string;
  description: string;
  category: string;
  date: string;
  published: boolean;
}

export function parseInline(text: string): Inline[] {
  return text
    .split(/(`[^`]+`)/g)
    .filter(Boolean)
    .map((part) =>
      part.startsWith("`") && part.endsWith("`")
        ? { type: "code", value: part.slice(1, -1) }
        : { type: "text", value: part },
    );
}

export function parseFrontMatter(source: string): { meta: NoteMeta; body: string } {
  const match = source.replace(/\r\n/g, "\n").match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) throw new Error("Note is missing front matter");
  const raw: Record<string, string> = {};
  for (const line of match[1].split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) raw[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^"(.*)"$/, "$1");
  }
  return {
    meta: {
      title: raw.title ?? "",
      description: raw.description ?? "",
      category: raw.category ?? "",
      date: raw.date ?? "",
      published: raw.published === "true",
    },
    body: match[2],
  };
}

export function parseBlocks(body: string): Block[] {
  const lines = body.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
    } else if (line.startsWith("```")) {
      const lang = line.slice(3).trim();
      const code: string[] = [];
      for (i++; i < lines.length && !lines[i].startsWith("```"); i++) code.push(lines[i]);
      i++;
      blocks.push({ type: "code", lang, value: code.join("\n") });
    } else if (line.startsWith("### ")) {
      blocks.push({ type: "h3", inline: parseInline(line.slice(4)) });
      i++;
    } else if (line.startsWith("## ")) {
      blocks.push({ type: "h2", inline: parseInline(line.slice(3)) });
      i++;
    } else if (line.startsWith("- ")) {
      const items: Inline[][] = [];
      for (; i < lines.length && lines[i].startsWith("- "); i++) items.push(parseInline(lines[i].slice(2)));
      blocks.push({ type: "ul", items });
    } else {
      const text: string[] = [];
      for (; i < lines.length && lines[i].trim() && !/^(```|## |### |- )/.test(lines[i]); i++) text.push(lines[i].trim());
      blocks.push({ type: "p", inline: parseInline(text.join(" ")) });
    }
  }
  return blocks;
}

export const readingMinutes = (body: string) => Math.max(1, Math.ceil(body.split(/\s+/).filter(Boolean).length / 200));
