// 게임 진행에서 생긴 사건을 연출 계층(소리, 흔들림, 파티클)에 알리는 작은 이벤트 버스.
// game-feel 스킬: 연출은 상태를 매 프레임 살피지 않고, 사건이 일어날 때 한 번 반응한다.
export type FeedbackTier = "small" | "medium" | "large";

export type GameEvent =
  | { type: "feedback"; tier: FeedbackTier; reason: string }
  | { type: "hearts"; count: number }
  | { type: "sfx"; name: string }
  | { type: "music"; mood: string | null }
  | { type: "ambience"; weather: string; exterior: boolean }
  | { type: "typing"; active: boolean }
  | { type: "ui"; sound: "tick" | "confirm" | "back" | "save" | "error" };

type Listener = (e: GameEvent) => void;
const listeners = new Set<Listener>();

export function on(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function emit(e: GameEvent) {
  for (const fn of listeners) fn(e);
}
