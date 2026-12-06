import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { DAILY_MOMENTS } from "../../src/data/daily";
import { CHARACTER_IDS, EXPRESSIONS } from "../../src/shared/schema";
import { charUrl, illustrationUrl, portraitUrl, stageIllustration } from "../../src/client/lib/assets";

describe("상황별 일러스트", () => {
  it("갈등·슬픔을 웃는 추천 자세로 덮지 않는다", () => {
    for (const e of ["angry", "sad", "worried", "surprised"] as const) {
      expect(portraitUrl("seoyeon", e, "bookstore_evening")).toBe(charUrl("seoyeon", e));
      expect(portraitUrl("seoyeon", e, "street_night")).toBe(charUrl("seoyeon", e));
    }
    expect(portraitUrl("seoyeon", "happy", "bookstore_evening")).toBe(illustrationUrl("seoyeon-recommend"));
    expect(portraitUrl("seoyeon", "shy", "street_night")).toBe(illustrationUrl("seoyeon-rain"));
  });
  it("빈 의자 장면에는 따뜻한 낭독회 CG를 표시하지 않는다", () => {
    expect(stageIllustration({ character: "seoyeon", background: "bookstore_reading", music: "empty" })).toBeNull();
    expect(stageIllustration({ character: "seoyeon", background: "bookstore_reading", music: null })).toBeNull();
    expect(stageIllustration({ character: "seoyeon", background: "bookstore_reading", music: "reading" })).toBe(illustrationUrl("seoyeon-reading"));
  });
  it("본편의 표정 8종과 일상 장면의 파일이 모두 있다", () => {
    for (const e of EXPRESSIONS) expect(existsSync(`public${charUrl("seoyeon", e)}`)).toBe(true);
    const ids = DAILY_MOMENTS.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of CHARACTER_IDS) {
      const moments = DAILY_MOMENTS.filter((m) => m.character === id);
      expect(moments).toHaveLength(4);
      expect(moments.filter((m) => m.kind === "scene")).toHaveLength(1);
      for (const m of moments) {
        expect(existsSync(`public${illustrationUrl(m.art)}`)).toBe(true);
        expect(existsSync(`public/assets/backgrounds/${m.background}.svg`)).toBe(true);
        expect(m.lines.length).toBeGreaterThan(1);
        expect(m.choices.length).toBe(2);
        expect(m.choices.every((c) => c.reply.length > 0)).toBe(true);
      }
    }
  });
});
