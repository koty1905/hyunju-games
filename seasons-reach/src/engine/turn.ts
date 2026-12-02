// 대화 처리 엔진. 선택지와 자유 입력이 모두 이 파일의 함수를 거친다.
//   1) evaluatePlayerTurn: 발화 판별 → 인물의 가치관에 따른 평가 → 관계·기억·사실 반영
//   2) buildDialogueRequest: AI에 보낼 최소한의 맥락 구성
//   3) applyCharacterResponse: 검증된 AI 응답을 제한된 범위에서 반영
import type { CharacterId, DialogueRequest, Relationship, ValidatedAIResponse } from "../shared/schema";
import { STAT_KEYS } from "../shared/schema";
import { getCharacter } from "../data/characters";
import { getLocation } from "../data/world";
import { iga } from "../shared/korean";
import { classify, type Intent, type IntentResult } from "./intent";
import { addMemory, recall } from "./memory";
import { appraise, applyDelta, describeAttitude, stageIndex, ZERO_DELTA, type Appraisal, type StatDelta } from "./relationship";
import {
  availableOptions,
  enterNode,
  getNode,
  pushLog,
  resolveText,
  type ChoiceNode,
  type FreeNode,
  type Scenario,
} from "./scenario";
import type { GameState } from "./state";

export interface TurnAnalysis {
  result: IntentResult;
  appraisal: Appraisal;
}

const FACT_LABEL: Record<string, string> = { job: "직업", age: "나이", name: "이름", visit: "방문", like: "좋아하는 것" };
const VISIT_LABEL: Record<string, string> = { first: "이 서점에 처음 왔다", regular: "이 서점에 자주 온다" };

export function factToText(key: string, value: string): string {
  const k = key.replace(/^player\./, "");
  if (k === "visit") return VISIT_LABEL[value] ?? value;
  return `${FACT_LABEL[k] ?? k}: ${value}`;
}

function journal(r: Relationship, text: string, now: number): Relationship {
  return { ...r, journal: [...r.journal, { at: now, text }].slice(-40) };
}

export function eventId(state: GameState, suffix: string) {
  return `${state.scenarioId}:${state.nodeId}:${suffix}`;
}

