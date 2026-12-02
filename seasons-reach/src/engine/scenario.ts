// 시나리오 및 분기 엔진. 핵심 사건은 이 노드 그래프로만 일어난다.
// AI 대화는 free 노드 안에서만 동작하고, 노드를 건너뛰거나 플래그를 직접 바꿀 수 없다.
import type { CharacterId, Expression, Gesture } from "../shared/schema";
import type { Intent } from "./intent";
import type { Camera, GameState, Presentation } from "./state";
import { SHORT_TERM_LIMIT } from "./state";

export type Speaker = "narration" | "player" | CharacterId;
export type Text = string | ((s: GameState) => string);

export interface SayNode {
  type: "say";
  speaker: Speaker;
  text: Text;
  expression?: Expression;
  gesture?: Gesture;
  camera?: Camera;
  sfx?: string;
  next: string;
}

export interface StageNode {
  type: "stage";
  set: Partial<Omit<Presentation, "gestureSeq" | "sfx" | "sfxSeq">>;
  sfx?: string;
  clock?: Partial<GameState["clock"]>;
  sceneTags?: string[];
  // 장면 제목 카드 (예: "봄 · 1화")
  title?: string;
  next: string;
}

export interface ChoiceOption {
  id: string;
  text: Text;
  // 선택지는 의도가 정해져 있다. 그래도 같은 판정 엔진을 거친다.
  intents?: Intent[];
  condition?: (s: GameState) => boolean;
  effect?: (s: GameState) => void;
  next: string;
  // 같은 결과를 자유 입력으로 골랐을 때: AI가 플레이어의 말에 맞춘 반응을 먼저 하고 이어질 노드
  freeNext?: string;
  // 자유 입력일 때 AI에게 알려 줄 판정 결과
  outcomeHint?: string;
}

export interface ChoiceNode {
  type: "choice";
  character: CharacterId;
  prompt?: Text;
  options: ChoiceOption[];
  // 핵심 선택에서도 직접 말할 수 있다. 판별된 의도에 따라 선택지 결과로 연결된다.
  freeText?: {
    placeholder: string;
    situation: string;
    routes: { intents: Intent[]; option: string }[];
    fallback: string;
  };
}

export interface FreeNode {
  type: "free";
  character: CharacterId;
  situation: string;
  minTurns: number;
  maxTurns: number;
  allowedEvents: string[];
  suggestions: (s: GameState) => string[];
  exitLabel: string;
  next: string;
  // 경계를 크게 넘으면 대화가 끊기고 이 노드로 간다
  abortNext: string;
}

export interface BranchNode {
  type: "branch";
  cases: { when: (s: GameState) => boolean; next: string }[];
  otherwise: string;
}

export interface EffectNode {
  type: "effect";
  run: (s: GameState) => void;
  next: string;
}

export interface EndingNode {
  type: "ending";
}

export type ScenarioNode = SayNode | StageNode | ChoiceNode | FreeNode | BranchNode | EffectNode | EndingNode;

export interface EndingInfo {
  id: string;
  title: string;
  text: string;
  cg: string;
}

export interface Scenario {
  id: string;
  title: string;
  character: CharacterId;
  start: string;
  nodes: Record<string, ScenarioNode>;
  resolveEnding: (s: GameState) => EndingInfo;
  albumEntries: Record<string, { title: string; caption: string }>;
}

// 문장의 안정적인 ID. 시나리오 ID와 노드 ID로 만들므로 대사를 고쳐도 ID는 그대로다.
// 읽은 문장 기록(건너뛰기)과 저장 위치가 이 ID를 쓴다.
export const lineId = (scenarioId: string, nodeId: string) => `${scenarioId}:${nodeId}`;

export const resolveText = (t: Text, s: GameState) => (typeof t === "function" ? t(s) : t);

function clone(s: GameState): GameState {
  return structuredClone(s);
}

