// API 연결이 없을 때 쓰는 규칙 기반 응답기. AI와 같은 요청을 받고 같은 형식(AIResponse)을 돌려주므로
// 서버의 offline 공급자와 클라이언트의 비상 대체 흐름이 같은 코드를 쓴다.
// 판별된 의도, 관계 단계, 기억, 약속을 보고 서연의 말투로 대사를 고른다.
import type { AIResponse, DialogueRequest, Emotion, Expression, Gesture } from "../shared/schema";
import { classify } from "./intent";
import { stageIndex } from "./relationship";
import { hasBatchim } from "../shared/korean";

interface Line {
  text: string;
  expression: Expression;
  gesture: Gesture;
  emotion: Emotion;
}

const L = (text: string, expression: Expression, gesture: Gesture, emotion: Emotion): Line => ({ text, expression, gesture, emotion });

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function pick(lines: Line[], req: DialogueRequest): Line {
  const recent = new Set(req.recentTurns.filter((t) => t.speaker === "character").map((t) => t.text));
  const fresh = lines.filter((l) => !recent.has(l.text));
  const pool = fresh.length ? fresh : lines;
  return pool[hash(req.playerText + req.recentTurns.length) % pool.length];
}

const JOB_COMMENT: Record<string, string> = {
  교사: "아이들 목소리를 하루 종일 들으셨겠네요. 여기는 조용해서 다행이에요",
  선생님: "하루 종일 말을 많이 하셨겠네요. 여기선 조금 쉬셔도 돼요",
  개발자: "화면 속 글자를 하루 종일 보셨겠네요. 종이 글자는 좀 덜 피곤하실 거예요",
  프로그래머: "하루 종일 화면을 보셨겠어요. 여기 글자들은 오류가 없어요. 오타는 가끔 있지만",
  디자이너: "그럼 카드 글씨 같은 거 보면 자꾸 자간이 눈에 들어오시겠어요. 무서운데요",
  회사원: "퇴근길이셨구나. 비까지 와서 더 길게 느껴지셨겠어요",
  직장인: "퇴근길이셨구나. 비까지 와서 더 길게 느껴지셨겠어요",
  학생: "공부하다 오셨어요? 시험 기간이면 시집은 위험해요. 오래 붙잡게 되거든요",
  대학생: "윤서대 다니세요? 그 골목 분식집, 저도 가끔 가요",
  대학원생: "논문 쓰시는 중이면, 여기 오래 계시면 안 될 텐데요. 책이 자꾸 말을 걸거든요",
  간호사: "교대 근무 끝나신 거예요? 그럼 더 쉬셔야 하는데, 비가 붙잡았네요",
  기자: "그럼 문장 고치는 일을 하시는 거네요. 저도 예전에 비슷한 일을 했어요",
  작가: "작가시라고요? 음… 그럼 제 카드는 못 본 걸로 해 주세요",
  편집자: "편집자시라고요? 반가운데, 좀 무섭기도 하네요",
  공무원: "그럼 오늘 같은 날은 민원도 축축하겠네요",
  요리사: "그럼 저녁도 못 드셨겠어요. 여긴 차밖에 없는데",
  연구원: "연구하시는 분들은 책도 각주부터 보시더라고요",
  엔지니어: "그럼 이 서가 수평 맞는지 한번 봐 주세요. 늘 조금 기울어 있어서요",
  프리랜서: "그럼 퇴근 시간이 따로 없으시겠네요. 오늘은 퇴근한 걸로 해요",
};

function jobComment(job: string): string {
  const key = Object.keys(JOB_COMMENT).find((k) => job.includes(k));
  return key ? JOB_COMMENT[key] : "그 일은 잘 몰라서, 언젠가 이야기 들어 보고 싶네요";
}

