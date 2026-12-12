import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { copyFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "sync-v3-html-build-entry",
      apply: "build",
      closeBundle() {
        copyFileSync(path.join(root, "dist", "v3", "v3.html"), path.join(root, "dist", "v3.html"));
      }
    }
  ],
  base: "/test/",
  server: {
    proxy: {
      "/api": "http://localhost:3000",
      "/questions.by-topic": "http://localhost:3000",
      "/images": "http://localhost:3000"
    }
  },
  build: {
    outDir: "dist",
    rollupOptions: {
      input: "index.html"
    }
  }
});
