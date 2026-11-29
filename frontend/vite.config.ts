import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// In development, API calls go to the Vite server (same origin as the page)
// and are forwarded to Spring Boot, so the backend needs no CORS setup.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": { target: "http://localhost:8080", changeOrigin: true },
    },
  },
});
