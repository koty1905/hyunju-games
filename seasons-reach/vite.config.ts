import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const apiPort = Number(process.env.API_PORT ?? 8787);

export default defineConfig({
  // Netlify 게임 사이트에서는 /seasons-reach/ 아래에 놓인다 (저장소 맨 위의 build.sh)
  base: process.env.VITE_BASE ?? "/",
  plugins: [react(), tailwindcss()],
  server: {
    host: true,
    port: 5173,
    proxy: { "/api": `http://localhost:${apiPort}` },
  },
});
