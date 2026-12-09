// Netlify 함수: /seasons-reach/api/tts 요청을 받아 Gemini TTS로 대사 음성(WAV)을 만든다 (netlify.toml의 리디렉션 참고).
// 환경 변수: GEMINI_API_KEY(필수), GAME_CODE(게임 암호), GEMINI_TTS_MODEL(선택)
import { handleTts } from "../server/app";
import { CODE_HEADER, codeMatches, requiredCode } from "../server/access";
import { ttsConfig } from "../server/tts";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

export default async (req: Request): Promise<Response> => {
  if (req.method !== "POST") return json(405, { ok: false, error: "POST만 받습니다" });
  if (!codeMatches(req.headers.get(CODE_HEADER), requiredCode())) return json(401, { ok: false, error: "게임 암호가 맞지 않습니다", code: "bad_code" });
  const text = await req.text();
  if (text.length > 2048) return json(413, { ok: false, error: "요청이 너무 깁니다" });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return json(400, { ok: false, error: "잘못된 요청 본문" });
  }
  const out = await handleTts(body, ttsConfig(), { timeoutMs: 24_000 });
  if (!out.wav) return json(out.status, { ok: false, error: out.error });
  return new Response(new Uint8Array(out.wav), { status: 200, headers: { "content-type": "audio/wav", "cache-control": "private, max-age=86400" } });
};
