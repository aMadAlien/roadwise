import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import type { IncomingMessage, ServerResponse } from "node:http";

function rewriteInstructorRequest(request: IncomingMessage, response: ServerResponse, next: () => void) {
  const requestUrl = request.url || "/";
  const url = new URL(requestUrl, "http://localhost");
  const base = url.pathname.startsWith("/test/") ? "/test" : "";
  const pathname = url.pathname.slice(base.length);
  if ((request.method === "GET" || request.method === "HEAD") && pathname === "/instructors.html") {
    response.writeHead(301, { Location: `${base}/instructors${url.search}` });
    response.end();
    return;
  }
  if (/^\/instructors(?:\/.*)?$/.test(pathname) || /^\/instructor\/[^/]+\/?$/.test(pathname)) {
    request.url = `${base}/instructors.html${url.search}`;
  }
  next();
}

function instructorRouteFallback() {
  return {
    name: "instructor-route-fallback",
    configureServer(server: { middlewares: { use: (handler: typeof rewriteInstructorRequest) => void } }) {
      server.middlewares.use(rewriteInstructorRequest);
    },
    configurePreviewServer(server: { middlewares: { use: (handler: typeof rewriteInstructorRequest) => void } }) {
      server.middlewares.use(rewriteInstructorRequest);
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
