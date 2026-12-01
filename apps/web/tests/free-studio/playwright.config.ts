import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:3063",
    headless: true,
    launchOptions: { executablePath: process.env.VN_TEST_CHROMIUM },
    reducedMotion: "reduce",
  },
  webServer: {
    command: "node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3063",
    cwd: process.cwd(),
    url: "http://127.0.0.1:3063/app",
    reuseExistingServer: false,
  },
});
