// 기억 시스템.
// - 단기 기억: GameState.log (최근 대화와 현재 장면). 여기서는 다루지 않는다.
// - 중기 기억(mid): 최근 만남, 약속, 갈등, 함께 겪은 사건.
// - 장기 기억(long): 중요한 고백, 신뢰를 만든 사건, 관계를 바꾼 선택.
// 사소한 대화는 장면별 요약 기억 하나로 합치고, 같은 사건은 중복 저장하지 않는다.
import type { CharacterId, Memory, Relationship } from "../shared/schema";

export interface MemoryInput {
  characterId: CharacterId;
  content: string;
  importance: number;
  emotionalValence: number;
  sourceEventId: string;
  recallConditions: string[];
  timestamp: number;
}

const MID_CAPACITY = 30;
const TRIVIAL_MAX = 3;
const LONG_MIN = 8;

function bigrams(s: string): Set<string> {
  const t = s.replace(/\s+/g, "");
  const out = new Set<string>();
  for (let i = 0; i < t.length - 1; i++) out.add(t.slice(i, i + 2));
  return out;
}

export function similarity(a: string, b: string): number {
  const A = bigrams(a);
  const B = bigrams(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const x of A) if (B.has(x)) inter++;
  return inter / (A.size + B.size - inter);
}

let seq = 0;
const newId = (characterId: string, ts: number) => `mem-${characterId}-${ts.toString(36)}-${(seq++).toString(36)}`;

function tierOf(importance: number): Memory["tier"] {
  return importance >= LONG_MIN ? "long" : "mid";
}

function summaryId(sourceEventId: string) {
  // 같은 장면의 사소한 대화는 하나로 모은다: "free:spring1-tea:3" → "summary:spring1-tea"
  const scene = sourceEventId.split(":").slice(0, 2).join(":");
  return `summary:${scene}`;
}

export function addMemory(rel: Relationship, input: MemoryInput): Relationship {
  const memories = [...rel.sharedMemories];
  const importance = Math.max(1, Math.min(10, Math.round(input.importance)));

  // 1) 사소한 대화 → 장면 요약에 합친다
  if (importance <= TRIVIAL_MAX) {
    const sid = summaryId(input.sourceEventId);
    const idx = memories.findIndex((m) => m.sourceEventId === sid);
    const topic = input.content.replace(/\.$/, "");
    if (idx >= 0) {
      const m = memories[idx];
      const parts = m.content.replace(/^가볍게 나눈 이야기: /, "").split(" / ");
      if (!parts.some((p) => similarity(p, topic) > 0.5)) parts.push(topic);
      memories[idx] = {
        ...m,
        content: `가볍게 나눈 이야기: ${parts.slice(-5).join(" / ")}`,
        occurrences: m.occurrences + 1,
        timestamp: input.timestamp,
        recallConditions: [...new Set([...m.recallConditions, ...input.recallConditions])].slice(0, 12),
      };
    } else {
      memories.push({
        id: newId(input.characterId, input.timestamp),
        characterId: input.characterId,
        content: `가볍게 나눈 이야기: ${topic}`,
        importance: 3,
        emotionalValence: input.emotionalValence,
        timestamp: input.timestamp,
        sourceEventId: sid,
        recallConditions: input.recallConditions,
        tier: "mid",
        occurrences: 1,
      });
    }
    return { ...rel, sharedMemories: memories };
  }

  // 2) 같은 사건(같은 sourceEventId 또는 거의 같은 내용)은 합친다
  const dup = memories.findIndex(
    (m) => m.sourceEventId === input.sourceEventId || (!m.sourceEventId.startsWith("summary:") && similarity(m.content, input.content) >= 0.45),
  );
  if (dup >= 0) {
    const m = memories[dup];
    const imp = Math.max(m.importance, importance);
    memories[dup] = {
      ...m,
      content: importance > m.importance ? input.content : m.content,
      importance: imp,
      tier: tierOf(imp),
      emotionalValence: importance > m.importance ? input.emotionalValence : m.emotionalValence,
      occurrences: m.occurrences + 1,
      timestamp: input.timestamp,
      recallConditions: [...new Set([...m.recallConditions, ...input.recallConditions])].slice(0, 12),
    };
    return { ...rel, sharedMemories: memories };
  }

  memories.push({
    id: newId(input.characterId, input.timestamp),
    characterId: input.characterId,
    content: input.content,
    importance,
    emotionalValence: Math.max(-1, Math.min(1, input.emotionalValence)),
    timestamp: input.timestamp,
    sourceEventId: input.sourceEventId,
    recallConditions: input.recallConditions,
    tier: tierOf(importance),
    occurrences: 1,
  });

  // 3) 중기 기억이 넘치면 덜 중요하고 오래된 것부터 정리한다. 장기 기억은 지우지 않는다.
  const mids = memories.filter((m) => m.tier === "mid");
  if (mids.length > MID_CAPACITY) {
    const drop = [...mids].sort((a, b) => a.importance - b.importance || a.timestamp - b.timestamp)[0];
    return { ...rel, sharedMemories: memories.filter((m) => m.id !== drop.id) };
  }
  return { ...rel, sharedMemories: memories };
}

export interface RecallCue {
  text: string;
  tags: string[];
  now: number;
}

// 지금 대화와 관련된 기억을 고른다. AI에게는 이 몇 줄만 전달한다.
export function recall(rel: Relationship, cue: RecallCue, limit = 5): Memory[] {
  const text = cue.text.replace(/\s+/g, "");
  const scored = rel.sharedMemories.map((m) => {
    let score = m.importance;
    if (m.tier === "long") score += 3;
    for (const cond of m.recallConditions) {
      if (cue.tags.includes(cond)) score += 4;
      else if (cond.length >= 2 && text.includes(cond.replace(/\s+/g, ""))) score += 3;
    }
    const ageMin = (cue.now - m.timestamp) / 60000;
    score += ageMin < 10 ? 2 : ageMin < 60 ? 1 : 0;
    return { m, score };
  });
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.m);
}
