import { create } from "zustand";
import type { CharacterId } from "../../shared/schema";
import { getScenario } from "../../data/scenario";
import { createGame, type GameState } from "../../engine/state";
import { advance as advanceNode, getNode, lineId, startScenario } from "../../engine/scenario";
import { chooseOption, endFreeTalk } from "../../engine/turn";
import {
  finishChoiceFree,
  finishFreeTurn,
  localReply,
  resolvePending,
  startChoiceFree,
  startFreeTurn,
  type ChoiceFreeStart,
  type FreeTurnStart,
} from "../../engine/controller";
import { AIUnavailableError, checkHealth, getGameCode, requestDialogue, setGameCode } from "../lib/api";
import {
  CorruptSaveError,
  DEFAULT_SETTINGS,
  loadGame,
  loadGlobal,
  loadSettings,
  NewerSaveError,
  saveGame,
  SLOT_LABEL,
  storeGlobal,
  storeSettings,
  type Global,
  type Settings,
  type SlotId,
} from "../lib/storage";
import { emit } from "../lib/events";

// 화면은 스택으로 관리한다 (game-ui-ux 스킬). 맨 위 화면만 입력을 받고, 닫으면 아래 화면으로 돌아간다.
// menu와 backlog는 게임 위에 겹쳐 뜨는 모달이다.
export type Screen = "title" | "slots" | "setup" | "map" | "game" | "record" | "album" | "daily" | "settings" | "ending" | "menu" | "backlog";
export const MODAL_SCREENS: Screen[] = ["menu", "backlog"];

type PendingTurn = { kind: "free"; start: FreeTurnStart } | { kind: "choice"; start: ChoiceFreeStart };
export type SkipMode = "off" | "toggle" | "hold";

interface Store {
  stack: Screen[];
  dailyMomentId: string | null;
  slotsMode: "continue" | "save";
  game: GameState | null;
  settings: Settings;
  global: Global;
  seen: Set<string>;
  server: { ok: boolean; provider?: string; model?: string | null; needsCode?: boolean };
  gameCode: string;
  busy: boolean;
  aiError: { message: string; retryable: boolean; badCode?: boolean } | null;
  pendingTurn: PendingTurn | null;
  lastProvider: string | null;
  meeting: CharacterId | null;
  toast: string | null;
  ready: boolean;
  auto: boolean;
  skip: SkipMode;

  init(): Promise<void>;
  push(screen: Screen, dailyMomentId?: string): void;
  pop(): void;
  reset(screen: Screen): void;
  newGame(name: string, job: string): void;
  startEpisode(): void;
  advance(): void;
  choose(optionId: string): void;
  submitText(text: string): Promise<void>;
  retryAI(): Promise<void>;
  useLocalFallback(): void;
  exitFreeTalk(): void;
  dismissMeeting(): void;
  save(slot: SlotId): Promise<void>;
  load(slot: SlotId): Promise<boolean>;
  updateSettings(patch: Partial<Settings>): void;
  showToast(msg: string): void;
  setCode(code: string): void;
  setAuto(on: boolean): void;
  setSkip(mode: SkipMode): void;
  isSeen(nodeId: string): boolean;
}

const SCENARIO_ID = "seoyeon-spring-1";

export const top = (stack: Screen[]) => stack[stack.length - 1];

function metFlag(g: GameState, id: CharacterId) {
  return g.relationships[id].storyFlags.met === true;
}

// 진행 결과를 보고 연출 사건을 알린다. 상태는 바꾸지 않는다.
function announce(prev: GameState | null, next: GameState) {
  if (!prev) return;
  const a = prev.relationships.seoyeon.stats;
  const b = next.relationships.seoyeon.stats;
  const conflictUp = b.conflict - a.conflict;
  const trustDown = a.trust - b.trust;
  if (conflictUp >= 10 || trustDown >= 10) {
    emit({ type: "feedback", tier: "large", reason: "관계가 크게 흔들림" });
    emit({ type: "sfx", name: "thud" });
  } else if (conflictUp >= 5 || trustDown >= 5) {
    emit({ type: "feedback", tier: "medium", reason: "갈등" });
    emit({ type: "sfx", name: "thud" });
  }
  const p = prev.presentation;
  const n = next.presentation;
  if (n.expression === "affectionate" && (p.expression !== "affectionate" || p.character !== n.character) && b.attraction >= a.attraction) {
    emit({ type: "hearts", count: 6 });
  }
  if (next.album.length > prev.album.length) emit({ type: "sfx", name: "sparkle" });
}

