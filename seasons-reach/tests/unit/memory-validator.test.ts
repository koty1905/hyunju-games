import { describe, expect, it } from "vitest";
import { addMemory, recall } from "../../src/engine/memory";
import { createRelationship } from "../../src/engine/relationship";
import { validateAIResponse, ValidationError } from "../../src/engine/validator";

const base = { characterId: "seoyeon" as const, emotionalValence: 0.3, recallConditions: ["책"], timestamp: 1000 };

describe("기억 시스템", () => {
  it("같은 사건은 중복 저장하지 않고 횟수만 올린다", () => {
    let r = createRelationship("seoyeon");
    r = addMemory(r, { ...base, content: "카드 사진을 찍은 이유를 솔직하게 말했다", importance: 8, sourceEventId: "e1" });
    r = addMemory(r, { ...base, content: "카드 사진을 찍은 이유를 솔직하게 말했다", importance: 8, sourceEventId: "e1" });
    r = addMemory(r, { ...base, content: "카드 사진을 찍은 이유를 솔직히 말해 주었다", importance: 6, sourceEventId: "e2" });
    expect(r.sharedMemories).toHaveLength(1);
    expect(r.sharedMemories[0].occurrences).toBe(3);
    expect(r.sharedMemories[0].tier).toBe("long");
  });
  it("사소한 대화는 장면별 요약 하나로 합친다", () => {
    let r = createRelationship("seoyeon");
    for (const [i, t] of ["비 이야기", "시집 이야기", "차 이야기"].entries())
      r = addMemory(r, { ...base, content: t, importance: 2, sourceEventId: `sc:free1:talk-${i}` });
    expect(r.sharedMemories).toHaveLength(1);
    expect(r.sharedMemories[0].content).toContain("시집 이야기");
    expect(r.sharedMemories[0].tier).toBe("mid");
  });
  it("중요도와 회상 조건에 따라 기억을 고른다", () => {
    let r = createRelationship("seoyeon");
    r = addMemory(r, { ...base, content: "낭독회에 오겠다고 약속했다", importance: 7, sourceEventId: "p", recallConditions: ["낭독회", "약속"] });
    r = addMemory(r, { ...base, content: "교사라고 했다", importance: 5, sourceEventId: "f", recallConditions: ["job"] });
    const top = recall(r, { text: "낭독회 언제예요?", tags: [], now: 2000 }, 1);
    expect(top[0].content).toContain("낭독회");
  });
});

const ok = {
  dialogue: "그 시집이요? 비 오는 날 잘 나가요.",
  expression: "happy",
  gesture: "nod",
  emotion: "pleased",
  memoryCandidates: [],
  relationshipChangeProposal: { attraction: 1, trust: 0, intimacy: 1, excitement: 0, conflict: 0, reason: "책" },
  eventSuggestion: null,
};
const ctx = { playerText: "저는 시집을 좋아해요", detectedIntents: ["book_talk"], allowedEvents: ["offer_more_tea"], stage: "stranger" as const };

describe("AI 응답 검증기", () => {
  it("JSON이 아니거나 스키마가 틀리면 거부한다", () => {
    expect(() => validateAIResponse("안녕하세요", ctx)).toThrow(ValidationError);
    expect(() => validateAIResponse({ dialogue: "x" }, ctx)).toThrow(ValidationError);
  });
  it("코드 블록으로 감싼 JSON도 읽는다", () => {
    expect(validateAIResponse("```json\n" + JSON.stringify(ok) + "\n```", ctx).dialogue).toBe(ok.dialogue);
  });
  it("허용되지 않은 표정·동작은 기본값으로, 큰 수치 제안은 ±3으로 제한한다", () => {
    const v = validateAIResponse({ ...ok, expression: "crying", gesture: "kiss", relationshipChangeProposal: { ...ok.relationshipChangeProposal, attraction: 30, conflict: -20 } }, ctx);
    expect(v.expression).toBe("neutral");
    expect(v.gesture).toBe("idle");
    expect(v.relationshipChangeProposal.attraction).toBe(3);
    expect(v.relationshipChangeProposal.conflict).toBe(-3);
    expect(v.corrections.length).toBeGreaterThan(0);
  });
  it("플레이어가 말하지 않은 기억 후보는 버린다", () => {
    const v = validateAIResponse(
      {
        ...ok,
        memoryCandidates: [
          { content: "시집을 좋아한다", importance: 4, emotionalValence: 0.3, evidence: "시집을 좋아해요", tags: ["시집"] },
          { content: "생일이 5월이다", importance: 6, emotionalValence: 0.2, evidence: "생일은 5월", tags: [] },
        ],
      },
      ctx,
    );
    expect(v.memoryCandidates).toHaveLength(1);
    expect(v.memoryCandidates[0].content).toBe("시집을 좋아한다");
  });
  it("지문을 지우고, 인물이 AI라고 밝히면 거부한다", () => {
    expect(validateAIResponse({ ...ok, dialogue: "(웃으며) *고개를 끄덕인다* 좋아요." }, ctx).dialogue).toBe("좋아요.");
    expect(() => validateAIResponse({ ...ok, dialogue: "저는 AI 언어 모델이라서요." }, ctx)).toThrow(ValidationError);
  });
});
