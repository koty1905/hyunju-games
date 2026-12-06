// Netlify 함수 번들: netlify/dialogue.ts와 의존성(SDK, zod, 엔진)을 파일 하나로 묶는다.
// 사용법: npx vite build --config vite.function.config.ts  → ../_functions/seasons-dialogue.mjs
import { defineConfig } from "vite";

export default defineConfig({
  publicDir: false,
  ssr: { noExternal: true, target: "node" },
  build: {
    ssr: "netlify/dialogue.ts",
    outDir: process.env.FUNCTIONS_OUT ?? "../_functions",
    emptyOutDir: false,
    target: "node20",
    minify: false,
    rollupOptions: { output: { format: "es", entryFileNames: "seasons-dialogue.mjs", codeSplitting: false } },
  },
});