// 1) 플레이어 발화 평가 (결정적, AI와 무관)
export function evaluatePlayerTurn(
  state: GameState,
  characterId: CharacterId,
  text: string,
  opts: { source: "choice" | "free"; intents?: Intent[]; now?: number } = { source: "free" },
): { state: GameState; analysis: TurnAnalysis } {
  const now = opts.now ?? Date.now();
  const s = structuredClone(state);
  const detected = classify(text);
  const result: IntentResult = opts.intents
    ? { ...detected, intents: [...new Set(opts.intents)] }
    : detected;
  let r = s.relationships[characterId];
  const appraisal = appraise(result, { rel: r, sceneTags: s.sceneTags });

  r = applyDelta(r, appraisal.delta);
  const counts = { ...r.actCounts };
  for (const i of result.intents) counts[i] = (counts[i] ?? 0) + 1;
  if (appraisal.contradiction) counts.contradiction = (counts.contradiction ?? 0) + 1;
  r = { ...r, actCounts: counts };
  for (const n of appraisal.notes) r = journal(r, n, now);
  if (appraisal.boundaryHits.length) r = { ...r, boundaries: [...new Set([...r.boundaries, ...appraisal.boundaryHits])] };

  // 플레이어가 직접 말한 사실만 knownFacts에 넣는다. 모순이면 덮어쓰지 않고 이전 값과 함께 남긴다.
  for (const f of result.facts) {
    const key = `player.${f.key}`;
    const prev = r.knownFacts.find((k) => k.key === key);
    if (!prev) r = { ...r, knownFacts: [...r.knownFacts, { key, value: f.value, source: "player", learnedAt: now }] };
    else if (prev.value !== f.value && f.key === "like") {
      r = { ...r, knownFacts: [...r.knownFacts, { key, value: f.value, source: "player", learnedAt: now }] };
    }
  }
  if (appraisal.contradiction) {
    r = { ...r, storyFlags: { ...r.storyFlags, [`contradiction.${appraisal.contradiction.key}`]: appraisal.contradiction.after } };
  }

  // 갈등 기록
  const conflictUp = appraisal.delta.conflict;
  if (conflictUp >= 5) {
    r = {
      ...r,
      unresolvedConflicts: [
        ...r.unresolvedConflicts,
        { id: eventId(s, `conflict-${now}`), characterId, description: appraisal.notes[0] ?? "불편한 말", severity: Math.min(10, Math.ceil(conflictUp / 2)), openedAt: now, resolved: false },
      ],
    };
  }
  if (result.intents.includes("apology") && r.unresolvedConflicts.some((c) => !c.resolved) && !appraisal.violation) {
    r = { ...r, unresolvedConflicts: r.unresolvedConflicts.map((c) => ({ ...c, resolved: true })) };
  }

  // 엔진이 확정하는 기억 (AI 없이도 남는다)
  const mem = (content: string, importance: number, valence: number, tags: string[], suffix: string) => {
    r = addMemory(r, { characterId, content, importance, emotionalValence: valence, sourceEventId: eventId(s, suffix), recallConditions: tags, timestamp: now });
  };
  const has = (i: Intent) => result.intents.includes(i);
  if (has("confession")) mem(`${iga(s.player.name)} "${text.slice(0, 40)}"라고 마음을 고백했다`, 8, stageIndex(r.relationshipStage) <= 1 ? -0.4 : 0.6, ["고백", "마음"], "confession");
  if (has("romance_demand")) mem(`${iga(s.player.name)} 이른 시점에 연애를 요구했다`, 7, -0.6, ["연애", "고백"], "romance-demand");
  if (has("hostile")) mem(`${iga(s.player.name)} 모욕적인 말을 했다`, 9, -1, ["모욕"], "hostile");
  if (appraisal.boundaryHits.length && has("personal_probe")) mem(`${iga(s.player.name)} ${result.probeTopics.join(", ") || "사적인 일"}에 대해 거듭 물었다`, 6, -0.5, ["사생활", ...result.probeTopics], "probe");
  if (appraisal.contradiction) {
    const c = appraisal.contradiction;
    mem(`${s.player.name} 씨의 말이 달랐다: 처음에는 '${factToText(c.key, c.before)}', 나중에는 '${factToText(c.key, c.after)}'`, 5, -0.3, ["모순", c.key], `contradiction-${c.key}`);
  }
  for (const f of result.facts) {
    if (appraisal.contradiction?.key === f.key) continue;
    mem(`${s.player.name} 씨의 ${factToText(f.key, f.value)}`, f.key === "like" ? 4 : 5, 0.2, [f.key, f.value], `fact-${f.key}-${f.value}`);
  }
  if (has("book_talk") && result.topics.length) mem(`${result.topics.join(", ")} 이야기`, 2, 0.3, result.topics, `talk-${s.freeTalk?.turns ?? 0}`);

  // 약속: 낭독회 이야기가 나온 뒤 목요일·낭독회에 오겠다고 하면 구체적인 약속이 된다.
  // 선택지의 약속은 상대가 받아들였는지에 따라 시나리오가 직접 기록하므로, 여기서는 자유 입력만 다룬다.
  if (has("promise") && opts.source === "free") {
    const concrete = /(목요일|낭독)/.test(text) && s.flags.reading_club_mentioned === true;
    const content = concrete ? "목요일 저녁 낭독회에 오기" : "다시 서점에 들르기";
    const pid = concrete ? "promise-reading-club" : "promise-revisit";
    if (!r.promises.some((p) => p.id === pid)) {
      r = { ...r, promises: [...r.promises, { id: pid, characterId, content, status: "pending", madeAt: now, dueEpisode: concrete ? "spring-2" : undefined }] };
      mem(`${iga(s.player.name)} "${text.slice(0, 40)}"라고 약속했다`, concrete ? 7 : 5, 0.5, ["약속", "낭독회", "목요일"], pid);
      r = journal(r, concrete ? "목요 낭독회에 오겠다는 약속을 기억해 두었다" : "다시 오겠다는 말을 기억해 두었다", now);
    }
  }

  s.relationships[characterId] = r;
  pushLog(s, { speaker: "player", text, at: now });
  s.debug = [
    ...s.debug,
    `[${opts.source}] "${text.slice(0, 30)}" → ${result.intents.join(",")} Δ ${fmtDelta(appraisal.delta)}`,
  ].slice(-30);
  return { state: s, analysis: { result, appraisal } };
}

