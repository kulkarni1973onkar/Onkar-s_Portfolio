import Link from "next/link";
import type { Project } from "@/lib/content";

export function ProjectCard({ project }: { project: Project }) {
  return (
    <article className="card project-card">
      {/* Arrows only where the labels are real pipeline stages, not a list of technologies. */}
      <div className={`project-visual${project.diagram.length ? " pipeline" : ""}`} aria-hidden="true">
        {(project.diagram.length ? project.diagram.map((s) => s.title) : project.stack.slice(0, 3)).map((t) => (
          <span key={t}>{t}</span>
        ))}
      </div>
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
      </div>
    </article>
  );
}
