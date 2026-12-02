// 자유 입력 한 번의 흐름을 단계별로 나눈 함수들. UI 저장소와 테스트가 같은 흐름을 쓴다.
//   start…: 플레이어 발화 평가 + AI 요청 준비 (동기)
//   finish…: 검증된 응답 반영 + 다음 단계 결정 (동기)
// 그 사이의 AI 호출(서버 또는 로컬 대체)은 호출하는 쪽이 맡는다.
import type { DialogueRequest, ValidatedAIResponse } from "../shared/schema";
import { offlineReply } from "./offlinePersona";
import { enterNode, getNode, type ChoiceNode, type ChoiceOption, type FreeNode, type Scenario } from "./scenario";
import type { GameState } from "./state";
import {
  applyCharacterResponse,
  buildDialogueRequest,
  bumpFreeTalk,
  endFreeTalk,
  evaluatePlayerTurn,
  routeFreeTextChoice,
  type TurnAnalysis,
} from "./turn";
import { validateAIResponse } from "./validator";

export interface FreeTurnStart {
  state: GameState;
  request: DialogueRequest;
  analysis: TurnAnalysis;
}

export function startFreeTurn(state: GameState, sc: Scenario, text: string): FreeTurnStart {
  const node = getNode(sc, state.nodeId);
  if (node.type !== "free") throw new Error("자유 대화 구간이 아닙니다");
  if (state.pending) throw new Error("이전 반응을 먼저 넘겨야 합니다");
  const { state: s1, analysis } = evaluatePlayerTurn(state, node.character, text, { source: "free" });
  const request = buildDialogueRequest(s1, node.character, text, analysis, { situation: node.situation, allowedEvents: node.allowedEvents });
  return { state: s1, request, analysis };
}

export function finishFreeTurn(started: FreeTurnStart, sc: Scenario, resp: ValidatedAIResponse, provider: string): GameState {
  const node = getNode(sc, started.state.nodeId) as FreeNode;
  let s = applyCharacterResponse(started.state, node.character, resp, started.analysis, provider);
  s = bumpFreeTalk(s);
  if (started.analysis.appraisal.abort) return { ...s, pending: { kind: "abort" } };
  if ((s.freeTalk?.turns ?? 0) >= node.maxTurns) return { ...s, pending: { kind: "end_free" } };
  return s;
}

export interface ChoiceFreeStart {
  state: GameState;
  option: ChoiceOption;
  request: DialogueRequest | null;
  analysis: TurnAnalysis;
}

// 핵심 선택지에서 직접 입력: 판별된 의도 → 선택지 결과. 시나리오 결과는 엔진이 정하고, AI는 반응 대사만 맡는다.
export function startChoiceFree(state: GameState, sc: Scenario, text: string): ChoiceFreeStart {
  const node = getNode(sc, state.nodeId) as ChoiceNode;
  if (node.type !== "choice" || !node.freeText) throw new Error("이 선택에서는 직접 입력할 수 없습니다");
  const { option } = routeFreeTextChoice(node, text);
  const { state: s1, analysis } = evaluatePlayerTurn(state, node.character, text, { source: "free" });
  option.effect?.(s1);
  const request = option.freeNext
    ? buildDialogueRequest(s1, node.character, text, analysis, {
        situation: `${node.freeText.situation} 판정: ${option.outcomeHint ?? ""}`,
        allowedEvents: [],
      })
    : null;
  return { state: s1, option, request, analysis };
}

export function finishChoiceFree(started: ChoiceFreeStart, sc: Scenario, resp: ValidatedAIResponse | null, provider: string): GameState {
  const node = getNode(sc, started.state.nodeId) as ChoiceNode;
  if (resp && started.option.freeNext) {
    const s = applyCharacterResponse(started.state, node.character, resp, started.analysis, provider);
    return { ...s, pending: { kind: "goto", nodeId: started.option.freeNext } };
  }
  // AI 반응이 없으면 시나리오에 적힌 반응으로 이어 간다
  return enterNode(started.state, sc, started.option.next);
}

export function resolvePending(state: GameState, sc: Scenario): GameState {
  const p = state.pending;
  if (!p) return state;
  const s = { ...state, pending: null };
  if (p.kind === "goto" && p.nodeId) return enterNode(s, sc, p.nodeId);
  if (p.kind === "abort") return endFreeTalk(s, sc, "abort");
  return endFreeTalk(s, sc, "max");
}

// 서버에 닿지 못할 때 쓰는 로컬 대체 응답. 서버와 같은 검증기를 거친다.
export function localReply(req: DialogueRequest): ValidatedAIResponse {
  return validateAIResponse(offlineReply(req), {
    playerText: req.playerText,
    detectedIntents: req.detectedIntents,
    allowedEvents: req.scene.allowedEvents,
    stage: req.relationship.stage,
  });
}
