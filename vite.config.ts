import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { copyFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));

function rewriteInstructorRequest(request: { url?: string }) {
  const requestUrl = request.url || "/";
  const url = new URL(requestUrl, "http://localhost");
  const pathname = url.pathname.replace(/^\/(?:test|v3)(?=\/)/, "") || "/";
  if (/^\/instructors(?:\/.*)?$/.test(pathname) || /^\/instructor\/[^/]+\/?$/.test(pathname)) {
    request.url = `/v3/instructors.html${url.search}`;
  }
}

function instructorRouteFallback() {
  return {
    name: "instructor-route-fallback",
    configureServer(server: { middlewares: { use: (handler: (request: { url?: string }, response: unknown, next: () => void) => void) => void } }) {
      server.middlewares.use((request, _response, next) => {
        rewriteInstructorRequest(request);
        next();
      });
    },
    configurePreviewServer(server: { middlewares: { use: (handler: (request: { url?: string }, response: unknown, next: () => void) => void) => void } }) {
      server.middlewares.use((request, _response, next) => {
        rewriteInstructorRequest(request);
        next();
      });
    }
  };
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    instructorRouteFallback(),
    {
      name: "sync-v3-html-build-entry",
      apply: "build",
      closeBundle() {
        copyFileSync(path.join(root, "dist", "v3", "v3.html"), path.join(root, "dist", "v3.html"));
      }
    }
  ],
  base: "/v3/",
  server: {
    proxy: {
      "/api": "http://localhost:3000",
      "/questions.by-topic": "http://localhost:3000",
      "/images": "http://localhost:3000"
    }
  },
  build: {
    outDir: "dist/v3",
    rollupOptions: {
      input: {
        main: "v3.html",
        instructors: "instructors.html"
      }
    }
  }
});