// 한 번 울리는 효과음 명령. 같은 소리를 연달아 내도 일련번호가 바뀌어 다시 재생된다.
export function cue(s: GameState, sfx: string) {
  s.presentation.sfx = sfx;
  s.presentation.sfxSeq += 1;
}

export function pushLog(s: GameState, turn: GameState["log"][number]) {
  s.log.push(turn);
  if (s.log.length > SHORT_TERM_LIMIT) s.log.splice(0, s.log.length - SHORT_TERM_LIMIT);
}

export function getNode(sc: Scenario, id: string): ScenarioNode {
  const n = sc.nodes[id];
  if (!n) throw new Error(`시나리오 노드가 없습니다: ${id}`);
  return n;
}

// 노드에 들어간다. 자동 노드(stage, effect, branch)는 이어서 처리하고,
// 플레이어 입력이 필요한 노드(say, choice, free, ending)에서 멈춘다.
// 테스트용 관찰 지점: 자동 노드까지 포함해 지나간 노드를 알려 준다 (도달성 검사).
export const scenarioTrace: { visit?: (nodeId: string) => void } = {};

export function enterNode(state: GameState, sc: Scenario, id: string, now = Date.now()): GameState {
  const s = clone(state);
  let cur = id;
  for (let guard = 0; guard < 200; guard++) {
    const node = getNode(sc, cur);
    s.nodeId = cur;
    scenarioTrace.visit?.(cur);
    switch (node.type) {
      case "stage": {
        const { transition = "fade", ...rest } = node.set;
        s.presentation = { ...s.presentation, ...rest, transition };
        if (node.clock) s.clock = { ...s.clock, ...node.clock };
        if (node.sceneTags) s.sceneTags = node.sceneTags;
        if (node.sfx) cue(s, node.sfx);
        if (node.title) s.flags["__title"] = node.title;
        cur = node.next;
        continue;
      }
      case "effect":
        node.run(s);
        cur = node.next;
        continue;
      case "branch": {
        const hit = node.cases.find((c) => c.when(s));
        cur = hit ? hit.next : node.otherwise;
        continue;
      }
      case "say": {
        const text = resolveText(node.text, s);
        if (node.speaker !== "narration" && node.speaker !== "player") {
          s.presentation.character = node.speaker;
          if (node.expression) s.presentation.expression = node.expression;
          if (node.gesture) {
            s.presentation.gesture = node.gesture;
            s.presentation.gestureSeq += 1;
          }
        }
        if (node.camera) s.presentation.camera = node.camera;
        if (node.sfx) cue(s, node.sfx);
        pushLog(s, {
          speaker: node.speaker === "narration" ? "narration" : node.speaker === "player" ? "player" : "character",
          characterId: node.speaker !== "narration" && node.speaker !== "player" ? node.speaker : undefined,
          text,
          expression: node.expression,
          at: now,
        });
        s.updatedAt = now;
        return s;
      }
      case "free":
        if (!s.freeTalk || s.freeTalk.nodeId !== cur) s.freeTalk = { nodeId: cur, turns: 0, ended: false };
        s.updatedAt = now;
        return s;
      case "choice":
        s.updatedAt = now;
        return s;
      case "ending": {
        const info = sc.resolveEnding(s);
        s.ending = info.id;
        if (!s.endingsSeen.includes(info.id)) s.endingsSeen.push(info.id);
        if (!s.album.includes(info.cg)) s.album.push(info.cg);
        s.updatedAt = now;
        return s;
      }
    }
  }
  throw new Error("시나리오가 자동 노드에서 순환합니다");
}

export function startScenario(state: GameState, sc: Scenario): GameState {
  return enterNode(state, sc, sc.start);
}

// say 노드에서 다음으로
export function advance(state: GameState, sc: Scenario): GameState {
  const node = getNode(sc, state.nodeId);
  if (node.type !== "say") return state;
  return enterNode(state, sc, node.next);
}

export function availableOptions(state: GameState, node: ChoiceNode): ChoiceOption[] {
  return node.options.filter((o) => !o.condition || o.condition(state));
}
