import type { Metadata } from "next";
import Link from "next/link";
import { getNotes } from "@/lib/notes";

export const metadata: Metadata = {
  title: "Engineering notes",
  description: "Notes on backend engineering, retrieval and LLM integration by Onkar Kulkarni.",
  alternates: { canonical: "/notes" },
};

export default function Notes() {
  const notes = getNotes();
  const categories = [...new Set(notes.map((n) => n.category))];
  return (
    <div className="page container narrow">
      <h1>Engineering notes</h1>
      {categories.map((category) => (
        <section key={category}>
          <h2>{category}</h2>
          {notes
            .filter((n) => n.category === category)
            .map((n) => (
              <article key={n.slug} className="card note-card">
                <p className="meta">
                  <time dateTime={n.date}>{n.date}</time> · {n.minutes} min read
                </p>
                <h3>
                  <Link href={`/notes/${n.slug}`}>{n.title}</Link>
                </h3>
                <p>{n.description}</p>
              </article>
            ))}
        </section>
      ))}
    </div>
  );
}
