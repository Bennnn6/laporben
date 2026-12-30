import { defineConfig, devices } from "@playwright/test";

const python = process.env.PYTHON ?? (process.platform === "win32" ? ".venv\\Scripts\\python" : ".venv/bin/python");

export default defineConfig({
  testDir: "e2e",
  use: {
    baseURL: "http://localhost:3000",
    // Isi CHROMIUM_PATH untuk memakai browser yang sudah terpasang.
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "hp", use: { ...devices["Pixel 7"] } },
  ],
  webServer: [
    {
      command: `${python} -m uvicorn app.main:app --port 8000`,
      cwd: "../backend",
      url: "http://localhost:8000/api/health",
      reuseExistingServer: true,
    },
    {
      command: "npm run build && npm run start",
      url: "http://localhost:3000",
      reuseExistingServer: true,
      timeout: 180_000,
    },
  ],
});
