// Node HTTP API 서버. 브라우저는 이 서버만 부르고, API 키는 서버 환경 변수에만 있다.
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { DialogueRequest, type DialogueResponse } from "../src/shared/schema";
import { validateAIResponse, ValidationError } from "../src/engine/validator";
import type { AIProvider } from "./providers";
import { ProviderError } from "./providers";
import { CODE_HEADER, codeMatches, requiredCode } from "./access";
import { synthesize, TtsError, ttsConfig, type TtsConfig } from "./tts";

export const MAX_BODY = 16 * 1024;
const MAX_ATTEMPTS = 2;
const RATE_LIMIT = 40; // 1분에 IP당 요청 수
const TTS_RATE_LIMIT = 60; // 음성은 대사마다 부르므로 조금 넉넉하게

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".json": "application/json",
  ".woff2": "font/woff2",
};

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
}

async function readBody(req: IncomingMessage): Promise<string> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw new Error("too_large");
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks).toString("utf8");
}

// 공급자 호출 → 검증. 형식이 틀리거나 일시적 오류면 한 번 더 시도한다.
export async function handleDialogue(
  body: unknown,
  provider: AIProvider,
  log = console,
  opts: { attempts?: number; timeoutMs?: number } = {},
): Promise<{ status: number; payload: DialogueResponse }> {
  const attempts = opts.attempts ?? MAX_ATTEMPTS;
  const parsed = DialogueRequest.safeParse(body);
  if (!parsed.success) return { status: 400, payload: { ok: false, provider: provider.name, error: "요청 형식이 올바르지 않습니다", retryable: false } };
  const req = parsed.data;
  let lastError = "알 수 없는 오류";
  let retryable = true;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const raw = await provider.generate(req, { signal: AbortSignal.timeout(opts.timeoutMs ?? 35_000) });
      const response = validateAIResponse(raw, {
        playerText: req.playerText,
        detectedIntents: req.detectedIntents,
        allowedEvents: req.scene.allowedEvents,
        stage: req.relationship.stage,
      });
      if (response.corrections.length) log.info?.(`[validator] ${response.corrections.join(" / ")}`);
      return { status: 200, payload: { ok: true, provider: provider.name, response } };
    } catch (err) {
      if (err instanceof ValidationError) {
        lastError = err.message;
        retryable = true;
      } else if (err instanceof ProviderError) {
        lastError = err.message;
        retryable = err.retryable;
        if (!err.retryable) break;
      } else {
        lastError = err instanceof Error ? err.message : String(err);
        retryable = true;
      }
      log.warn?.(`[dialogue] ${provider.name} 시도 ${attempt} 실패: ${lastError}`);
    }
  }
  return { status: 502, payload: { ok: false, provider: provider.name, error: lastError, retryable } };
}

// 암호가 틀리면 401. 클라이언트는 이 응답을 보고 암호 입력을 요청한다.
export const BAD_CODE: DialogueResponse = { ok: false, provider: "", error: "게임 암호가 맞지 않습니다", retryable: false, code: "bad_code" };

export function healthPayload(provider: AIProvider, code: string | null, tts = !!ttsConfig()) {
  return { ok: true, provider: provider.name, model: provider.model ?? null, needsCode: !!code, tts };
}

// 음성 생성 결과. 성공하면 WAV, 실패하면 JSON 오류. 게임은 음성 없이 계속 진행한다.
export async function handleTts(
  body: unknown,
  cfg: TtsConfig | null,
  opts: { timeoutMs?: number; fetchImpl?: typeof fetch } = {},
): Promise<{ status: number; wav?: Buffer; error?: string }> {
  if (!cfg) return { status: 503, error: "음성 기능이 설정되지 않았습니다" };
  try {
    const wav = await synthesize(body, cfg, { signal: AbortSignal.timeout(opts.timeoutMs ?? 25_000), fetchImpl: opts.fetchImpl });
    return { status: 200, wav };
  } catch (err) {
    if (err instanceof TtsError) return { status: err.status, error: err.message };
    return { status: 500, error: "음성 생성 중 오류" };
  }
}

export function createApp(
  provider: AIProvider,
  opts: { staticDir?: string; code?: string | null; tts?: TtsConfig | null; ttsFetch?: typeof fetch } = {},
): Server {
  const hits = new Map<string, { count: number; reset: number }>();
  const ttsHits = new Map<string, { count: number; reset: number }>();
  const code = opts.code === undefined ? requiredCode() : opts.code;
  const tts = opts.tts === undefined ? ttsConfig() : opts.tts;
  return createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    try {
      if (url.pathname === "/api/health") {
        return send(res, 200, healthPayload(provider, code, !!tts));
      }
      if (url.pathname === "/api/dialogue") {
        if (req.method !== "POST") return send(res, 405, { ok: false, error: "POST only" });
        const given = req.headers[CODE_HEADER];
        if (!codeMatches(Array.isArray(given) ? given[0] : given, code)) return send(res, 401, { ...BAD_CODE, provider: provider.name });
        const ip = req.socket.remoteAddress ?? "?";
        const now = Date.now();
        const h = hits.get(ip);
        if (!h || h.reset < now) hits.set(ip, { count: 1, reset: now + 60_000 });
        else if (++h.count > RATE_LIMIT) return send(res, 429, { ok: false, provider: provider.name, error: "요청이 너무 많습니다", retryable: true });
        let body: unknown;
        try {
          body = JSON.parse(await readBody(req));
        } catch {
          return send(res, 400, { ok: false, provider: provider.name, error: "잘못된 요청 본문", retryable: false });
        }
        const { status, payload } = await handleDialogue(body, provider);
        return send(res, status, payload);
      }
      if (url.pathname === "/api/tts") {
        if (req.method !== "POST") return send(res, 405, { ok: false, error: "POST only" });
        const given = req.headers[CODE_HEADER];
        if (!codeMatches(Array.isArray(given) ? given[0] : given, code)) return send(res, 401, { ...BAD_CODE, provider: "tts" });
        const ip = req.socket.remoteAddress ?? "?";
        const now = Date.now();
        const h = ttsHits.get(ip);
        if (!h || h.reset < now) ttsHits.set(ip, { count: 1, reset: now + 60_000 });
        else if (++h.count > TTS_RATE_LIMIT) return send(res, 429, { ok: false, error: "음성 요청이 너무 많습니다" });
        let body: unknown;
        try {
          body = JSON.parse(await readBody(req));
        } catch {
          return send(res, 400, { ok: false, error: "잘못된 요청 본문" });
        }
        const out = await handleTts(body, tts, { fetchImpl: opts.ttsFetch });
        if (!out.wav) return send(res, out.status, { ok: false, error: out.error });
        res.writeHead(200, { "content-type": "audio/wav", "cache-control": "private, max-age=86400" });
        return res.end(out.wav);
      }
      if (url.pathname.startsWith("/api/")) return send(res, 404, { ok: false, error: "not found" });

      if (opts.staticDir) {
        const rel = normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, "");
        if (rel.includes("..")) return send(res, 400, { ok: false });
        let file = join(opts.staticDir, rel || "index.html");
        const st = await stat(file).catch(() => null);
        if (!st || st.isDirectory()) file = join(opts.staticDir, "index.html");
        const data = await readFile(file);
        res.writeHead(200, { "content-type": MIME[extname(file)] ?? "application/octet-stream" });
        return res.end(data);
      }
      send(res, 404, { ok: false, error: "not found" });
    } catch (err) {
      console.error(err);
      if (!res.headersSent) send(res, 500, { ok: false, error: "서버 오류" });
    }
  });
}
