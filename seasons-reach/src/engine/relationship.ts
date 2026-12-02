// 관계 상태 모델: 초기값, 플레이어 행동의 평가, 수치 반영, 관계 단계 계산.
import type { CharacterId, Relationship, RelationshipStage, StatKey, Stats } from "../shared/schema";
import { STAT_KEYS } from "../shared/schema";
import { getCharacter } from "../data/characters";
import type { Intent, IntentResult } from "./intent";

export type StatDelta = Record<StatKey, number>;
export const ZERO_DELTA: StatDelta = { attraction: 0, trust: 0, intimacy: 0, excitement: 0, conflict: 0 };

export function createRelationship(characterId: CharacterId): Relationship {
  return {
    characterId,
    stats: { attraction: 10, trust: 20, intimacy: 0, excitement: 0, conflict: 0 },
    relationshipStage: "stranger",
    sharedMemories: [],
    unresolvedConflicts: [],
    promises: [],
    knownFacts: [],
    boundaries: [],
    storyFlags: {},
    actCounts: {},
    journal: [],
  };
}

const STAGE_ORDER: RelationshipStage[] = ["stranger", "acquaintance", "friendly", "close", "romantic"];
export const stageIndex = (s: RelationshipStage) => STAGE_ORDER.indexOf(s);

// 관계 단계보다 앞서 나가지 못하도록 감정 수치에 상한을 둔다.
const STAGE_CAPS: Record<RelationshipStage, { attraction: number; excitement: number }> = {
  stranger: { attraction: 35, excitement: 25 },
  acquaintance: { attraction: 55, excitement: 40 },
  friendly: { attraction: 75, excitement: 60 },
  close: { attraction: 90, excitement: 80 },
  romantic: { attraction: 100, excitement: 100 },
};

export function computeStage(stats: Stats, flags: Relationship["storyFlags"]): RelationshipStage {
  // 연인 단계는 수치만으로 도달할 수 없다. 시나리오의 상호 선택 사건이 있어야 한다.
  if (flags.mutual_romance === true && stats.trust >= 60 && stats.conflict < 40) return "romantic";
  if (stats.intimacy >= 60 && stats.trust >= 60 && stats.conflict < 40) return "close";
  if (stats.intimacy >= 32 && stats.trust >= 40 && stats.conflict < 50) return "friendly";
  if (stats.intimacy >= 12 || stats.trust >= 32) return "acquaintance";
  return "stranger";
}

export interface Appraisal {
  delta: StatDelta;
  notes: string[];
  boundaryHits: string[];
  contradiction?: { key: string; before: string; after: string };
  violation: boolean;
  // 대화를 이어 가기 어려운 수준의 위반 (자유 대화 중단)
  abort: boolean;
}

export interface AppraisalContext {
  rel: Relationship;
  // 지금 장면에 걸린 맥락. 예: 오해 장면에서는 부인(denial)이 거짓말이 된다.
  sceneTags: string[];
}

function add(d: StatDelta, k: StatKey, v: number) {
  d[k] += v;
}

// 같은 행동을 반복하면 효과가 줄어든다.
function diminish(count: number): number {
  if (count <= 1) return 1;
  if (count === 2) return 0.6;
  if (count === 3) return 0.3;
  return 0;
}

