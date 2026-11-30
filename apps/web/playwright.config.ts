import { defineConfig } from "@playwright/test";
const port = Number(process.env.VN_SMOKE_PORT || 3100);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error("Invalid local test port");
const baseURL = "http://127.0.0.1:" + port;
export default defineConfig({
  testDir: "./tests/smoke",
  fullyParallel: false,
  workers: 1,
  timeout: 60000,
  use: { baseURL, headless: true, channel: "msedge" },
  webServer: {
    command:
      "node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port " + port,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 60000,
  },
  reporter: "list",
});
