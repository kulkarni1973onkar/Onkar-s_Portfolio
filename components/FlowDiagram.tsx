import type { CSSProperties } from "react";

/** Architecture diagram as semantic HTML: ordered stages, each with its components. */
export function FlowDiagram({ stages, label }: { stages: { title: string; nodes: string[] }[]; label: string }) {
  return (
    <ol className="flow" aria-label={label}>
      {stages.map((stage, i) => (
        <li key={stage.title} className="flow-stage" style={{ "--n": i } as CSSProperties}>
          <p className="flow-title">{stage.title}</p>
          <ul>
            {stage.nodes.map((node) => (
              <li key={node}>{node}</li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}
