import type { Metadata } from "next";
import { OpenChatButton } from "@/components/ChatLauncher";
import { FlowDiagram } from "@/components/FlowDiagram";

export const metadata: Metadata = {
  title: "How the AI assistant works",
  description: "Architecture of the portfolio assistant: Next.js, Spring Boot, FastAPI, hybrid retrieval and streaming.",
  alternates: { canonical: "/assistant" },
};

export default function Assistant() {
  return (
    <div className="page container narrow">
      <h1>How the AI assistant works</h1>
      <p className="lead">
        The assistant answers from a knowledge base built from the same content as this site, and links to the pages it used.
      </p>
      <FlowDiagram
        label="Assistant architecture"
        stages={[
          { title: "Browser", nodes: ["Chat panel", "History kept in this tab", "Server-Sent Events"] },
          { title: "Next.js", nodes: ["Same-origin proxy route", "Size and rate checks"] },
          { title: "Spring Boot", nodes: ["Validation", "Rate limit and token budget", "Anonymous metrics"] },
          { title: "FastAPI", nodes: ["pgvector and BM25", "Reciprocal rank fusion", "LangChain prompt"] },
          { title: "Model", nodes: ["Configurable OpenAI-compatible provider"] },
        ]}
      />
      <h2>Grounding and safety</h2>
      <ul className="ticks">
        <li>The model receives only retrieved public facts, marked as untrusted data.</li>
        <li>It has no tools and cannot run code.</li>
        <li>When a fact is not available it says so and suggests contacting Onkar.</li>
        <li>Message text is not stored by the server.</li>
      </ul>
      <OpenChatButton className="btn btn-primary">Open the assistant</OpenChatButton>
    </div>
  );
}
