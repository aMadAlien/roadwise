import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  base: "/react/",
  server: {
    proxy: {
      "/api": "http://localhost:3000",
      "/questions.by-topic": "http://localhost:3000",
      "/images": "http://localhost:3000"
    }
  },
  build: {
    rollupOptions: {
      input: "react.html"
    }
  }
});
