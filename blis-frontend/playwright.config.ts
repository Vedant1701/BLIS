import { defineConfig } from "@playwright/test";
import { randomUUID } from "node:crypto";
process.env.E2E_SECRET ||= randomUUID();
process.env.E2E_RUN ||= randomUUID();
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
export default defineConfig({
  testDir: "./tests",
  workers: 1,
  timeout: 45000,
  use: {
    baseURL: "http://127.0.0.1:3000",
    launchOptions: executablePath
      ? { executablePath, args: ["--disable-gpu"] }
      : {},
  },
  webServer: [
    {
      command: "python test_server.py",
      cwd: "../blis-backend",
      url: "http://127.0.0.1:8000/api/health",
      timeout: 45000,
    },
    {
      command: "npm run start -- --hostname 127.0.0.1",
      url: "http://127.0.0.1:3000",
      timeout: 60000,
    },
  ],
});
