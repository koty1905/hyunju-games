// Netlify 함수: hyunju-games 사이트의 /seasons-reach/api/* 요청을 처리한다 (netlify.toml의 리디렉션 참고).
// GET은 상태 확인, POST는 대화 생성. 로컬 서버(server/app.ts)와 같은 검증 흐름을 쓴다.
// 환경 변수: ANTHROPIC_API_KEY(AI 대화), GAME_CODE(게임 암호), CLAUDE_MODEL(선택)
import { BAD_CODE, handleDialogue, healthPayload, MAX_BODY } from "../server/app";
import { CODE_HEADER, codeMatches, requiredCode } from "../server/access";
import { createProvider } from "../server/providers";

// 함수 실행 시간 제한 안에 끝나도록 재시도 없이 한 번만, 짧게 기다린다. 실패하면 게임이 오프라인 응답기로 이어 간다.
const provider = createProvider(process.env, { maxRetries: 0, timeoutMs: 22_000 });

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

export default async (req: Request): Promise<Response> => {
  const code = requiredCode();
  if (req.method === "GET") return json(200, healthPayload(provider, code));
  if (req.method !== "POST") return json(405, { ok: false, error: "GET 또는 POST만 받습니다" });
  if (!codeMatches(req.headers.get(CODE_HEADER), code)) return json(401, { ...BAD_CODE, provider: provider.name });
  const text = await req.text();
  if (text.length > MAX_BODY) return json(413, { ok: false, provider: provider.name, error: "요청이 너무 깁니다", retryable: false });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return json(400, { ok: false, provider: provider.name, error: "잘못된 요청 본문", retryable: false });
  }
  const { status, payload } = await handleDialogue(body, provider, console, { attempts: 1, timeoutMs: 24_000 });
  return json(status, payload);
};
