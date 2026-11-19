import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Same-origin /api: the browser calls /api/..., Vite forwards it to the backend without the /api prefix.
const target = process.env.API_PROXY_TARGET || "http://127.0.0.1:8000";
const apiProxy = {
  "/api": { target, changeOrigin: true, rewrite: (path) => path.replace(/^\/api/, "") },
};

export default defineConfig({
  plugins: [react()],
  server: { proxy: apiProxy },
  preview: { proxy: apiProxy },
});
