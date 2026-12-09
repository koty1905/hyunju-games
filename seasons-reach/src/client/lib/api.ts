import { DialogueResponse, type DialogueRequest, type ValidatedAIResponse } from "../../shared/schema";

// 로컬 개발은 /api, Netlify 게임 사이트는 /seasons-reach/api (빌드할 때 VITE_API_BASE로 지정)
const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? "/api";
const CODE_KEY = "seasons-reach.game-code";

export class AIUnavailableError extends Error {
  constructor(
    message: string,
    public retryable: boolean,
    public badCode = false,
  ) {
    super(message);
  }
}

// 게임 암호는 이 브라우저에만 기억한다. 저장소를 쓸 수 없는 환경에서도 게임은 동작해야 한다.
export function getGameCode(): string {
  try {
    return localStorage.getItem(CODE_KEY) ?? "";
  } catch {
    return "";
  }
}

export function setGameCode(code: string) {
  try {
    if (code) localStorage.setItem(CODE_KEY, code);
    else localStorage.removeItem(CODE_KEY);
  } catch {
    // 저장하지 못해도 이번 세션 동안의 요청에는 영향이 없다
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// 서버의 대화 API 호출. 일시적 실패는 짧게 기다렸다가 한 번 더 시도한다.
export async function requestDialogue(req: DialogueRequest, attempts = 2): Promise<{ provider: string; response: ValidatedAIResponse }> {
  let last: AIUnavailableError = new AIUnavailableError("AI 서버에 연결하지 못했습니다", true);
  for (let i = 0; i < attempts; i++) {
    if (i > 0) await sleep(700 * i);
    try {
      const res = await fetch(`${API_BASE}/dialogue`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-game-code": getGameCode() },
        body: JSON.stringify(req),
        signal: AbortSignal.timeout(45_000),
      });
      const json = DialogueResponse.safeParse(await res.json().catch(() => null));
      if (json.success && json.data.ok && json.data.response) return { provider: json.data.provider, response: json.data.response };
      if (json.success && json.data.code === "bad_code") throw new AIUnavailableError(json.data.error ?? "게임 암호가 맞지 않습니다", false, true);
      const msg = json.success ? (json.data.error ?? "응답 오류") : `서버 응답 오류 (${res.status})`;
      last = new AIUnavailableError(msg, json.success ? json.data.retryable !== false : true);
      if (!last.retryable) break;
    } catch (err) {
      if (err instanceof AIUnavailableError) throw err;
      last = new AIUnavailableError("AI 서버에 연결하지 못했습니다", true);
    }
  }
  throw last;
}

export async function checkHealth(): Promise<{ ok: boolean; provider?: string; model?: string | null; needsCode?: boolean; tts?: boolean }> {
  try {
    const res = await fetch(`${API_BASE}/health`, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) return { ok: false };
    return await res.json();
  } catch {
    return { ok: false };
  }
}

// 대사 음성(WAV). 실패하면 null을 돌려주고, 게임은 목소리 없이 진행한다.
export async function requestSpeech(req: { characterId: string; text: string; expression?: string }, signal?: AbortSignal): Promise<ArrayBuffer | null> {
  try {
    const res = await fetch(`${API_BASE}/tts`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-game-code": getGameCode() },
      body: JSON.stringify(req),
      signal: signal ?? AbortSignal.timeout(30_000),
    });
    if (!res.ok || !(res.headers.get("content-type") ?? "").includes("audio")) return null;
    return await res.arrayBuffer();
  } catch {
    return null;
  }
}
