/**
 * Starts the whole chain for end-to-end tests:
 *   Next.js -> Spring Boot -> FastAPI -> PostgreSQL/pgvector + a stub model server.
 * The model is a stub, so these tests check plumbing and behaviour, not answer quality.
 *
 * Prerequisites: `npm run build`, `mvn package` in services/api, and the Python venv in services/ai.
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const ai = `${root}services/ai`;
const python = [`${ai}/.venv/Scripts/python.exe`, `${ai}/.venv/bin/python`].find(existsSync) ?? "python";
const java = process.env.JAVA_HOME ? `${process.env.JAVA_HOME}/bin/java` : "java";

const children = [];
function run(name, command, args, { cwd = root, env = {}, onLine } = {}) {
  const child = spawn(command, args, { cwd, env: { ...process.env, ...env } });
  const log = (data) => {
    const text = data.toString();
    onLine?.(text);
    if (process.env.E2E_VERBOSE || /ERROR|Exception|Traceback/.test(text)) process.stderr.write(`[${name}] ${text}`);
  };
  child.stdout.on("data", log);
  child.stderr.on("data", log);
  child.on("exit", (code) => code && process.stderr.write(`[${name}] exited with ${code}\n`));
  children.push(child);
  return child;
}

function stop() {
  for (const child of children) child.kill();
  process.exit();
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);

async function until(check, what, timeout = 180_000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (await check().catch(() => false)) return;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  process.stderr.write(`Timed out waiting for ${what}\n`);
  stop();
}

// E2E_DATABASE_URL points at an existing PostgreSQL with pgvector. CI sets it because the
// bundled server listens only on a Unix socket on Linux, which the Java driver cannot use.
let databaseUrl = process.env.E2E_DATABASE_URL ?? "";
if (!databaseUrl) {
  run("db", python, ["devdb.py", "e2e"], {
    cwd: ai,
    onLine: (text) => (databaseUrl ||= text.match(/postgresql:\/\/\S+/)?.[0] ?? ""),
  });
  await until(async () => databaseUrl, "PostgreSQL");
}
const database = new URL(databaseUrl);

const secrets = { AI_SERVICE_TOKEN: "e2e-ai-token", PROXY_SHARED_SECRET: "e2e-proxy-secret" };

run("llm", python, ["-m", "uvicorn", "tests.stub_llm:app", "--port", "8099"], { cwd: ai });
run("ai", python, ["-m", "uvicorn", "app.main:app", "--port", "8000"], {
  cwd: ai,
  env: { ...secrets, DATABASE_URL: databaseUrl, LLM_BASE_URL: "http://127.0.0.1:8099/v1", LLM_MODEL: "stub" },
});
// GMT because the bundled local PostgreSQL has no time zone database, and GMT is built in.
run("api", java, ["-Duser.timezone=GMT", "-jar", "services/api/target/portfolio-api.jar"], {
  env: {
    ...secrets,
    PORT: "8080",
    AI_SERVICE_URL: "http://127.0.0.1:8000",
    JDBC_DATABASE_URL: `jdbc:postgresql://${database.host}${database.pathname}`,
    DATABASE_USER: database.username,
    DATABASE_PASSWORD: database.password,
    ADMIN_TOKEN: "e2e-admin-token",
  },
});
await until(
  async () => (await (await fetch("http://127.0.0.1:8080/api/v1/chat/status")).json()).available,
  "the assistant services",
);

run("web", process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", "3100"], {
  env: { ...secrets, BACKEND_URL: "http://127.0.0.1:8080" },
});
