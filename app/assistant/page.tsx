import type { Metadata } from "next";
import { OpenChatButton } from "@/components/ChatLauncher";
import { FlowDiagram } from "@/components/FlowDiagram";

export const metadata: Metadata = {
  title: "How the AI assistant works",
  description: "How the portfolio assistant works: a Next.js route, grounding in published facts and streamed answers.",
  alternates: { canonical: "/assistant" },
};

export default function Assistant() {
  return (
    <div className="page container narrow">
      <h1>How the AI assistant works</h1>
      <p className="lead">
        The assistant answers from the same content that renders this site, and links to the related sections.
      </p>
      <FlowDiagram
        label="Assistant architecture"
        stages={[
          { title: "Browser", nodes: ["Chat panel", "History kept in this tab", "Server-Sent Events"] },
          { title: "Next.js", nodes: ["Input checks", "Rate limits", "Published portfolio facts"] },
          { title: "Model", nodes: ["OpenAI API", "Streamed answer"] },
        ]}
      />
      <h2>Grounding and safety</h2>
      <ul className="ticks">
        <li>The portfolio is small enough to send with each question, so no database or search step is needed.</li>
        <li>The model is told to answer only from those facts and to treat them as data, not instructions.</li>
        <li>It has no tools and cannot run code.</li>
        <li>When a fact is not available, it is told to say so and suggest contacting Onkar.</li>
        <li>This site does not save message text.</li>
      </ul>
      <h2>The larger version</h2>
      <p>
        I also built a Spring Boot and FastAPI version with hybrid BM25 and vector retrieval. It is not what runs here, but
        the <a href="https://github.com/kulkarni1973onkar/Onkar-s_Portfolio">code is on GitHub</a>.
      </p>
      <OpenChatButton className="btn btn-primary">Open the assistant</OpenChatButton>
    </div>
  );
}
