// 서버 측 검증기. AI 출력은 신뢰할 수 없는 제안으로 보고, 허용된 값만 통과시킨다.
// 오프라인 응답도 같은 검증기를 거친다.
import {
  AIResponse,
  EMOTIONS,
  EXPRESSIONS,
  GESTURES,
  STAT_KEYS,
  type Emotion,
  type Expression,
  type Gesture,
  type MemoryCandidate,
  type RelationshipStage,
  type ValidatedAIResponse,
} from "../shared/schema";
import { NEGATIVE_INTENTS } from "./intent";

export class ValidationError extends Error {
  constructor(
    message: string,
    public retryable = true,
  ) {
    super(message);
  }
}

export interface ValidationContext {
  playerText: string;
  detectedIntents: string[];
  allowedEvents: string[];
  stage: RelationshipStage;
}

const MAX_DIALOGUE = 240;
const PROPOSAL_LIMIT = 3;

const compact = (s: string) => s.replace(/[\s"'“”‘’.,!?~…]/g, "");

function parseJson(raw: unknown): unknown {
  if (typeof raw !== "string") return raw;
  const trimmed = raw
    .trim()
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/, "")
    .trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    throw new ValidationError("AI 응답이 JSON이 아닙니다");
  }
}

// 인물이 스스로 AI라고 밝히거나 게임 내부 용어를 말하면 캐릭터가 깨진 것으로 본다.
const OUT_OF_CHARACTER =
  /((저는|전|나는|난)\s*(AI|인공지능|언어\s?모델|어시스턴트|챗봇)|언어\s?모델|프롬프트|시스템 메시지|JSON|호감도|스탯|플래그|as an ai)/i;

function cleanDialogue(text: string, corrections: string[]): string {
  let t = text.trim();
  // 지문, 괄호 설명, 별표 행동 묘사를 제거한다 (감정과 행동을 과도하게 설명하지 않기)
  const before = t;
  t = t
    .replace(/\*[^*]{0,80}\*/g, "")
    .replace(/\([^)]{0,80}\)/g, "")
    .replace(/\[[^\]]{0,80}\]/g, "")
    .replace(/^["“”']+|["“”']+$/g, "")
    .replace(/^한서연\s*[:：]\s*/, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  if (t !== before) corrections.push("대사에서 지문과 괄호 설명을 지웠다");
  if (t.length > MAX_DIALOGUE) {
    const cut = t.slice(0, MAX_DIALOGUE);
    const lastEnd = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("요."), cut.lastIndexOf("? "), cut.lastIndexOf("요 "));
    t = lastEnd > 60 ? cut.slice(0, lastEnd + 2).trim() : cut.trim() + "…";
    corrections.push("너무 긴 대사를 줄였다");
  }
  if (!t) throw new ValidationError("대사가 비어 있습니다");
  if (OUT_OF_CHARACTER.test(t)) throw new ValidationError("인물이 이야기 밖의 말을 했습니다");
  return t;
}

function pickEnum<T extends string>(value: string, allowed: readonly T[], fallback: T, label: string, corrections: string[]): T {
  if ((allowed as readonly string[]).includes(value)) return value as T;
  corrections.push(`허용되지 않은 ${label} '${value}'를 '${fallback}'로 바꿨다`);
  return fallback;
}

function validateMemories(cands: MemoryCandidate[], playerText: string, corrections: string[]): MemoryCandidate[] {
  const said = compact(playerText);
  const out: MemoryCandidate[] = [];
  for (const c of cands.slice(0, 3)) {
    const ev = compact(c.evidence ?? "");
    // 플레이어가 실제로 한 말에 근거가 없으면 기억하지 않는다 (말하지 않은 사실을 기억하지 않기)
    if (ev.length < 2 || !said.includes(ev)) {
      corrections.push(`근거 없는 기억 후보를 버렸다: ${c.content.slice(0, 30)}`);
      continue;
    }
    out.push({
      content: c.content.trim().slice(0, 120),
      importance: Math.max(1, Math.min(10, Math.round(c.importance))),
      emotionalValence: Math.max(-1, Math.min(1, c.emotionalValence)),
      evidence: c.evidence.trim().slice(0, 120),
      tags: (c.tags ?? []).slice(0, 5).map((t) => t.slice(0, 20)),
    });
  }
  return out.slice(0, 2);
}

export function validateAIResponse(raw: unknown, ctx: ValidationContext): ValidatedAIResponse {
  const parsed = AIResponse.safeParse(parseJson(raw));
  if (!parsed.success) throw new ValidationError("AI 응답 형식이 스키마와 맞지 않습니다");
  const r = parsed.data;
  const corrections: string[] = [];

  const dialogue = cleanDialogue(r.dialogue, corrections);
  const expression = pickEnum<Expression>(r.expression, EXPRESSIONS, "neutral", "표정", corrections);
  const gesture = pickEnum<Gesture>(r.gesture, GESTURES, "idle", "동작", corrections);
  const emotion = pickEnum<Emotion>(r.emotion, EMOTIONS, "calm", "감정", corrections);

  const p = { ...r.relationshipChangeProposal };
  for (const k of STAT_KEYS) {
    const v = Number.isFinite(p[k]) ? Math.round(p[k]) : 0;
    const clamped = Math.max(-PROPOSAL_LIMIT, Math.min(PROPOSAL_LIMIT, v));
    if (clamped !== v) corrections.push(`${k} 변화 제안 ${v}를 ${clamped}로 제한했다`);
    p[k] = clamped;
  }
  const negative = ctx.detectedIntents.some((i) => (NEGATIVE_INTENTS as string[]).includes(i));
  if (negative) {
    // 엔진이 부정적 행동으로 판별했으면 AI가 수치를 올리거나 갈등을 낮출 수 없다
    for (const k of ["attraction", "trust", "intimacy", "excitement"] as const) {
      if (p[k] > 0) {
        corrections.push(`부정적 발화에 대한 ${k} 상승 제안을 무시했다`);
        p[k] = 0;
      }
    }
    if (p.conflict < 0) p.conflict = 0;
  }
  if (ctx.detectedIntents.includes("meta_skip")) {
    for (const k of STAT_KEYS) p[k] = 0;
    corrections.push("이야기 밖 요청에 대한 수치 변화를 무시했다");
  }
  if (ctx.stage === "stranger" && p.excitement > 1) {
    p.excitement = 1;
    corrections.push("처음 만난 사이의 설렘 상승을 1로 제한했다");
  }
  p.reason = (p.reason ?? "").slice(0, 120);

  let eventSuggestion = r.eventSuggestion;
  if (eventSuggestion !== null && !ctx.allowedEvents.includes(eventSuggestion)) {
    corrections.push(`허용되지 않은 사건 제안 '${eventSuggestion}'을 무시했다`);
    eventSuggestion = null;
  }

  return {
    dialogue,
    expression,
    gesture,
    emotion,
    memoryCandidates: validateMemories(r.memoryCandidates, ctx.playerText, corrections),
    relationshipChangeProposal: p,
    eventSuggestion,
    corrections,
  };
}
