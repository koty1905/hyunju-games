// 저장 데이터 읽기: 버전 확인 → 더 새 버전이면 거부 → 오래된 버전은 한 단계씩 이전 → 스키마 검증 → 시나리오 위치 확인.
// save-systems 스킬의 "Load defensively" 순서를 따른다. 이전 함수는 지우지 않는다(지우면 그 버전의 저장이 모두 열리지 않는다).
import { getScenario } from "../data/scenario";
import { EPISODES } from "../data/world";
import { GameState, SAVE_VERSION } from "./state";

export class CorruptSaveError extends Error {}
export class NewerSaveError extends Error {
  constructor(public saveVersion: number) {
    super(`이 저장은 더 새 버전(${saveVersion})의 게임에서 만들어졌습니다. 게임을 새로 고친 뒤 다시 불러오세요.`);
  }
}

type Raw = Record<string, unknown>;

// v1 → v2: 저장 칸에 에피소드를 표시하기 위해 episodeId를 추가했다.
function migrate1to2(d: Raw): Raw {
  const ep = EPISODES.find((e) => e.scenarioId === d.scenarioId);
  return { ...d, episodeId: ep?.id ?? "spring-1" };
}

export const MIGRATIONS: Record<number, (d: Raw) => Raw> = { 1: migrate1to2 };

export function migrateSave(raw: unknown): GameState {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new CorruptSaveError("저장 데이터가 비어 있거나 형식이 다릅니다");
  let data = structuredClone(raw) as Raw;
  let v = typeof data.version === "number" && Number.isInteger(data.version) ? data.version : 1;
  if (v > SAVE_VERSION) throw new NewerSaveError(v);
  while (v < SAVE_VERSION) {
    const step = MIGRATIONS[v];
    if (!step) throw new CorruptSaveError(`버전 ${v}에서 이전하는 방법이 없습니다`);
    data = step(data);
    v += 1;
    data.version = v;
  }
  const parsed = GameState.safeParse(data);
  if (!parsed.success) throw new CorruptSaveError("저장 데이터 형식이 올바르지 않습니다");
  let sc;
  try {
    sc = getScenario(parsed.data.scenarioId);
  } catch {
    throw new CorruptSaveError("저장된 이야기를 찾을 수 없습니다");
  }
  if (!sc.nodes[parsed.data.nodeId]) throw new CorruptSaveError("저장된 장면을 찾을 수 없습니다");
  return parsed.data;
}
