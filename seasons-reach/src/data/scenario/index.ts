import type { Scenario } from "../../engine/scenario";
import { seoyeonSpring1 } from "./seoyeon-spring-1";

export const SCENARIOS: Record<string, Scenario> = { [seoyeonSpring1.id]: seoyeonSpring1 };

export function getScenario(id: string): Scenario {
  const sc = SCENARIOS[id];
  if (!sc) throw new Error(`시나리오가 없습니다: ${id}`);
  return sc;
}
