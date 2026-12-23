export const OPEN_CHAT_EVENT = "open-assistant";

export const SUGGESTIONS = [
  "Tell me about Onkar.",
  "What is his Java and Spring Boot experience?",
  "Explain his AI and RAG projects.",
  "Show me his strongest backend projects.",
  "What databases and messaging technologies has he used?",
  "Is he available for immediate joining?",
  "How can I contact him?",
];

/** Opens the assistant. With a question, the assistant sends it straight away. */
export function askAssistant(question?: string) {
  window.dispatchEvent(new CustomEvent(OPEN_CHAT_EVENT, { detail: { question } }));
}
