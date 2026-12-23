import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AskButton } from "@/components/ChatLauncher";
import { FlowDiagram } from "@/components/FlowDiagram";
import { getProject, projects } from "@/lib/content";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => projects.map((p) => ({ slug: p.slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const project = getProject((await params).slug);
  if (!project) return {};
  const url = `/projects/${project.slug}`;
  return {
    title: `${project.name} — case study`,
    description: project.short,
    alternates: { canonical: url },
    openGraph: { type: "article", title: project.name, description: project.short, url },
  };
}

function Block({ title, items }: { title: string; items: string[] }) {
  return (
    <section>
      <h2>{title}</h2>
      <ul className="ticks">
        {items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
    </section>
  );
}

export default async function CaseStudy({ params }: Props) {
  const project = getProject((await params).slug);
  if (!project) notFound();
  return (
    <article className="page container narrow">
      <p>
        <Link href="/#projects">← All projects</Link>
      </p>
      <p className="meta">
        {project.category} · {project.context}
      </p>
      <h1>{project.name}</h1>
      <p className="lead">{project.short}</p>
      <ul className="badges" aria-label="Technology stack">
        {project.stack.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
      <div className="actions">
        {project.repo && (
          <a className="btn" href={project.repo} target="_blank" rel="noopener noreferrer">{project.repoLabel ?? "GitHub repository"}</a>
        )}
        {project.demo && (
          <a className="btn btn-primary" href={project.demo} target="_blank" rel="noopener noreferrer">Live demo</a>
        )}
        <AskButton question={`Tell me about the ${project.name} project.`} about={project.name} />
      </div>

      <section>
        <h2>Problem</h2>
        <p>{project.problem}</p>
      </section>
      <section>
        <h2>Overview</h2>
        <p>{project.overview}</p>
      </section>
      <Block title="My contribution" items={project.contribution} />
      {project.diagram.length > 0 && (
        <section>
          <h2>Architecture</h2>
          <FlowDiagram stages={project.diagram} label={`${project.name} architecture`} />
          {project.diagramNote && <p className="note">{project.diagramNote}</p>}
        </section>
      )}
      <Block title="Implementation" items={project.implementation} />
      <Block title="Engineering decisions" items={project.decisions} />
      <Block title="Challenges" items={project.challenges} />
      <Block title="Results" items={project.results} />
      <p className="callout">
        Want to discuss this work? <Link href="/#contact">Get in touch</Link>.
      </p>
    </article>
  );
}
