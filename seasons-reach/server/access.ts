// 게임 암호. GAME_CODE 환경 변수가 있으면 AI 대화 요청에 같은 값의 x-game-code 헤더가 있어야 한다.
// 암호가 없거나 틀려도 게임은 오프라인 응답기로 계속 플레이할 수 있다.
import { timingSafeEqual } from "node:crypto";

export const CODE_HEADER = "x-game-code";

export function requiredCode(env = process.env): string | null {
  const code = env.GAME_CODE?.trim();
  return code ? code : null;
}

export function codeMatches(given: string | null | undefined, required: string | null): boolean {
  if (!required) return true;
  if (!given) return false;
  const a = Buffer.from(given.trim());
  const b = Buffer.from(required);
  return a.length === b.length && timingSafeEqual(a, b);
}
