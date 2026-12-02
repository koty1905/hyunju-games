// 인물들의 일상은 플레이어와 무관하게 게임 시계에 따라 흘러간다.
import type { CharacterProfile } from "../data/characters";
import type { WorldClock } from "../data/world";

export interface Whereabouts {
  locationId: string | null;
  activity: string;
}

export function whereIs(c: CharacterProfile, clock: Pick<WorldClock, "weekday" | "hour">): Whereabouts {
  // 겹치는 일정은 나중에 적힌 것(더 구체적인 일정)이 우선한다
  const slots = c.life.schedule.filter((s) => s.days.includes(clock.weekday) && clock.hour >= s.from && clock.hour < s.to);
  const hit = slots.at(-1);
  if (hit) return { locationId: hit.locationId, activity: hit.activity };
  if (clock.hour >= 23 || clock.hour < 7) return { locationId: null, activity: "잠들어 있다" };
  return { locationId: null, activity: "개인 일정 중" };
}
