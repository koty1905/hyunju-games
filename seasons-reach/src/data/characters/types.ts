import type { CharacterId, RelationshipStage } from "../../shared/schema";

export interface ScheduleSlot {
  // 0~23시 범위. 요일은 0(일)~6(토)
  days: number[];
  from: number;
  to: number;
  locationId: string;
  activity: string;
}

export interface CharacterProfile {
  id: CharacterId;
  name: string;
  age: number;
  // 1. 공개 프로필
  publicProfile: {
    occupation: string;
    oneLine: string;
    appearance: string;
    firstImpression: string;
  };
  // 2. 성격과 핵심 가치
  personality: {
    traits: string[];
    coreValues: string[];
    dislikes: string[];
    // 플레이어 행동을 이 인물이 어떻게 평가하는가 (엔진의 관계 판정 가중치)
    appraisal: Partial<Record<string, number>>;
  };
  // 3. 언어적 습관과 말투
  speech: {
    register: string;
    habits: string[];
    sampleLines: string[];
    avoid: string[];
  };
  // 4. 생활 일정과 직업
  life: {
    job: string;
    schedule: ScheduleSlot[];
  };
  // 5. 과거 경험
  past: string[];
  // 6. 공개 가능한 정보와 비밀
  disclosure: {
    publicFacts: string[];
    // 관계 단계에 따라 말할 수 있는 정보
    gated: { stage: RelationshipStage; facts: string[] }[];
    secrets: { id: string; content: string; revealCondition: string }[];
  };
  // 7. 친밀도에 따른 태도 변화
  attitudeByStage: Record<RelationshipStage, string>;
  // 8. 갈등과 화해의 방식
  conflictStyle: {
    triggers: string[];
    whenHurt: string;
    reconciliation: string;
  };
  // 9. 연애 관계의 경계
  boundaries: string[];
  // 10. 개인별 주요 사건과 엔딩
  arc: {
    keyEvents: { season: string; title: string; summary: string }[];
    endings: { id: string; title: string; condition: string }[];
  };
  palette: { primary: string; accent: string };
}
