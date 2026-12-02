// 경로 도달성 검사 (visual-novel 스킬 6단계): 모든 선택지와 대표적인 자유 대화 입력을 너비 우선으로 탐색해
// 계획한 엔딩이 모두 나오는지, 어떤 경로로도 닿지 않는 노드가 없는지 확인한다.
import { describe, expect, it } from "vitest";
import { advance, availableOptions, getNode, scenarioTrace, type ChoiceNode } from "../../src/engine/scenario";
import type { GameState } from "../../src/engine/state";
import { chooseOption, endFreeTalk } from "../../src/engine/turn";
import { resolvePending } from "../../src/engine/controller";
import { newGame, sc, talk } from "./helpers";

// 자유 대화 구간마다 시험하는 대표 입력 묶음. 대화가 이야기 결과를 바꾸는 경우를 모두 포함한다.
const FREE_SCRIPTS: Record<string, string[][]> = {
  free1: [
    ["비 오는 날 좋아하세요?", "저는 교사예요.", "서연 씨는 요즘 무슨 책 읽어요?"],
    ["이 서점은 어떻게 맡게 되셨어요?", "목요일 낭독회, 저도 꼭 갈게요.", "저는 교사예요."],
    ["닥쳐"],
    ["우리 오늘부터 사귀자", "집이 어디예요?", "그래도 사는 곳 알려 주세요"],
    // 약속은 했지만 이후 말이 날카로웠던 경우: 서연이 약속을 차갑게 받는 분기
    ["목요일 낭독회, 저도 꼭 갈게요.", "재미없네요", "그래서 뭐 어쩌라고요", "지루해요"],
  ],
  free2: [["오늘 낭독 좋았어요."]],
};

interface Visit {
  endings: Map<string, number>;
  nodes: Set<string>;
  paths: number;
}

function key(g: GameState) {
  const r = g.relationships.seoyeon;
  return JSON.stringify([g.nodeId, g.pending, r.storyFlags, r.stats, r.promises.map((p) => [p.id, p.status]), r.boundaries.length]);
}

function walk(limit = 20000): Visit {
  const out: Visit = { endings: new Map(), nodes: new Set(), paths: 0 };
  scenarioTrace.visit = (id) => out.nodes.add(id);
  const queue: GameState[] = [newGame()];
  const seen = new Set<string>();
  while (queue.length && out.paths < limit) {
    let g = queue.shift()!;
    // say 노드와 대기 중인 반응을 넘긴다
    for (let i = 0; i < 400; i++) {
      out.nodes.add(g.nodeId);
      if (g.pending) {
        g = resolvePending(g, sc);
        continue;
      }
      if (getNode(sc, g.nodeId).type !== "say") break;
      g = advance(g, sc);
    }
    out.nodes.add(g.nodeId);
    const k = key(g);
    if (seen.has(k)) continue;
    seen.add(k);
    out.paths++;
    const node = getNode(sc, g.nodeId);
    if (node.type === "ending") {
      out.endings.set(g.ending!, (out.endings.get(g.ending!) ?? 0) + 1);
      continue;
    }
    if (node.type === "choice") {
      for (const o of availableOptions(g, node as ChoiceNode)) queue.push(chooseOption(g, sc, o.id));
      // 자유 입력으로만 고를 수 있는 숨은 선택지도 탐색한다
      for (const o of (node as ChoiceNode).options.filter((x) => x.condition && !x.condition(g))) {
        if ((node as ChoiceNode).freeText?.fallback === o.id) queue.push(chooseOption({ ...g }, { ...sc, nodes: { ...sc.nodes, [g.nodeId]: { ...node, options: [{ ...o, condition: undefined }] } } }, o.id));
      }
      continue;
    }
    if (node.type === "free") {
      for (const script of FREE_SCRIPTS[g.nodeId] ?? [[]]) {
        let s = g;
        for (const line of script) {
          if (s.pending || getNode(sc, s.nodeId).type !== "free") break;
          s = talk(s, line);
        }
        queue.push(s.pending ? s : endFreeTalk(s, sc, "player"));
      }
    }
  }
  scenarioTrace.visit = undefined;
  return out;
}

describe("엔딩 도달성", () => {
  const result = walk();

  it("계획한 엔딩 세 가지가 모두 나온다", () => {
    expect([...result.endings.keys()].sort()).toEqual(["after_rain", "next_chapter", "umbrella_distance"]);
  });

  it("어떤 경로로도 닿지 않는 노드가 없다", () => {
    const unreachable = Object.keys(sc.nodes).filter((id) => !result.nodes.has(id));
    expect(unreachable).toEqual([]);
  });

  it("탐색이 끝까지 돌았다 (상한에 걸리지 않음)", () => {
    expect(result.paths).toBeLessThan(20000);
  });
});
