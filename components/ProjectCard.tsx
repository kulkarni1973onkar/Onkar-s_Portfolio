import Link from "next/link";
import type { CSSProperties } from "react";
import type { Project } from "@/lib/content";
import { AskButton } from "./ChatLauncher";

export function ProjectCard({ project }: { project: Project }) {
  // Animated connectors only where the labels are real pipeline stages, not a list of technologies.
  const staged = project.diagram.length > 0;
  return (
    <article className="card project-card" data-reveal>
      <div className={`project-visual${staged ? " pipeline" : ""}`} aria-hidden="true">
        <small>{staged ? "pipeline" : "stack"}</small>
        {(staged ? project.diagram.map((s) => s.title) : project.stack.slice(0, 3)).map((t, i) => (
          <span key={t} className="node" style={{ "--n": i } as CSSProperties}>
            {t}
          </span>
        ))}
      </div>
      <div className="project-body">
        <p className="meta">
          {project.category} · {project.context}
        </p>
        <h3>{project.name}</h3>
        <p>{project.short}</p>
        <p className="outcome">{project.outcome}</p>
        <ul className="badges" aria-label="Technologies">
          {project.stack.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <div className="card-links">
          <Link href={`/projects/${project.slug}`} className="arrow-link">
            View case study<span className="sr-only">: {project.name}</span>
          </Link>
          {project.repo && (
            <a href={project.repo} target="_blank" rel="noopener noreferrer">
              GitHub<span className="sr-only">: {project.name}</span>
            </a>
          )}
          {project.demo && (
            <a href={project.demo} target="_blank" rel="noopener noreferrer">
              Live demo<span className="sr-only">: {project.name}</span>
            </a>
          )}
          <AskButton question={`Tell me about the ${project.name} project.`} about={project.name} />
        </div>
      </div>
    </article>
  );
}
