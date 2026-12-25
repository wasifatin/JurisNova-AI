import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";

const python = process.env.TEST_PYTHON || "python";
const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const root = (process.env.TEST_WORKSPACE ??= mkdtempSync(join(tmpdir(), "jurisnova-browser-"))
  .split(String.fromCharCode(92))
  .join("/"));
export default defineConfig({
  testDir: "tests",
  workers: 1,
  timeout: 45000,
  use: { baseURL: "http://127.0.0.1:3198", launchOptions: existsSync(edge) ? { executablePath: edge } : {} },
  webServer: [
    {
      command: '"' + python + '" -m uvicorn main:app --host 127.0.0.1 --port 8000',
      cwd: "../backend",
      url: "http://127.0.0.1:8000/health",
      timeout: 120000,
      env: {
        PYTHONUTF8: "1",
        ENVIRONMENT: "test",
        EXTERNAL_INDEX_WORKER: "false",
        GEMINI_API_KEY: "",
        OPENAI_API_KEY: "",
        DEMO_MODE: "True",
        ALLOW_DEMO_AUTH_FALLBACK: "True",
        DATABASE_URL: "sqlite:///" + root + "/test.db",
        UPLOAD_DIR: root + "/uploads",
      },
    },
    { command: "npm run start -- -H 127.0.0.1 -p 3198", url: "http://127.0.0.1:3198", timeout: 60000 },
  ],
});
