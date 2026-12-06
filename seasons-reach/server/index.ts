import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { createApp } from "./app";
import { createProvider } from "./providers";

const here = dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.API_PORT ?? process.env.PORT ?? 8787);
const dist = join(here, "..", "dist");
const provider = createProvider();
const staticDir = process.env.NODE_ENV === "production" && existsSync(dist) ? dist : undefined;

createApp(provider, { staticDir }).listen(port, () => {
  console.log(`[server] http://localhost:${port}  AI 공급자: ${provider.name}${provider.model ? ` (${provider.model})` : ""}${staticDir ? "  정적 파일: dist/" : ""}`);
});