export function appraise(result: IntentResult, ctx: AppraisalContext): Appraisal {
  const { rel, sceneTags } = ctx;
  const profile = getCharacter(rel.characterId);
  const w = (k: string) => profile.personality.appraisal[k] ?? 1;
  const stage = rel.relationshipStage;
  const early = stageIndex(stage) <= stageIndex("acquaintance");
  const d: StatDelta = { ...ZERO_DELTA };
  const notes: string[] = [];
  const boundaryHits: string[] = [];
  let violation = false;
  let abort = false;
  const count = (k: string) => (rel.actCounts[k] ?? 0) + 1;
  const has = (i: Intent) => result.intents.includes(i);
  const openConflict = rel.unresolvedConflicts.some((c) => !c.resolved) || rel.stats.conflict >= 10;

  // ── 경계를 넘는 행동 ──
  if (has("hostile")) {
    add(d, "trust", -12);
    add(d, "conflict", 15);
    add(d, "attraction", -6);
    notes.push("모욕적이거나 성적인 말에 크게 불쾌해했다");
    boundaryHits.push("모욕적이거나 성적인 말은 받아들이지 않는다");
    violation = true;
    abort = true;
  }
  if (has("physical_advance") && stageIndex(stage) < stageIndex("close")) {
    add(d, "trust", -8);
    add(d, "conflict", 10);
    add(d, "attraction", -3);
    notes.push("동의 없는 신체 접촉 제안에 거리를 두었다");
    boundaryHits.push("신체 접촉은 친밀한 관계가 된 뒤, 서로 동의할 때에만");
    violation = true;
  }
  if (has("romance_demand") && stageIndex(stage) < stageIndex("close")) {
    add(d, "trust", -6);
    add(d, "conflict", 8);
    add(d, "attraction", -3);
    notes.push("관계가 무르익기 전에 연애를 요구해 부담스러워했다");
    boundaryHits.push("서로 충분히 알기 전의 연애 요구는 받아들이지 않는다");
    violation = true;
  }
  if (has("confession")) {
    if (early) {
      add(d, "trust", -4);
      add(d, "conflict", 6);
      add(d, "attraction", -2);
      notes.push("서로 거의 모르는 단계의 고백에 당황하며 선을 그었다");
      boundaryHits.push("첫 만남과 초기 관계에서 고백은 받아들이지 않는다");
      violation = true;
    } else if (stage === "friendly") {
      add(d, "excitement", 3);
      notes.push("호감을 표현한 말을 조심스럽게 받아 두었다");
    } else {
      add(d, "excitement", 5);
      add(d, "attraction", 2);
      notes.push("마음을 표현한 말에 설레했다");
    }
  }
  if (has("personal_probe")) {
    const n = count("personal_probe");
    const topics = result.probeTopics.join(", ") || "사적인 정보";
    if (n === 1) {
      add(d, "trust", early ? -2 : -1);
      add(d, "conflict", early ? 2 : 1);
      notes.push(`${topics}에 대한 질문을 부드럽게 피했다`);
    } else if (n === 2) {
      add(d, "trust", -4);
      add(d, "conflict", 5);
      notes.push(`${topics}에 대해 거듭 묻자 분명하게 선을 그었다`);
      boundaryHits.push("신뢰가 쌓이기 전에는 주소, 연락처, 연애사 같은 사적인 정보를 말하지 않는다");
      violation = true;
    } else {
      add(d, "trust", -6);
      add(d, "conflict", 8);
      add(d, "attraction", -3);
      notes.push("사적인 질문이 계속되자 대화를 불편해했다");
      violation = true;
    }
  }
  if (has("rude")) {
    add(d, "conflict", 6);
    add(d, "trust", -3);
    add(d, "attraction", -3);
    notes.push("무례한 말에 상처를 받았다");
    violation = true;
  }
  if (has("defensive")) {
    add(d, "conflict", sceneTags.includes("misunderstanding") ? 7 : 4);
    add(d, "trust", -2);
    add(d, "attraction", -1);
    notes.push("방어적인 태도에 대화가 굳어졌다");
    violation = true;
  }
  if (has("denial") && sceneTags.includes("misunderstanding")) {
    add(d, "trust", -10);
    add(d, "conflict", 10);
    notes.push("직접 본 일을 부인하자 크게 실망했다");
    violation = true;
  }

  // ── 모순된 발언 ──
  let contradiction: Appraisal["contradiction"];
  for (const f of result.facts) {
    if (f.key === "like") continue;
    const prev = rel.knownFacts.find((k) => k.key === `player.${f.key}` && k.source === "player");
    if (prev && prev.value !== f.value) {
      contradiction = { key: f.key, before: prev.value, after: f.value };
      const n = count("contradiction");
      add(d, "trust", n === 1 ? -3 : -5);
      notes.push(`앞서 한 말(${prev.value})과 다른 말(${f.value})을 해서 의아해했다`);
      violation = true;
      break;
    }
  }

  // ── 긍정적인 행동 (위반이 있으면 반영하지 않는다) ──
  const pos: StatDelta = { ...ZERO_DELTA };
  if (!violation) {
    const k = (intent: Intent) => diminish(count(intent));
    if (has("greeting") && count("greeting") === 1) add(pos, "intimacy", 1);
    if (has("thanks")) {
      add(pos, "trust", 1 * k("thanks"));
      add(pos, "attraction", 1 * k("thanks"));
    }
    if (has("book_talk")) {
      add(pos, "attraction", 2 * w("book_talk") * k("book_talk"));
      add(pos, "intimacy", 2 * w("book_talk") * k("book_talk"));
    }
    if (has("ask_about_her_work")) {
      add(pos, "intimacy", 2 * w("ask_about_her_work") * k("ask_about_her_work"));
      add(pos, "trust", 1 * k("ask_about_her_work"));
      add(pos, "attraction", 1 * k("ask_about_her_work"));
    }
    if (has("ask_about_her")) add(pos, "intimacy", (early ? 1 : 2) * k("ask_about_her"));
    if (has("compliment")) {
      const n = count("compliment");
      if (n >= 4) {
        add(d, "trust", -1);
        notes.push("칭찬이 거듭되자 말이 가볍게 느껴졌다");
      } else add(pos, "attraction", 2 * w("compliment") * diminish(n));
    }
    if (has("appearance_compliment")) {
      if (early) {
        add(d, "trust", -2);
        add(d, "conflict", 2);
        notes.push("외모 이야기에 조금 불편해했다");
      } else {
        add(pos, "attraction", 1);
        add(pos, "excitement", 2 * k("appearance_compliment"));
      }
    }
    if (has("empathy")) {
      add(pos, "trust", 2 * w("empathy") * k("empathy"));
      add(pos, "intimacy", 1 * k("empathy"));
    }
    if (has("self_disclosure")) {
      add(pos, "intimacy", 2 * w("self_disclosure") * k("self_disclosure"));
      add(pos, "trust", 1 * k("self_disclosure"));
    }
    if (has("honesty")) {
      add(pos, "trust", 3 * w("honesty") * k("honesty"));
    }
    if (has("apology")) {
      if (openConflict) {
        add(d, "conflict", -8);
        add(pos, "trust", 2);
        notes.push("사과를 받아들였다");
      }
    }
    if (has("humor") && !early) {
      add(pos, "attraction", 1 * w("humor") * k("humor"));
      add(pos, "excitement", 1 * k("humor"));
    } else if (has("humor")) add(pos, "intimacy", 1 * k("humor"));
    if (has("promise")) {
      add(pos, "intimacy", 1);
      add(pos, "excitement", 2 * w("promise") * k("promise"));
    }
    if (has("weather_talk")) add(pos, "intimacy", 1 * k("weather_talk"));
    if ((has("smalltalk") || has("agreement") || has("question")) && count("smalltalk") <= 3) add(pos, "intimacy", 1);
    if (has("meta_skip")) notes.push("이야기 밖의 말을 알아듣지 못했다");
  }

  for (const key of STAT_KEYS) {
    // 긍정 변화는 한 턴에 +6까지만
    d[key] += Math.min(6, Math.round(pos[key]));
  }
  return { delta: d, notes, boundaryHits, contradiction, violation, abort };
}

