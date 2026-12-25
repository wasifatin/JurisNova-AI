import { defineConfig } from "@playwright/test";
import { randomBytes } from "node:crypto";
import demo from "./playwright.config";

if (!Array.isArray(demo.webServer)) throw new Error("Expected API and web servers");
const [api, web] = demo.webServer;
const env = {
  ...api.env,
  ENVIRONMENT: "production",
  SECRET_KEY: randomBytes(48).toString("hex"),
  EXTERNAL_INDEX_WORKER: "true",
  OCR_REQUIRED: "true",
  CORS_ORIGINS: "[]",
  DEBUG: "false",
  DEMO_MODE: "false",
  ALLOW_DEMO_AUTH_FALLBACK: "false",
  LLM_PROVIDER: "local",
};

export default defineConfig({
  ...demo,
  testDir: "release-tests",
  webServer: [
    { ...api, env },
    {
      command: '"' + (process.env.TEST_PYTHON || "python") + '" -m app.index_worker',
      cwd: "../backend",
      env,
      url: "http://127.0.0.1:8000/ready",
      timeout: 120000,
    },
    web,
  ],
});
