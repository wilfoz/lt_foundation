import { defineConfig, devices } from "@playwright/test";
import { WEB_BASE } from "./e2e/support/constants";

// Infra de E2E do @lt/web. Roda contra a stack real (Web :4200, API :3000, Postgres+MinIO
// via Docker). O globalSetup autentica e prepara dados determinísticos; ver e2e/README.md.
// Este alvo NÃO faz parte do `gate` (exige stack live) — é executado deliberadamente.
export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.e2e.ts",
  globalSetup: "./e2e/global-setup.ts",
  // Os cenários mutam fixtures compartilhadas (aprovar/rejeitar) — execução serial.
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: [
    ["list"],
    ["html", { outputFolder: "playwright-report", open: "never" }],
  ],
  outputDir: "test-results",
  use: {
    baseURL: WEB_BASE,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // Sobe/reaproveita a Web (ng serve, com proxy /api → :3000). Docker + API são
  // pré-requisitos externos verificados no globalSetup.
  webServer: {
    command: "npm run start",
    url: WEB_BASE,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