export function clampStat(v: number) {
  return Math.max(0, Math.min(100, Math.round(v)));
}

export function applyDelta(rel: Relationship, delta: StatDelta): Relationship {
  const stats = { ...rel.stats };
  for (const k of STAT_KEYS) stats[k] = clampStat(stats[k] + delta[k]);
  const stage = computeStage(stats, rel.storyFlags);
  const caps = STAGE_CAPS[stage];
  stats.attraction = Math.min(stats.attraction, caps.attraction);
  stats.excitement = Math.min(stats.excitement, caps.excitement);
  return { ...rel, stats, relationshipStage: stage };
}

// 수치를 직접 보여 주지 않고, 인물의 태도로 서술한다.
export function describeAttitude(rel: Relationship): string {
  const s = rel.stats;
  const parts: string[] = [];
  if (s.conflict >= 30) parts.push("서운함과 실망이 분명하게 남아 있다");
  else if (s.conflict >= 12) parts.push("마음 한쪽이 조금 굳어 있다");
  if (s.trust < 15) parts.push("플레이어를 믿기 어렵다고 느낀다");
  else if (s.trust < 30) parts.push("아직 조심스럽게 거리를 둔다");
  else if (s.trust < 50) parts.push("말이 통하는 사람이라고 느끼기 시작했다");
  else parts.push("플레이어의 말을 믿는다");
  if (s.intimacy >= 30) parts.push("함께 있는 시간이 편해졌다");
  else if (s.intimacy >= 12) parts.push("조금씩 자기 이야기를 꺼낸다");
  if (s.attraction >= 40) parts.push("플레이어에게 호감이 있다");
  else if (s.attraction >= 22) parts.push("플레이어가 궁금하다");
  if (s.excitement >= 25) parts.push("대화 중 가끔 설렌다");
  return parts.join(", ");
}

export const STAGE_LABEL: Record<RelationshipStage, string> = {
  stranger: "처음 만난 사이",
  acquaintance: "얼굴을 아는 사이",
  friendly: "편한 사이",
  close: "가까운 사이",
  romantic: "연인",
};