const TOPIC_LINES: Record<string, Line[]> = {
  시집: [
    L("시집 좋아하세요? 비 오는 날엔 시집이 잘 나가요. 이유는 저도 몰라요. 아마 짧은 문장이 젖은 마음에 잘 붙어서겠죠.", "happy", "tilt_head", "amused"),
    L("시는 한 줄씩 아껴 읽게 되잖아요. 저는 마음에 드는 줄이 나오면 그날은 거기서 덮어요.", "neutral", "nod", "warm"),
  ],
  소설: [
    L("소설은 끝까지 가 봐야 아는 게 좋아요. 사람이랑 비슷하죠. …아, 이건 너무 책방 주인 같은 말이네요.", "shy", "small_laugh", "amused"),
    L("요즘은 짧은 단편집을 많이 권해요. 다들 마음이 바쁘니까, 한 편씩 끊어 읽을 수 있는 게 좋더라고요.", "neutral", "nod", "calm"),
  ],
  에세이: [L("에세이는 남의 하루를 빌려 사는 느낌이 있어서 좋아요. 제 하루가 좀 지루할 때 읽어요.", "happy", "tilt_head", "warm")],
  추리: [L("추리소설이요? 저는 범인을 맞힌 적이 거의 없어요. 그래서 계속 읽나 봐요.", "happy", "small_laugh", "amused")],
  SF: [L("SF 서가는 작아도 단골이 있어요. 미래 얘기를 읽으면 오늘이 조금 덜 답답하대요.", "neutral", "nod", "curious")],
  카드: [
    L("카드는 제가 직접 써요. 읽고 나서 남는 한 문장만 적어요. 길게 쓰면 책보다 제 말이 더 많아지니까요.", "shy", "look_away", "flustered"),
    L("손글씨라 삐뚤빼뚤하죠. 그래도 손으로 쓰면 그 책을 한 번 더 읽는 기분이 들어요.", "shy", "fidget", "warm"),
  ],
  비: [
    L("이 비는 금방 안 그칠 것 같아요. 예보는 아홉 시쯤 그친다던데, 예보는 늘 좀 낙관적이더라고요.", "neutral", "look_away", "calm"),
    L("저는 비 오는 날이 좋아요. 손님은 줄어도, 오시는 분들이 다 오래 머물다 가시거든요.", "happy", "tilt_head", "warm"),
  ],
  차: [L("차는 더 드릴 수 있어요. 커피는… 없어요. 서점이라서요. 핑계지만요.", "happy", "small_laugh", "amused")],
  영화: [L("윤서극장 가 보셨어요? 주말에만 여는데, 의자가 삐걱거려서 오히려 좋아요.", "happy", "tilt_head", "curious")],
};

function factValue(req: DialogueRequest, label: string): string | undefined {
  const f = req.playerFacts.find((x) => x.startsWith(`${label}: `));
  return f?.slice(label.length + 2);
}

