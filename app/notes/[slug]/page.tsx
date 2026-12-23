import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FlowDiagram } from "@/components/FlowDiagram";
import { parseBlocks, type Inline } from "@/lib/markdown";
import { getNotes } from "@/lib/notes";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => getNotes().map((n) => ({ slug: n.slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const note = getNotes().find((n) => n.slug === slug);
  if (!note) return {};
  const url = `/notes/${slug}`;
  return {
    title: note.title,
    description: note.description,
    alternates: { canonical: url },
    openGraph: { type: "article", title: note.title, description: note.description, url },
  };
}

const text = (inline: Inline[]) =>
  inline.map((part, i) => (part.type === "code" ? <code key={i}>{part.value}</code> : part.value));

export default async function Note({ params }: Props) {
  const { slug } = await params;
  const note = getNotes().find((n) => n.slug === slug);
  if (!note) notFound();
  return (
    <article className="page container narrow prose">
      <p>
        <Link href="/notes">← All notes</Link>
      </p>
      <p className="meta">
        {note.category} · <time dateTime={note.date}>{note.date}</time> · {note.minutes} min read
      </p>
      <h1>{note.title}</h1>
      {parseBlocks(note.body).map((block, i) => {
        // ```flow blocks are diagrams: one "Stage: part | part" line per stage.
        if (block.type === "code" && block.lang === "flow")
          return (
            <FlowDiagram
              key={i}
              label="Diagram"
              stages={block.value.split("\n").map((line) => {
                const [title, nodes] = line.split(":");
                return { title, nodes: nodes.split("|").map((node) => node.trim()) };
              })}
            />
          );
        if (block.type === "code")
          return (
            <pre key={i} tabIndex={0} aria-label={`${block.lang} code`}>
              <code>{block.value}</code>
            </pre>
          );
        if (block.type === "ul")
          return (
            <ul key={i}>
              {block.items.map((item, j) => (
                <li key={j}>{text(item)}</li>
              ))}
            </ul>
          );
        const Tag = block.type;
        return <Tag key={i}>{text(block.inline)}</Tag>;
      })}
    </article>
  );
}
