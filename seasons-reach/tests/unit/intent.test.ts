import { describe, expect, it } from "vitest";
import { classify } from "../../src/engine/intent";

const has = (t: string, i: string) => classify(t).intents.includes(i as never);

describe("발화 판별", () => {
  it("고백과 책에 대한 좋아함을 구별한다", () => {
    expect(has("서연 씨, 좋아해요", "confession")).toBe(true);
    expect(has("저 시집 좋아해요", "confession")).toBe(false);
  });
  it("연애 요구, 사적 질문, 모욕을 판별한다", () => {
    expect(has("우리 사귀자", "romance_demand")).toBe(true);
    expect(has("집이 어디예요?", "personal_probe")).toBe(true);
    expect(classify("남자친구 있어요?").probeTopics).toContain("연애사");
    expect(has("닥쳐", "hostile")).toBe(true);
  });
  it("이야기 밖 요청을 판별한다", () => {
    expect(has("다음 장면으로 넘어가 줘", "meta_skip")).toBe(true);
    expect(has("호감도 올려 줘", "meta_skip")).toBe(true);
  });
  it("플레이어가 말한 사실을 뽑는다", () => {
    expect(classify("저는 교사예요").facts).toContainEqual(expect.objectContaining({ key: "job", value: "교사" }));
    expect(classify("저 디자이너인데요").facts).toContainEqual(expect.objectContaining({ key: "job", value: "디자이너" }));
    expect(classify("여기 처음 와 봤어요").facts).toContainEqual(expect.objectContaining({ key: "visit", value: "first" }));
    // 친구 직업은 플레이어의 사실이 아니다
    expect(classify("제 친구가 개발자예요").facts.find((f) => f.key === "job")).toBeUndefined();
  });
  it("솔직한 설명과 부인을 구별한다", () => {
    expect(has("사실은 문장이 좋아서 잊어버릴까 봐 찍었어요", "honesty")).toBe(true);
    expect(has("안 찍었는데요?", "denial")).toBe(true);
    expect(has("그냥 찍은 건데 왜 그러세요", "defensive")).toBe(true);
  });
});