export function fmtDelta(d: StatDelta) {
  return STAT_KEYS.filter((k) => d[k] !== 0)
    .map((k) => `${k}${d[k] > 0 ? "+" : ""}${d[k]}`)
    .join(" ") || "0";
}

// 2) AI에 보낼 맥락. 필요한 최소한만 담는다.
export function buildDialogueRequest(
  state: GameState,
  characterId: CharacterId,
  playerText: string,
  analysis: TurnAnalysis,
  scene: { situation: string; allowedEvents: string[] },
): DialogueRequest {
  const r = state.relationships[characterId];
  const loc = getLocation(locationOf(state.presentation.background));
  const memories = recall(r, { text: playerText, tags: analysis.result.topics, now: Date.now() }, 5).map((m) => m.content.slice(0, 200));
  const recentTurns = state.log
    .slice(-9, -1) // 방금 넣은 플레이어 발화는 playerText로 따로 보낸다
    .map((t) => ({ speaker: t.speaker, text: t.text.slice(0, 400) }));
  return {
    characterId,
    playerName: state.player.name.slice(0, 20),
    playerText: playerText.slice(0, 300),
    scene: {
      id: `${state.scenarioId}:${state.nodeId}`.slice(0, 60),
      locationId: loc.id,
      timeOfDay: state.presentation.timeOfDay,
      weather: state.presentation.weather,
      situation: scene.situation.slice(0, 400),
      allowedEvents: scene.allowedEvents,
    },
    relationship: { stage: r.relationshipStage, attitude: describeAttitude(r).slice(0, 300), emotion: state.presentation.emotion },
    memories,
    promises: r.promises.filter((p) => p.status === "pending").map((p) => p.content).slice(0, 4),
    playerFacts: r.knownFacts.filter((f) => f.source === "player").map((f) => factToText(f.key, f.value)).slice(0, 8),
    boundaries: r.boundaries.slice(0, 6),
    recentTurns,
    detectedIntents: [
      ...analysis.result.intents,
      ...(analysis.appraisal.contradiction ? ["contradiction"] : []),
      ...(analysis.appraisal.violation ? ["boundary_crossed"] : []),
    ].slice(0, 8),
  };
}

export function locationOf(background: string): string {
  if (background.startsWith("bookstore")) return "bookstore";
  if (background.startsWith("street")) return "alley";
  if (background.startsWith("cafe")) return "cafe";
  if (background.startsWith("riverside")) return "riverside";
  if (background.startsWith("cinema")) return "cinema";
  if (background.startsWith("home")) return "home";
  return "bookstore";
}

