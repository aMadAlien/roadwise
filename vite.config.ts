import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

function rewriteInstructorRequest(request: { url?: string }) {
  const requestUrl = request.url || "/";
  const url = new URL(requestUrl, "http://localhost");
  if (/^\/instructors(?:\/.*)?$/.test(url.pathname) || /^\/instructor\/[^/]+\/?$/.test(url.pathname)) {
    request.url = `/instructors.html${url.search}`;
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
    instructorRouteFallback()
  ],
  base: "/",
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
      input: {
        main: "index.html",
        instructors: "instructors.html"
      }
    }
  }
});
