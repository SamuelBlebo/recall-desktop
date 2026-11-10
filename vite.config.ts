import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import pkg from "./package.json" with { type: "json" };

/** Emits sw.js with this build's files listed, so the web app works offline after one visit. */
function serviceWorker(): Plugin {
  return {
    name: "service-worker",
    apply: "build",
    generateBundle(_opts, bundle) {
      // modern browsers only need the woff2 fonts; the .woff/.ttf copies are fallbacks
      const built = Object.keys(bundle).filter((f) => !/\.(woff|ttf|map)$/.test(f));
      const files = [...built, "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png"].map((f) => `/${f}`);
      const version = createHash("sha256").update(files.join("\n")).digest("hex").slice(0, 12);
      const source = readFileSync("src/sw.js", "utf8")
        .replace('"__VERSION__"', JSON.stringify(version))
        .replace("__PRECACHE__", JSON.stringify(files));
      this.emitFile({ type: "asset", fileName: "sw.js", source });
    },
  };
}

// Tauri expects a fixed port and no screen clearing.
export default defineConfig({
  plugins: [react(), serviceWorker()],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  clearScreen: false,
  server: { port: 1420, strictPort: true, watch: { ignored: ["**/src-tauri/**"] } },
  build: { target: "es2021", sourcemap: false },
});
