import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The dev server forwards API calls to the Python backend, so the browser never hits CORS problems.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/analyze": "http://127.0.0.1:8000",
      "/health": "http://127.0.0.1:8000",
      "/api": "http://127.0.0.1:8000",
      "/transcribe": "http://127.0.0.1:8000",
    },
  },
});
