import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://127.0.0.1:3296";
const reducedMotion = "reduce" as const;
export default defineConfig({
  testDir: "./tests/smoke",
  testMatch: "public-release.spec.ts",
  fullyParallel: true,
  workers: 2,
  timeout: 60_000,
  reporter: "list",
  outputDir: process.env.VN_RELEASE_TEST_OUTPUT ?? "test-results",
  use: { baseURL, reducedMotion },
  projects: [
    { name: "desktop-chromium", use: { browserName: "chromium", viewport:{width:1440,height:900} } },
    { name: "small-phone-chromium", use: { browserName: "chromium", viewport:{width:320,height:568}, isMobile:true, hasTouch:true } },
    { name: "android-chromium", use: { ...devices["Pixel 7"] } },
    { name: "android-landscape-chromium", use: { ...devices["Pixel 7 landscape"] } },
    { name: "desktop-firefox", use: { browserName: "firefox", viewport:{width:1280,height:800} } },
    { name: "iphone-webkit", use: { ...devices["iPhone 15"] } },
    { name: "ipad-webkit", use: { ...devices["iPad (gen 7)"] } },
    { name: "ipad-landscape-webkit", use: { ...devices["iPad (gen 7) landscape"] } },
  ].map(project => process.env.VN_CHROMIUM_BINARY && project.name.endsWith("chromium")
    ? {...project,use:{...project.use,launchOptions:{executablePath:process.env.VN_CHROMIUM_BINARY}}}
    : project) as NonNullable<Parameters<typeof defineConfig>[0]["projects"]>,
  webServer: {
    command: "node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3296",
    env: {VN_RENDER_HOMEPAGE_ONLY:"true"},
    url: baseURL,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
