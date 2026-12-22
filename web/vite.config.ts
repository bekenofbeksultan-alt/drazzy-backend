import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
const api = process.env.API || "http://localhost:3000";
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    strictPort: true,
    fs: { allow: [".."] },
    proxy: { "/api": api, "/socket.io": { target: api, ws: true } },
  },
});
