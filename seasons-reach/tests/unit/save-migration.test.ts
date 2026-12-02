// save-systems 스킬의 검사: 배포한 버전마다 실제 저장 하나를 고정해 두고 이전 경로로 읽는다.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CorruptSaveError, migrateSave, NewerSaveError } from "../../src/engine/saveMigration";
import { SAVE_VERSION } from "../../src/engine/state";
import { finishFreeTurn, localReply, startFreeTurn } from "../../src/engine/controller";
import { sc } from "./helpers";

const v1 = JSON.parse(readFileSync(new URL("../fixtures/save-v1.json", import.meta.url), "utf8"));

describe("저장 버전 이전", () => {
  it("v1 저장을 현재 버전으로 이전하고, 이전한 저장으로 이어서 플레이한다", () => {
    const g = migrateSave(v1);
    expect(g.version).toBe(SAVE_VERSION);
    expect(g.episodeId).toBe("spring-1");
    expect(g.relationships.seoyeon.promises.find((p) => p.id === "promise-reading-club")?.status).toBe("pending");
    const st = startFreeTurn(g, sc, "아까 제가 뭐라고 약속했는지 기억해요?");
    const next = finishFreeTurn(st, sc, localReply(st.request), "local");
    expect(next.log.at(-1)?.text).toContain("목요일 저녁 낭독회");
  });
  it("원본을 바꾸지 않는다", () => {
    migrateSave(v1);
    expect(v1.version).toBe(1);
    expect(v1.episodeId).toBeUndefined();
  });
  it("더 새 버전의 저장은 거부한다", () => {
    expect(() => migrateSave({ ...v1, version: SAVE_VERSION + 1 })).toThrow(NewerSaveError);
  });
  it("깨진 저장과 없는 장면은 거부한다", () => {
    expect(() => migrateSave(null)).toThrow(CorruptSaveError);
    expect(() => migrateSave("{\"version\": 2, \"pla")).toThrow(CorruptSaveError);
    expect(() => migrateSave({ ...v1, nodeId: "no-such-node" })).toThrow(CorruptSaveError);
    expect(() => migrateSave({ ...v1, relationships: { seoyeon: { stats: { trust: 500 } } } })).toThrow(CorruptSaveError);
  });
});
