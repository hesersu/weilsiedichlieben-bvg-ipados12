import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import legacy from "@vitejs/plugin-legacy";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Development server only (not part of the build): serves the example header
// notice from docs/notice/, so there is one file to edit while testing.
// Images come from public/ like all other images.
// In production the file lives on the web server, see README "Header notice".
const NOTICE_FILE = fileURLToPath(
  new URL("./docs/notice/notice.json", import.meta.url)
);

const devNotice = () => ({
  name: "dev-notice",
  apply: "serve",
  configureServer(server) {
    server.middlewares.use("/notice.json", async (req, res) => {
      res.setHeader("Cache-Control", "no-store");
      try {
        const body = await readFile(NOTICE_FILE);
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.end(body);
      } catch {
        // A missing file answers 404 instead of the app's index.html.
        res.statusCode = 404;
        res.end();
      }
    });
  },
});

export default defineConfig({
  plugins: [
    react(),
    devNotice(),
    // iPadOS 12 (Safari 12) passes Vite's "modern browser" check, so the one
    // modern bundle is compiled down to Safari 12 and gets the polyfills it
    // needs. No separate legacy bundle: every target supports ES modules.
    legacy({
      modernTargets: ["safari >= 12", "ios_saf >= 12", "chrome >= 87", "edge >= 88", "firefox >= 78"],
      modernPolyfills: true,
      renderLegacyChunks: false,
    }),
  ],
  server: {
    port: 3000,
  },
  build: {
    // The deploy workflows upload ./build/.
    outDir: "build",
    // The browser targets (down to Safari 12, for old iPads on iPadOS 12)
    // are set in `modernTargets` of the legacy plugin above.
    // antd makes the single bundle larger than Vite's warning limit.
    chunkSizeWarningLimit: 1000,
  },
  test: {
    environment: "jsdom",
    globals: true,
    // Mocks are reset before each test, so set implementations in beforeEach.
    mockReset: true,
    setupFiles: ["src/setupTests.js"],
  },
});