export const useGame = create<Store>((set, get) => {
  let globalTimer: ReturnType<typeof setTimeout> | null = null;
  const persistGlobal = () => {
    if (globalTimer) clearTimeout(globalTimer);
    globalTimer = setTimeout(() => void storeGlobal(get().global).catch(() => undefined), 600);
  };

  // 진행 후처리: 만남 화면, 엔딩 화면, 연출 사건, 자동 저장
  const commit = (next: GameState, opts: { autosave?: boolean } = {}) => {
    const prev = get().game;
    let g = next;
    let meeting: CharacterId | null = get().meeting;
    // 인물이 이름을 밝힌 순간 만남 화면을 띄운다
    const ch = g.presentation.character;
    if (ch && g.relationships[ch].storyFlags.introduced === true && !metFlag(g, ch)) {
      g = structuredClone(g);
      g.relationships[ch].storyFlags.met = true;
      meeting = ch;
      set({ skip: "off", auto: false });
    }
    let stack = get().stack;
    if (g.ending && top(stack) !== "ending") {
      stack = ["title", "ending"];
      set({ skip: "off", auto: false });
      emit({ type: "feedback", tier: "medium", reason: "엔딩" });
    }
    set({ game: g, meeting, stack });
    announce(prev, g);
    const sc = getScenario(g.scenarioId);
    const atChoice = getNode(sc, g.nodeId).type === "choice" && prev?.nodeId !== g.nodeId;
    // 선택 직전에도 자동 저장한다 (visual-novel 스킬)
    if (opts.autosave || atChoice || g.ending) void persist(g);
  };

  const persist = async (g: GameState) => {
    await saveGame("auto", g).catch(() => undefined);
    const gl = get().global;
    const merged: Global = {
      ...gl,
      endingsSeen: [...new Set([...gl.endingsSeen, ...g.endingsSeen])],
      album: [...new Set([...gl.album, ...g.album])],
    };
    if (merged.album.length !== gl.album.length || merged.endingsSeen.length !== gl.endingsSeen.length) {
      set({ global: merged });
      persistGlobal();
    }
  };

  const markSeen = (g: GameState) => {
    const id = lineId(g.scenarioId, g.nodeId);
    const seen = get().seen;
    if (seen.has(id)) return;
    seen.add(id);
    set({ global: { ...get().global, seenLines: [...seen] } });
    persistGlobal();
  };

  const callAI = async (turn: PendingTurn) => {
    const req = turn.start.request;
    const { settings, server, gameCode } = get();
    if (!req) return null;
    // AI를 끄거나, 서버에 닿지 않거나, 암호가 필요한데 입력하지 않았으면 곧바로 로컬 응답기를 쓴다 (같은 엔진, 같은 검증기)
    if (!settings.aiEnabled || !server.ok || (server.needsCode && !gameCode)) return { provider: "local", response: localReply(req) };
    return requestDialogue(req);
  };

  const runTurn = async (turn: PendingTurn) => {
    const sc = getScenario(SCENARIO_ID);
    set({ busy: true, aiError: null, pendingTurn: turn, game: turn.start.state, skip: "off" });
    try {
      const result = await callAI(turn);
      const next =
        turn.kind === "free"
          ? finishFreeTurn(turn.start, sc, result!.response, result!.provider)
          : finishChoiceFree(turn.start, sc, result?.response ?? null, result?.provider ?? "scenario");
      set({ busy: false, pendingTurn: null, lastProvider: result?.provider ?? null });
      commit(next, { autosave: true });
    } catch (err) {
      const e = err instanceof AIUnavailableError ? err : new AIUnavailableError("AI 응답을 받지 못했습니다", true);
      set({ busy: false, aiError: { message: e.message, retryable: e.retryable, badCode: e.badCode } });
      emit({ type: "ui", sound: "error" });
    }
  };

  return {
    stack: ["title"],
    dailyMomentId: null,
    slotsMode: "continue",
    game: null,
    settings: DEFAULT_SETTINGS,
    global: { endingsSeen: [], album: [], seenLines: [] },
    seen: new Set(),
    server: { ok: false },
    gameCode: getGameCode(),
    busy: false,
    aiError: null,
    pendingTurn: null,
    lastProvider: null,
    meeting: null,
    toast: null,
    ready: false,
    auto: false,
    skip: "off",

    async init() {
      const [settings, global, server] = await Promise.all([
        loadSettings().catch(() => DEFAULT_SETTINGS),
        loadGlobal().catch(() => ({ endingsSeen: [], album: [], seenLines: [] })),
        checkHealth(),
      ]);
      set({ settings, global, seen: new Set(global.seenLines), server, ready: true });
    },

    push(screen, dailyMomentId) {
      if (top(get().stack) === screen) return;
      set({ stack: [...get().stack, screen], dailyMomentId: dailyMomentId ?? null, auto: false, skip: "off" });
    },
    pop() {
      const stack = get().stack;
      if (stack.length > 1) set({ stack: stack.slice(0, -1) });
    },
    reset(screen) {
      set({ stack: screen === "title" ? ["title"] : ["title", screen], auto: false, skip: "off" });
    },

    newGame(name, job) {
      const g = createGame({ name, job }, SCENARIO_ID, "start");
      set({ game: g, stack: ["title", "map"], meeting: null, aiError: null, pendingTurn: null });
    },

    startEpisode() {
      const g = get().game;
      if (!g) return;
      if (g.ending) return set({ stack: ["title", "ending"] });
      const sc = getScenario(g.scenarioId);
      const started = g.log.length === 0 ? startScenario(g, sc) : g;
      set({ stack: ["title", "game"] });
      commit(started, { autosave: true });
    },

    advance() {
      const { game, busy } = get();
      if (!game || busy) return;
      const sc = getScenario(game.scenarioId);
      if (game.pending) return commit(resolvePending(game, sc), { autosave: true });
      const node = getNode(sc, game.nodeId);
      if (node.type !== "say") return;
      markSeen(game);
      const next = advanceNode(game, sc);
      const sceneChanged = next.presentation.background !== game.presentation.background;
      commit(next, { autosave: sceneChanged });
    },

    choose(optionId) {
      const { game, busy } = get();
      if (!game || busy) return;
      emit({ type: "ui", sound: "confirm" });
      set({ skip: "off" });
      commit(chooseOption(game, getScenario(game.scenarioId), optionId), { autosave: true });
    },

    async submitText(text) {
      const { game, busy } = get();
      const t = text.trim();
      if (!game || busy || !t) return;
      const sc = getScenario(game.scenarioId);
      const node = getNode(sc, game.nodeId);
      emit({ type: "ui", sound: "confirm" });
      if (node.type === "free") await runTurn({ kind: "free", start: startFreeTurn(game, sc, t.slice(0, 300)) });
      else if (node.type === "choice" && node.freeText) await runTurn({ kind: "choice", start: startChoiceFree(game, sc, t.slice(0, 300)) });
    },

    async retryAI() {
      const turn = get().pendingTurn;
      if (turn) await runTurn(turn);
    },

    // AI가 끝내 응답하지 않을 때: 자유 대화는 로컬 응답기로, 핵심 선택은 시나리오 대사로 이어 간다
    useLocalFallback() {
      const turn = get().pendingTurn;
      if (!turn) return;
      const sc = getScenario(SCENARIO_ID);
      const next =
        turn.kind === "free"
          ? finishFreeTurn(turn.start, sc, localReply(turn.start.request), "local")
          : finishChoiceFree(turn.start, sc, null, "scenario");
      set({ aiError: null, pendingTurn: null, lastProvider: "local" });
      commit(next, { autosave: true });
    },

    exitFreeTalk() {
      const { game, busy } = get();
      if (!game || busy) return;
      commit(endFreeTalk(game, getScenario(game.scenarioId), "player"), { autosave: true });
    },

    dismissMeeting() {
      set({ meeting: null });
    },

    async save(slot) {
      const g = get().game;
      if (!g || get().busy) return;
      try {
        await saveGame(slot, g);
        emit({ type: "ui", sound: "save" });
        get().showToast(slot === "auto" ? "자동 저장했습니다" : slot === "quick" ? "퀵세이브했습니다" : `${SLOT_LABEL[slot]}번 칸에 저장했습니다`);
      } catch {
        emit({ type: "ui", sound: "error" });
        get().showToast("저장하지 못했습니다. 브라우저 저장 공간을 확인하세요");
      }
    },

    async load(slot) {
      try {
        const loaded = await loadGame(slot);
        if (!loaded) {
          get().showToast(slot === "quick" ? "퀵세이브가 없습니다" : "저장된 기록이 없습니다");
          return false;
        }
        const g = loaded.state;
        set({
          game: g,
          stack: ["title", g.ending ? "ending" : g.log.length ? "game" : "map"],
          aiError: null,
          pendingTurn: null,
          busy: false,
          meeting: null,
          auto: false,
          skip: "off",
        });
        emit({ type: "ui", sound: "confirm" });
        if (loaded.fromBackup) get().showToast("저장이 손상되어 직전 백업에서 불러왔습니다");
        else if (slot === "quick") get().showToast("퀵로드했습니다");
        return true;
      } catch (err) {
        emit({ type: "ui", sound: "error" });
        get().showToast(
          err instanceof NewerSaveError ? err.message : err instanceof CorruptSaveError ? `불러오지 못했습니다: ${err.message}` : "불러오지 못했습니다",
        );
        return false;
      }
    },

    updateSettings(patch) {
      const settings = { ...get().settings, ...patch };
      set({ settings });
      void storeSettings(settings);
    },

    setCode(code) {
      const c = code.trim();
      setGameCode(c);
      set({ gameCode: c });
    },

    showToast(msg) {
      set({ toast: msg });
      setTimeout(() => {
        if (get().toast === msg) set({ toast: null });
      }, 2400);
    },

    setAuto(on) {
      set({ auto: on, skip: on ? "off" : get().skip });
    },
    setSkip(mode) {
      set({ skip: mode, auto: mode !== "off" ? false : get().auto });
    },
    isSeen(nodeId) {
      const g = get().game;
      return !!g && get().seen.has(lineId(g.scenarioId, nodeId));
    },
  };
});
