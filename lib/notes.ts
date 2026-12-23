import "server-only";
import fs from "node:fs";
import path from "node:path";
import { parseFrontMatter, readingMinutes } from "./markdown";

const DIR = path.join(process.cwd(), "content", "notes");

export function getNotes() {
  return fs
    .readdirSync(DIR)
    .filter((f) => f.endsWith(".md"))
    .map((file) => {
      const { meta, body } = parseFrontMatter(fs.readFileSync(path.join(DIR, file), "utf8"));
      return { ...meta, slug: file.slice(0, -3), body, minutes: readingMinutes(body) };
    })
    .filter((note) => note.published)
    .sort((a, b) => b.date.localeCompare(a.date));
}
