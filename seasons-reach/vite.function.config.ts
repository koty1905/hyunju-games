// Netlify 함수 번들: netlify/dialogue.ts와 의존성(SDK, zod, 엔진)을 파일 하나로 묶는다.
// 사용법: npx vite build --config vite.function.config.ts  → ../_functions/seasons-dialogue.mjs
//        FUNCTION=tts npx vite build --config vite.function.config.ts  → ../_functions/seasons-tts.mjs (음성)
import { defineConfig } from "vite";

const fn = process.env.FUNCTION === "tts" ? "tts" : "dialogue";

export default defineConfig({
  publicDir: false,
  ssr: { noExternal: true, target: "node" },
  build: {
    ssr: `netlify/${fn}.ts`,
    outDir: process.env.FUNCTIONS_OUT ?? "../_functions",
    emptyOutDir: false,
    target: "node20",
    minify: false,
    rollupOptions: { output: { format: "es", entryFileNames: `seasons-${fn}.mjs`, codeSplitting: false } },
  },
});
