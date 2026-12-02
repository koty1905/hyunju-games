import { getScenario } from "../../src/data/scenario";
import { createGame, type GameState } from "../../src/engine/state";
import { advance, getNode, startScenario } from "../../src/engine/scenario";
import { chooseOption } from "../../src/engine/turn";
import { finishFreeTurn, localReply, resolvePending, startFreeTurn } from "../../src/engine/controller";

export const sc = getScenario("seoyeon-spring-1");

export function newGame(name = "민준", job = "교사"): GameState {
  return startScenario(createGame({ name, job }, sc.id, sc.start), sc);
}

// say 노드를 넘기며 선택지·자유 대화·엔딩 노드에 닿을 때까지 진행한다
export function runUntilInput(g: GameState): GameState {
  let s = g;
  for (let i = 0; i < 300; i++) {
    if (s.pending) {
      s = resolvePending(s, sc);
      continue;
    }
    const n = getNode(sc, s.nodeId);
    if (n.type !== "say") return s;
    s = advance(s, sc);
  }
  throw new Error("진행이 멈추지 않습니다");
}

export function pick(g: GameState, optionId: string): GameState {
  return runUntilInput(chooseOption(g, sc, optionId));
}

export function talk(g: GameState, text: string): GameState {
  const started = startFreeTurn(g, sc, text);
  return finishFreeTurn(started, sc, localReply(started.request), "local");
}

export function nodeType(g: GameState) {
  return getNode(sc, g.nodeId).type;
}

export const seo = (g: GameState) => g.relationships.seoyeon;
export const lastLine = (g: GameState) => g.log.at(-1)?.text ?? "";

// 첫 선택지부터 자유 대화 입구까지
export function toFreeTalk(first = "thanks", book = "card"): GameState {
  let g = runUntilInput(newGame());
  g = pick(g, first);
  g = pick(g, book);
  g = pick(g, "yes");
  if (nodeType(g) !== "free") throw new Error(`자유 대화가 아닙니다: ${g.nodeId}`);
  return g;
}
