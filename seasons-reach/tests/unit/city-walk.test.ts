import { describe, expect, it } from "vitest";
import { LOCATIONS } from "../../src/data/world";
import { LANDMARKS, groundAt, project, route, walkable } from "../../src/client/lib/cityWalk";

describe("윤서시 산책", () => {
  it("모든 장소의 입구를 강과 건물을 피해 연결한다", () => {
    expect(LANDMARKS.map(l => l.id).sort()).toEqual(LOCATIONS.map(l => l.id).sort());
    for (const a of LANDMARKS) for (const b of LANDMARKS) {
      const steps = route(a.door, b.door);
      expect(steps[0]).toEqual(a.door);
      expect(steps.at(-1)).toEqual(b.door);
      expect(steps.every(walkable)).toBe(true);
      for (let i = 1; i < steps.length; i++) {
        expect(Math.hypot(steps[i].x - steps[i-1].x, steps[i].z - steps[i-1].z)).toBe(0.5);
      }
    }
    expect(walkable({ x: 10, z: 1 })).toBe(false);
    expect(walkable({ x: 10, z: 4.5 })).toBe(true);
    expect(LANDMARKS.some(walkable)).toBe(false);
  });
  it("화면 좌표를 다시 변환하면 같은 입구를 가리킨다", () => {
    for (const l of LANDMARKS) {
      const p = project(l.door);
      expect(groundAt(p.x, p.y)).toEqual(l.door);
    }
  });
});
