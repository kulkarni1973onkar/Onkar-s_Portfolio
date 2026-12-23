import { describe, expect, it } from "vitest";
import content from "@/content/portfolio.json";
import { validateContact } from "@/lib/contact";
import { parseBlocks, parseFrontMatter, readingMinutes } from "@/lib/markdown";
import { allow, isSameOrigin } from "@/lib/server/backend";
import { createSseParser } from "@/lib/sse";

describe("contact validation", () => {
  const valid = { name: "Ada", email: "ada@example.com", subject: "Role", message: "We are hiring." };

  it("accepts a complete message", () => expect(validateContact(valid)).toEqual({}));

  it("reports each invalid field", () => {
    expect(Object.keys(validateContact({ name: " ", email: "nope", subject: "", message: "short" }))).toEqual([
      "name",
      "email",
      "subject",
      "message",
    ]);
  });
});

describe("server-sent events", () => {
  it("reassembles events split across chunks", () => {
    const parse = createSseParser();
    expect(parse('event: token\r\ndata: {"te')).toEqual([]);
    expect(parse('xt":"hi"}\r\n\r\nevent: done\ndata: {}\n\n')).toEqual([
      { event: "token", data: '{"text":"hi"}' },
      { event: "done", data: "{}" },
    ]);
  });
});

describe("notes markdown", () => {
  it("parses front matter and blocks without producing HTML", () => {
    const { meta, body } = parseFrontMatter('---\ntitle: "T"\npublished: true\n---\n## H\n\n- a\n- `b`\n\n```js\n<script>\n```\n');
    expect(meta).toMatchObject({ title: "T", published: true });
    expect(parseBlocks(body).map((b) => b.type)).toEqual(["h2", "ul", "code"]);
    expect(readingMinutes("word ".repeat(401))).toBe(3);
  });
});

describe("request guards", () => {
  it("limits a key within its window", () => {
    expect([allow("k", 2, 1000, 0), allow("k", 2, 1000, 1), allow("k", 2, 1000, 2), allow("k", 2, 1000, 1001)]).toEqual([
      true,
      true,
      false,
      true,
    ]);
  });

  it("rejects other origins", () => {
    const request = (origin: string) => new Request("http://site.test/api", { headers: { origin, host: "site.test" } });
    expect(isSameOrigin(request("http://site.test"))).toBe(true);
    expect(isSameOrigin(request("http://evil.test"))).toBe(false);
    expect(isSameOrigin(request("null"))).toBe(false);
  });
});

describe("portfolio content", () => {
  it("has unique project slugs and https links", () => {
    const slugs = content.projects.map((p) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const project of content.projects) {
      for (const link of [project.repo, project.demo]) if (link) expect(link).toMatch(/^https:\/\//);
    }
  });

  it("only shows headline figures that an experience entry states", () => {
    expect(content.highlights.length).toBeGreaterThan(0);
    for (const highlight of content.highlights) {
      const role = content.experience.find((e) => e.id === highlight.experience);
      expect(role, highlight.label).toBeDefined();
      expect(role!.company).toContain(highlight.source);
      expect(role!.achievements.join(" "), highlight.label).toContain(highlight.value);
    }
  });

  it("never rates skills with numbers", () => {
    const levels = content.skills.flatMap((g) => g.items.map((i) => i.level));
    expect(new Set(levels)).toEqual(new Set(["professional", "project", "toolkit"]));
  });
});