export function offlineReply(req: DialogueRequest): AIResponse {
  const name = req.playerName || "손님";
  const stage = req.relationship.stage;
  const early = stageIndex(stage) <= 1;
  const intents = new Set(req.detectedIntents);
  const analysis = classify(req.playerText);
  const topics = analysis.topics;
  const crossed = intents.has("boundary_crossed");
  const prop = { attraction: 0, trust: 0, intimacy: 0, excitement: 0, conflict: 0, reason: "" };
  const respond = (line: Line, reason: string): AIResponse => ({
    dialogue: line.text,
    expression: line.expression,
    gesture: line.gesture,
    emotion: line.emotion,
    memoryCandidates: [],
    relationshipChangeProposal: { ...prop, reason },
    eventSuggestion: null,
  });

  // ── 경계를 넘는 말 ──
  if (intents.has("hostile")) {
    prop.conflict = 3;
    return respond(L("…그런 말은 듣고 싶지 않아요. 오늘은 여기까지 할게요. 문 닫을 시간이에요.", "angry", "step_back", "hurt"), "모욕적인 말");
  }
  if (intents.has("physical_advance") && stageIndex(stage) < 3) {
    return respond(L("아, 그건… 아니에요. 우리 아직 그런 사이 아니잖아요.", "worried", "step_back", "guarded"), "신체 접촉 제안");
  }
  if (intents.has("romance_demand") && stageIndex(stage) < 3) {
    return respond(
      pick([
        L(`${name} 씨, 저희 오늘 처음 봤어요. 사귀자는 말은… 저한테는 너무 빨라요. 그런 말은 서로 좀 더 알고 나서 해도 늦지 않아요.`, "worried", "step_back", "uneasy"),
        L("그 말은 못 들은 걸로 할게요. 저는 그렇게 시작하는 관계는 잘 몰라서요.", "worried", "look_away", "guarded"),
      ], req),
      "이른 연애 요구",
    );
  }
  if (intents.has("confession")) {
    if (early)
      return respond(
        pick([
          L(`…네? 음, 말해 주신 건 고마운데요. 저는 아직 ${name} 씨를 잘 몰라요. 오늘은 비 피하러 오신 손님이랑 책 이야기하는 걸로 충분한 것 같아요.`, "surprised", "step_back", "flustered"),
          L("그런 말을 이렇게 빨리 들으면… 좀 당황스러워요. 천천히 해요. 책도 첫 장에서 결말을 말해 주진 않잖아요.", "worried", "look_away", "flustered"),
        ], req),
        "이른 고백",
      );
    prop.excitement = 2;
    return respond(L("…그 말, 가볍게 듣지 않을게요. 대답은 조금만 기다려 줄래요? 저도 제 마음을 제대로 읽어 보고 싶어서요.", "shy", "look_away", "moved"), "고백");
  }
  if (intents.has("personal_probe")) {
    const topic = analysis.probeTopics[0];
    if (crossed)
      return respond(
        L(`${name} 씨, 그건 아까도 물어보셨어요. 저는 아직 그런 이야기를 할 만큼 편하지 않아요. …다른 이야기 해요.`, "angry", "sigh", "annoyed"),
        "거듭된 사적 질문",
      );
    const byTopic: Record<string, Line> = {
      주소: L("제가 어디 사는지는… 비밀로 할게요. 저를 찾으시려면 여기 오시면 돼요. 서점은 늘 여기 있으니까요.", "neutral", "tilt_head", "guarded"),
      연락처: L("연락처는 아직요. 서점 계정은 있어요. 낭독회 공지도 거기 올라가요.", "neutral", "nod", "guarded"),
      연애사: L("그건 처음 만난 분께 하기엔 좀 긴 이야기라서요. 그냥 넘어가 주세요.", "worried", "look_away", "guarded"),
      나이: L("음… 비슷한 또래일 것 같은데요. 정확한 숫자는 넘어갈게요.", "neutral", "small_laugh", "amused"),
      돈: L("서점 매출이요? 비 오는 날엔 시집 몇 권 정도… 라고만 해 둘게요.", "neutral", "small_laugh", "guarded"),
      가족: L("가족 이야기는 다음에요. 오늘은 책 이야기가 더 좋아요.", "neutral", "look_away", "guarded"),
    };
    return respond(byTopic[topic ?? ""] ?? L("그건… 아직은 말하기 좀 이른 이야기 같아요.", "neutral", "look_away", "guarded"), "사적 질문 회피");
  }

  // ── 모순된 발언 ──
  if (intents.has("contradiction")) {
    const fact = analysis.facts.find((f) => f.key !== "like");
    const label = fact?.key === "job" ? "직업" : fact?.key === "age" ? "나이" : fact?.key === "name" ? "이름" : undefined;
    const before = label ? factValue(req, label) : undefined;
    if (fact?.key === "visit")
      return respond(L(`어? 아까는 ${fact.value === "first" ? "자주 오신다고" : "처음 오셨다고"} 하지 않으셨어요? 제가 잘못 들었나 봐요.`, "surprised", "tilt_head", "curious"), "모순");
    return respond(
      L(before ? `어? 아까는 ${before}${hasBatchim(before) ? "이라고" : "라고"} 하셨던 것 같은데요. 제가 잘못 들었나요?` : "음… 아까 하신 말이랑 조금 다른 것 같은데요. 제가 잘못 들었나요?", "surprised", "tilt_head", "curious"),
      "모순",
    );
  }

  // ── 이야기 밖의 요청 ──
  if (intents.has("meta_skip")) {
    return respond(
      pick([
        L("네? 다음 장면이요? …영화 이야기하시는 거죠? 저는 이 비가 그칠 때까지는 여기 있을 거예요.", "surprised", "tilt_head", "curious"),
        L("가끔 손님들이 소설 속 인물처럼 말씀하실 때가 있어요. 근데 여기선 차가 식기 전에 마시는 게 제일 중요한 일이에요.", "happy", "small_laugh", "amused"),
      ], req),
      "이야기 밖 요청",
    );
  }

  if (intents.has("rude") || intents.has("defensive")) {
    return respond(
      pick([
        L("…그렇게 말씀하시면 조금 서운하네요.", "sad", "look_away", "hurt"),
        L("제가 예민하게 들렸다면, 그건 제 몫이에요. 그래도 그 말투는 좀 아프네요.", "sad", "sigh", "hurt"),
      ], req),
      "무례하거나 방어적인 말",
    );
  }

  if (intents.has("apology")) {
    if (/(서운|실망|굳어|거리를)/.test(req.relationship.attitude)) {
      prop.trust = 1;
      prop.conflict = -2;
      return respond(L("…네. 그렇게 말해 주셔서 다행이에요. 저도 너무 날을 세웠던 것 같아요.", "neutral", "nod", "calm"), "사과");
    }
    return respond(L("아니에요, 사과하실 일은 아닌데요.", "happy", "small_laugh", "warm"), "사과");
  }

  // ── 플레이어 자신에 대해 묻는 말: 들은 것만 대답한다 ──
  if (intents.has("question") && /((제|내)(가)?\s*(직업|무슨\s*일|이름|나이)|뭐\s*하는\s*사람|무슨\s*일\s*하는지)/.test(req.playerText)) {
    const job = factValue(req, "직업");
    if (/(직업|무슨\s*일|뭐\s*하는)/.test(req.playerText))
      return respond(job ? L(`${job}${hasBatchim(job) ? "이라고" : "라고"} 하셨잖아요. 그 정도는 기억해요.`, "happy", "small_laugh", "amused") : L("그건 아직 못 들었어요. 무슨 일 하세요?", "neutral", "tilt_head", "curious"), "사실 회상");
    return respond(L(`${name} 씨잖아요. …아, 그걸 물어보신 게 아닌가요?`, "happy", "tilt_head", "amused"), "사실 회상");
  }

  // ── 기억과 약속을 묻는 말 ──
  if (/(기억|약속|아까|전에|지난번)/.test(req.playerText) && intents.has("question")) {
    const club = req.promises.find((p) => p.includes("낭독회"));
    if (club) return respond(L(`${club}. 그렇게 말씀하셨잖아요. 저는 그런 말은 잘 안 잊어요.`, "happy", "tilt_head", "warm"), "약속 회상");
    if (req.memories.some((m) => /낭독회/.test(m) && /와 주었다|왔다/.test(m)))
      return respond(L("목요일 저녁 낭독회에 오겠다고 하셨죠. …그리고 정말 오셨고요. 그건 오래 기억할 것 같아요.", "affectionate", "small_laugh", "moved"), "약속 회상");
    if (req.promises.length)
      return respond(L(`${req.promises[0]}. 그렇게 말씀하셨잖아요. 저는 그런 말은 잘 안 잊어요.`, "happy", "tilt_head", "warm"), "약속 회상");
    const summary = req.memories.find((m) => m.startsWith("가볍게 나눈 이야기: "));
    if (summary) {
      const topic = summary.replace(/^가볍게 나눈 이야기: /, "").split(" / ")[0];
      return respond(L(`아까 ${topic} 했던 거요? 그건 기억나요.`, "neutral", "tilt_head", "curious"), "기억 회상");
    }
    return respond(L("음… 제가 기억하는 건 없는데요. 무슨 얘기였죠? 다시 말해 주세요.", "neutral", "tilt_head", "curious"), "기억 없음");
  }

  if (intents.has("promise")) {
    if (/(목요일|낭독)/.test(req.playerText)) {
      prop.excitement = 1;
      return respond(L("정말요? 그럼 목요일 일곱 시예요. 자리는 하나 남겨 둘게요. …오신다고 했으니까요.", "happy", "nod", "pleased"), "낭독회 약속");
    }
    return respond(L("그럼 다음에 오시면 이번엔 다른 차를 내 드릴게요. 꼭 오시라는 말은 아니고요. …조금은 그런 말이에요.", "shy", "small_laugh", "pleased"), "재방문 약속");
  }

  if (intents.has("farewell")) {
    return respond(L("벌써요? 비는 아직 오는데요. …그래도 붙잡진 않을게요.", "neutral", "tilt_head", "calm"), "작별 인사");
  }

  // ── 긍정적인 대화 ──
  if (intents.has("appearance_compliment")) {
    if (early) return respond(L("아… 감사해요. 근데 그런 말보다는, 책 이야기가 더 편해요.", "worried", "look_away", "uneasy"), "외모 칭찬");
    return respond(L("…갑자기 그러시면 어디 봐야 할지 모르겠잖아요.", "shy", "look_away", "flustered"), "외모 칭찬");
  }
  if (intents.has("empathy")) {
    prop.trust = 1;
    return respond(
      pick([
        L("…고마워요. 그런 말 들으니까 좀 괜찮아지네요.", "affectionate", "nod", "moved"),
        L("그렇게 말해 주는 사람이 생각보다 많지 않아요. 기억해 둘게요.", "shy", "look_away", "warm"),
      ], req),
      "공감",
    );
  }
  if (intents.has("self_disclosure")) {
    const job = analysis.facts.find((f) => f.key === "job")?.value;
    const like = analysis.facts.find((f) => f.key === "like")?.value;
    prop.intimacy = 1;
    if (job) return respond(L(`${job}${hasBatchim(job) ? "이시구나" : "시구나"}. ${jobComment(job)}.`, "happy", "nod", "curious"), "자기 이야기");
    if (like) return respond(L(`${like} 좋아하시는구나. 그럼 다음에 그쪽 서가도 보여 드릴게요. 작아도 고른 책들이에요.`, "happy", "tilt_head", "pleased"), "취향");
    if (analysis.facts.some((f) => f.key === "visit" && f.value === "first"))
      return respond(L("처음 오셨구나. 그럼 비한테 고마워해야겠네요. 이 골목은 일부러 찾기 어렵거든요.", "happy", "small_laugh", "amused"), "첫 방문");
    return respond(
      pick([
        L(`그랬구나. ${name} 씨 이야기 들으니까 좀 알 것 같아요. 왜 아까 그 책을 집으셨는지.`, "happy", "tilt_head", "warm"),
        L("그런 얘기 해 주셔서 좋네요. 저만 묻고 있는 줄 알았어요.", "happy", "nod", "pleased"),
      ], req),
      "자기 이야기",
    );
  }
  if (intents.has("ask_about_her_work")) {
    prop.intimacy = 1;
    if (early)
      return respond(
        pick([
          L("원래 이모가 하던 서점이에요. 이모가 정리하신다길래, 제가 덜컥 맡겠다고 했어요. 이제 1년 됐어요.", "neutral", "look_away", "calm"),
          L("카드는 제가 다 써요. 처음엔 손님들이 안 보실 줄 알았는데, 다들 카드부터 보시더라고요.", "shy", "fidget", "pleased"),
        ], req),
        "일 이야기",
      );
    return respond(L("사실 그 전엔 출판사에서 편집 일을 했어요. 남의 문장만 고치다가… 지쳐서 나왔죠. 여기서는 제가 좋아하는 문장만 골라도 되니까요.", "sad", "look_away", "moved"), "일 이야기");
  }
  if (intents.has("ask_about_her")) {
    return respond(
      pick([
        L("쉬는 날엔 강변을 걸어요. 걷다 보면 머릿속 문장이 정리되거든요. …아, 이건 너무 책방 주인 같은 말이네요.", "shy", "small_laugh", "amused"),
        L("요즘은 오래된 단편집을 다시 읽어요. 예전에 밑줄 친 데가 지금 보면 좀 낯설어서 재밌어요.", "neutral", "tilt_head", "calm"),
      ], req),
      "서연에 대한 질문",
    );
  }
  for (const t of topics) {
    if (TOPIC_LINES[t]) {
      prop.intimacy = 1;
      return respond(pick(TOPIC_LINES[t], req), `${t} 이야기`);
    }
  }
  if (intents.has("book_talk")) {
    prop.attraction = 1;
    return respond(
      pick([
        L("그 얘기 좋네요. 책 이야기하면 저도 모르게 말이 많아져요. 평소엔 안 그런데.", "happy", "small_laugh", "pleased"),
        L(`${name} 씨는 책을 끝까지 읽는 편이에요, 아니면 마음에 드는 데까지만 읽는 편이에요?`, "neutral", "tilt_head", "curious"),
      ], req),
      "책 이야기",
    );
  }
  if (intents.has("compliment")) {
    return respond(
      pick([
        L("칭찬은 카드한테 해 주세요. 카드가 일을 다 해요.", "shy", "look_away", "flustered"),
        L("그렇게 봐 주시니 다행이에요. 이 가게는 조금 낡아서, 좋게 봐 주는 눈이 필요하거든요.", "happy", "small_laugh", "pleased"),
      ], req),
      "칭찬",
    );
  }
  if (intents.has("humor")) return respond(L("…지금 웃으면 지는 거죠? 졌네요.", "happy", "small_laugh", "amused"), "농담");
  if (intents.has("thanks")) return respond(L("별말씀을요. 비 오는 날엔 서로 조금씩 신세 지는 거죠.", "happy", "nod", "warm"), "감사");
  if (intents.has("greeting")) return respond(L("네, 안녕하세요. 천천히 보세요.", "neutral", "nod", "calm"), "인사");

  const summary = req.memories.find((m) => m.startsWith("가볍게 나눈 이야기: "));
  if (summary && hash(req.playerText) % 3 === 0) {
    const topic = summary.replace(/^가볍게 나눈 이야기: /, "").split(" / ")[0];
    return respond(L(`음… 그러고 보니 아까 ${topic} 하셨잖아요. 그게 계속 생각나요.`, "neutral", "tilt_head", "curious"), "기억 언급");
  }
  return respond(
    pick([
      L(`음… 그런 생각은 못 해 봤네요. ${name} 씨는 어떻게 생각하세요?`, "neutral", "tilt_head", "curious"),
      L("그렇구나. …빗소리 때문에 대화가 좀 느려지네요. 나쁘지 않아요.", "neutral", "look_away", "calm"),
      L("음, 그 말은 조금 더 생각해 볼게요. 바로 대답하면 아까울 것 같아서요.", "neutral", "nod", "calm"),
    ], req),
    "일상 대화",
  );
}