// 3) 검증된 AI 응답 반영. AI는 작은 조정만 할 수 있고, 장기 기억이나 핵심 플래그를 만들 수 없다.
export function applyCharacterResponse(
  state: GameState,
  characterId: CharacterId,
  resp: ValidatedAIResponse,
  analysis: TurnAnalysis,
  provider: string,
  now = Date.now(),
): GameState {
  const s = structuredClone(state);
  let r = s.relationships[characterId];
  const p = resp.relationshipChangeProposal;
  const delta: StatDelta = { ...ZERO_DELTA };
  const onlySmalltalk = analysis.result.intents.every((i) => ["smalltalk", "agreement", "question", "weather_talk"].includes(i));
  for (const k of STAT_KEYS) {
    let v = p[k];
    if (analysis.appraisal.violation && k !== "conflict" && v > 0) v = 0;
    if (onlySmalltalk) v = Math.max(-1, Math.min(1, v));
    // 이번 턴에 같은 방향으로 이미 크게 움직였으면 AI 조정은 절반만
    if (Math.sign(v) === Math.sign(analysis.appraisal.delta[k]) && Math.abs(analysis.appraisal.delta[k]) >= 4) v = Math.trunc(v / 2);
    delta[k] = v;
  }
  r = applyDelta(r, delta);
  for (const c of resp.memoryCandidates) {
    r = addMemory(r, {
      characterId,
      content: c.content,
      importance: Math.min(7, c.importance),
      emotionalValence: c.emotionalValence,
      sourceEventId: eventId(s, `ai-${c.tags[0] ?? "talk"}`),
      recallConditions: c.tags,
      timestamp: now,
    });
  }
  s.relationships[characterId] = r;
  if (resp.eventSuggestion) s.flags[`event.${resp.eventSuggestion}`] = true;
  s.presentation = {
    ...s.presentation,
    character: characterId,
    expression: resp.expression,
    gesture: resp.gesture,
    gestureSeq: s.presentation.gestureSeq + 1,
    emotion: resp.emotion,
  };
  pushLog(s, { speaker: "character", characterId, text: resp.dialogue, expression: resp.expression, at: now });
  s.debug = [
    ...s.debug,
    `[${provider}] AI 제안 ${fmtDelta(delta)}${resp.corrections.length ? ` · 교정 ${resp.corrections.length}건: ${resp.corrections.join(" / ")}` : ""}`,
  ].slice(-30);
  return s;
}

// ── 시나리오와 연결 ─────────────────────────────────────────

export function chooseOption(state: GameState, sc: Scenario, optionId: string): GameState {
  const node = getNode(sc, state.nodeId);
  if (node.type !== "choice") throw new Error("선택지 노드가 아닙니다");
  const opt = availableOptions(state, node).find((o) => o.id === optionId);
  if (!opt) throw new Error(`선택할 수 없는 선택지입니다: ${optionId}`);
  const text = resolveText(opt.text, state);
  const { state: s1 } = evaluatePlayerTurn(state, node.character, text, { source: "choice", intents: opt.intents });
  opt.effect?.(s1);
  return enterNode(s1, sc, opt.next);
}

// 핵심 선택에서 직접 입력한 말 → 판별된 의도로 결과를 정한다
export function routeFreeTextChoice(node: ChoiceNode, text: string) {
  const ft = node.freeText;
  if (!ft) throw new Error("이 선택에서는 직접 입력할 수 없습니다");
  const { intents } = classify(text);
  const route = ft.routes.find((r) => r.intents.some((i) => intents.includes(i)));
  const optionId = route?.option ?? ft.fallback;
  const opt = node.options.find((o) => o.id === optionId)!;
  return { option: opt, intents };
}

export function freeTalkNode(state: GameState, sc: Scenario): FreeNode | null {
  const node = getNode(sc, state.nodeId);
  return node.type === "free" ? node : null;
}

export function canExitFreeTalk(state: GameState, node: FreeNode) {
  return (state.freeTalk?.turns ?? 0) >= node.minTurns;
}

export function bumpFreeTalk(state: GameState): GameState {
  if (!state.freeTalk) return state;
  return { ...state, freeTalk: { ...state.freeTalk, turns: state.freeTalk.turns + 1 } };
}

// 자유 대화를 끝낸다. 플레이어가 끝내든 최대 턴에 닿든, 이어지는 시나리오 대사가 대화를 정리한다.
export function endFreeTalk(state: GameState, sc: Scenario, reason: "player" | "max" | "abort"): GameState {
  const node = freeTalkNode(state, sc);
  if (!node) return state;
  const s: GameState = { ...structuredClone(state), freeTalk: state.freeTalk ? { ...state.freeTalk, ended: true } : null };
  return enterNode(s, sc, reason === "abort" ? node.abortNext : node.next);
}

export function describeFor(characterId: CharacterId) {
  return getCharacter(characterId);
}
