// 봄 1화 「비 오는 저녁, 문장 사이」 — 서연 프로토타입 시나리오
// 1. 비 오는 저녁 서점에서의 첫 만남
// 2. 책을 매개로 한 대화
// 3. 자유 대화로 서로를 알아 가는 장면
// 4. 작은 오해 (카드 사진)
// 5. 플레이어의 선택에 따른 관계 변화
// 6. 다음 만남의 약속 또는 자연스러운 헤어짐 → (약속했다면) 목요일 낭독회 → 엔딩
import type { Expression, Gesture } from "../../shared/schema";
import { eunNeun, ieyo } from "../../shared/korean";
import { addMemory } from "../../engine/memory";
import { applyDelta, ZERO_DELTA, type StatDelta } from "../../engine/relationship";
import type { Camera, GameState } from "../../engine/state";
import { cue, type EndingInfo, type Scenario, type ScenarioNode, type Speaker, type Text } from "../../engine/scenario";

const C = "seoyeon" as const;
const P = (s: GameState) => s.player.name;

type LineSpec = [Speaker, Text, Expression?, Gesture?, Camera?];

// 대사 여러 줄을 순서대로 잇는다. 첫 줄의 id가 prefix다.
function chain(prefix: string, lines: LineSpec[], next: string): Record<string, ScenarioNode> {
  const out: Record<string, ScenarioNode> = {};
  lines.forEach(([speaker, text, expression, gesture, camera], i) => {
    const id = i === 0 ? prefix : `${prefix}.${i + 1}`;
    const nextId = i === lines.length - 1 ? next : `${prefix}.${i + 2}`;
    out[id] = { type: "say", speaker, text, expression, gesture, camera, next: nextId };
  });
  return out;
}

function bump(s: GameState, d: Partial<StatDelta>, note?: string) {
  const r = s.relationships[C];
  let next = applyDelta(r, { ...ZERO_DELTA, ...d });
  if (note) next = { ...next, journal: [...next.journal, { at: Date.now(), text: note }] };
  s.relationships[C] = next;
}

function remember(s: GameState, id: string, content: string, importance: number, valence: number, tags: string[]) {
  s.relationships[C] = addMemory(s.relationships[C], {
    characterId: C,
    content,
    importance,
    emotionalValence: valence,
    sourceEventId: `seoyeon-spring-1:${id}`,
    recallConditions: tags,
    timestamp: Date.now(),
  });
}

function unlock(s: GameState, cg: string) {
  if (!s.album.includes(cg)) s.album.push(cg);
}

const flag = (s: GameState, k: string) => s.relationships[C].storyFlags[k];
function setFlag(s: GameState, k: string, v: boolean | string | number) {
  s.relationships[C] = { ...s.relationships[C], storyFlags: { ...s.relationships[C].storyFlags, [k]: v } };
}

const promise = (s: GameState, id: string) => s.relationships[C].promises.find((p) => p.id === id);
const resolvedWell = (s: GameState) => ["honest", "late"].includes(String(flag(s, "misunderstanding")));
const stats = (s: GameState) => s.relationships[C].stats;

function setPromiseStatus(s: GameState, id: string, status: "kept" | "broken" | "cancelled_with_notice") {
  const r = s.relationships[C];
  s.relationships[C] = { ...r, promises: r.promises.map((p) => (p.id === id ? { ...p, status } : p)) };
}

function addPromise(s: GameState, id: string, content: string) {
  const r = s.relationships[C];
  if (r.promises.some((p) => p.id === id)) return;
  s.relationships[C] = { ...r, promises: [...r.promises, { id, characterId: C, content, status: "pending", madeAt: Date.now(), dueEpisode: "spring-2" }] };
}

function openConflict(s: GameState, id: string, description: string, severity: number) {
  const r = s.relationships[C];
  if (r.unresolvedConflicts.some((c) => c.id === id)) return;
  s.relationships[C] = { ...r, unresolvedConflicts: [...r.unresolvedConflicts, { id, characterId: C, description, severity, openedAt: Date.now(), resolved: false }] };
}

function resolveConflict(s: GameState, id: string) {
  const r = s.relationships[C];
  s.relationships[C] = { ...r, unresolvedConflicts: r.unresolvedConflicts.map((c) => (c.id === id ? { ...c, resolved: true } : c)) };
}

const nodes: Record<string, ScenarioNode> = {
  // ── 1. 비 오는 저녁 ─────────────────────────────────────
  start: {
    type: "stage",
    set: { background: "street_rain", timeOfDay: "evening", weather: "rain", character: null, camera: "wide", transition: "fade", music: "rain" },
    clock: { day: 0, weekday: 2, hour: 20, season: "spring", weather: "rain" },
    title: "봄 · 1화 — 비 오는 저녁, 문장 사이",
    sceneTags: [],
    next: "intro",
  },
  ...chain(
    "intro",
    [
      ["narration", "삼월 마지막 주 화요일 저녁. 집으로 가는 길에 비가 쏟아지기 시작했다. 우산은 없었다."],
      ["narration", "골목 끝에 불이 켜진 작은 가게가 보였다. 나무 간판에 '문장 사이'라고 적혀 있다."],
    ],
    "enter",
  ),
  enter: { type: "stage", set: { background: "bookstore_evening", camera: "medium", transition: "dip", music: "bookstore" }, sfx: "door_bell", sceneTags: ["first_meeting"], next: "enter.say" },
  ...chain(
    "enter.say",
    [
      ["narration", "문을 열자 작은 종소리가 났다. 종이 냄새와 노란 조명. 빗소리가 한 겹 멀어졌다."],
      [C, "어서 오세요. …비 많이 오죠? 우산꽂이는 문 옆에 있어요.", "neutral", "nod"],
      ["narration", "카운터 너머에서 크림색 카디건을 입은 사람이 고개를 들었다. 손에는 만년필이, 앞에는 작은 카드 더미가 놓여 있다."],
      [C, "아, 우산이 없으시구나. 아홉 시에 문을 닫긴 하는데, 그 전까지는 편하게 계셔도 돼요.", "worried", "tilt_head"],
    ],
    "c1",
  ),
  c1: {
    type: "choice",
    character: C,
    prompt: "어떻게 대답할까?",
    options: [
      { id: "thanks", text: "감사합니다. 비 그칠 때까지만 신세 질게요.", intents: ["thanks"], effect: (s) => setFlag(s, "first_impression", "thanks"), next: "r1a" },
      { id: "first", text: "여기 서점이었네요. 이 골목을 자주 지나다녔는데 처음 알았어요.", intents: ["self_disclosure", "book_talk"], effect: (s) => setFlag(s, "first_impression", "first"), next: "r1b" },
      { id: "looks", text: "와, 사장님 진짜 예쁘시네요.", intents: ["appearance_compliment"], effect: (s) => setFlag(s, "first_impression", "looks"), next: "r1c" },
    ],
  },
  ...chain("r1a", [[C, "신세는요. 비 피하러 오신 분들 덕에 먹고사는 서점이에요. …농담이에요. 반쯤은요.", "happy", "small_laugh"]], "browse"),
  ...chain(
    "r1b",
    [[C, "다들 그렇게 말씀하세요. 간판이 작아서요. 이모가 처음 달 때부터 '찾아올 사람만 오면 된다'고 하셨대요.", "happy", "tilt_head"]],
    "browse",
  ),
  ...chain(
    "r1c",
    [
      [C, "…아, 네. 감사합니다.", "worried", "look_away"],
      ["narration", "대답은 짧았다. 그녀는 시선을 카드로 돌렸다."],
    ],
    "browse",
  ),

  // ── 2. 책을 매개로 한 대화 ──────────────────────────────
  browse: { type: "stage", set: { camera: "wide", character: null, transition: "none" }, next: "browse.say" },
  ...chain(
    "browse.say",
    [
      ["narration", "서가 사이를 천천히 걸었다. 책마다 작은 카드가 꽂혀 있다. 손으로 쓴 글씨다."],
      ["narration", "한 시집 앞에서 걸음이 멈췄다. 『어떤 비는 오래 내린다』. 카드에는 이렇게 적혀 있었다."],
    ],
    "card",
  ),
  card: { type: "effect", run: (s) => unlock(s, "cg_card"), next: "card.say" },
  ...chain(
    "card.say",
    [
      ["narration", "「우산을 접는 법을 배운 날, 나는 젖는 법도 배웠다.」 ― 37쪽을 읽고 나면, 오늘은 집까지 천천히 걸어가 보세요."],
      ["narration", "문장이 좋아서, 나도 모르게 휴대폰을 꺼내 카드를 사진으로 찍었다. 찰칵, 작은 소리가 났다."],
    ],
    "photo",
  ),
  photo: {
    type: "effect",
    run: (s) => {
      setFlag(s, "photo_taken", true);
      cue(s, "camera");
    },
    next: "book.say",
  },
  ...chain(
    "book.say",
    [
      ["narration", "어느새 그녀가 서가 끝에 서 있었다. 책을 정리하던 손이 잠깐 멈춰 있었다."],
      [C, "그 시집, 오늘 같은 날 고르시는 분이 많아요.", "neutral", "tilt_head", "medium"],
    ],
    "c2",
  ),
  c2: {
    type: "choice",
    character: C,
    prompt: "책 이야기를 이어 간다.",
    options: [
      { id: "card", text: "카드 글이 좋아서요. 이거 직접 쓰신 거예요?", intents: ["ask_about_her_work", "compliment"], effect: (s) => setFlag(s, "book_choice", "card"), next: "r2a" },
      { id: "poem", text: "시집은 잘 안 읽는데, 이 문장은 이상하게 남네요.", intents: ["book_talk", "self_disclosure"], effect: (s) => setFlag(s, "book_choice", "poem"), next: "r2b" },
      { id: "spoil", text: "37쪽이 어떤 내용인데요? 그냥 말해 주세요.", intents: ["book_talk", "question"], effect: (s) => setFlag(s, "book_choice", "spoil"), next: "r2c" },
    ],
  },
  ...chain("r2a", [[C, "네… 제가 써요. 읽고 나서 남는 한 문장만 적어요. 길게 쓰면 책보다 제 말이 더 많아지니까요.", "shy", "fidget"]], "name.flag"),
  ...chain("r2b", [[C, "그런 문장이 하나 있으면 시집은 다 읽은 거예요. 나머지는 덤이고요.", "happy", "tilt_head"]], "name.flag"),
  ...chain("r2c", [[C, "그건 안 돼요. 37쪽은 직접 펼쳐야 해요. 스포일러는 서점 주인의 금기거든요.", "happy", "small_laugh"]], "name.flag"),
  "name.flag": { type: "effect", run: (s) => setFlag(s, "introduced", true), next: "name" },
  ...chain(
    "name",
    [
      [C, "저는 한서연이에요. 이 서점을 맡고 있어요. 원래는 이모 가게였는데, 작년에 넘겨받았어요.", "neutral", "nod"],
      ["player", (s) => `${ieyo(P(s))}. …비 덕분에 들어왔어요.`],
      [C, (s) => `${P(s)} 씨. 그럼 비한테 고마워해야겠네요.`, "happy", "small_laugh"],
      ["narration", "창밖의 비는 그칠 기미가 없었다. 서연이 카운터 쪽을 돌아보았다."],
      [C, "차 한 잔 드릴까요? 손님 없는 저녁엔 저도 혼자 마시기 심심해서요.", "neutral", "tilt_head"],
    ],
    "c3",
  ),
  c3: {
    type: "choice",
    character: C,
    options: [
      { id: "yes", text: "좋아요, 감사합니다.", intents: ["thanks", "agreement"], effect: (s) => setFlag(s, "tea", "yes"), next: "tea" },
      { id: "no", text: "괜찮아요. 폐 끼치는 것 같아서요.", intents: ["smalltalk"], effect: (s) => setFlag(s, "tea", "no"), next: "r3b" },
    ],
  },
  ...chain("r3b", [[C, "폐 아니에요. 물은 이미 끓였거든요.", "happy", "small_laugh"]], "tea"),
  tea: {
    type: "effect",
    run: (s) => {
      unlock(s, "cg_tea");
      s.flags.reading_club_mentioned = true;
    },
    next: "tea.stage",
  },
  "tea.stage": { type: "stage", set: { background: "bookstore_counter", camera: "medium", transition: "fade", music: "warm" }, sfx: "cup", sceneTags: ["tea"], next: "tea.say" },
  ...chain(
    "tea.say",
    [
      ["narration", "카운터 옆 작은 탁자에 찻잔 두 개가 놓였다. 보리차 냄새가 났다."],
      [C, "그리고 혹시 몰라서 말씀드리면… 목요일 저녁마다 여기서 작은 낭독회를 해요. 다섯 명쯤 오는 조용한 모임이에요.", "shy", "fidget"],
      [C, "그럼… 비 그칠 때까지 이야기나 해요. 손님 이야기 듣는 거, 사실 이 일에서 제일 좋아하는 부분이에요.", "happy", "lean_in", "close"],
    ],
    "free1",
  ),

  // ── 3. 자유 대화 ──────────────────────────────────────
  free1: {
    type: "free",
    character: C,
    situation:
      "비 오는 화요일 저녁 8시, 문 닫기 한 시간 전. 서점 카운터 옆 작은 탁자에서 보리차를 마시며 오늘 처음 만난 손님과 이야기하는 중이다. 서연은 손님에게 조금 호기심이 생겼지만 아직 조심스럽다. 조금 전 목요일 저녁 낭독회 이야기를 했다. 손님이 아까 서가에서 카드를 사진으로 찍은 일은 서연이 봤지만, 이 대화에서는 먼저 꺼내지 않는다.",
    minTurns: 3,
    maxTurns: 7,
    allowedEvents: ["offer_more_tea", "recommend_book", "mention_reading_club"],
    suggestions: (s) => {
      const t = s.freeTalk?.turns ?? 0;
      const all = [
        "이 서점은 어떻게 맡게 되셨어요?",
        `저는 ${s.player.job || "회사원"}이에요. 오늘은 좀 지치는 날이었어요.`,
        "비 오는 날 좋아하세요?",
        "서연 씨는 요즘 무슨 책 읽어요?",
        "낭독회는 어떤 식으로 해요?",
        "목요일 낭독회, 저도 가 볼게요.",
        "카드는 언제 쓰세요? 손님 없을 때요?",
      ];
      return all.slice(t % 3, (t % 3) + 4);
    },
    exitLabel: "이야기를 마무리한다",
    next: "after1",
    abortNext: "abort",
  },
  ...chain(
    "after1",
    [
      ["narration", "시계가 여덟 시 사십 분을 가리켰다. 찻잔을 정리하던 서연의 손이 잠깐 멈췄다."],
    ],
    "mis",
  ),

  // ── 4. 작은 오해 ──────────────────────────────────────
  mis: { type: "stage", set: { camera: "close", transition: "none", emotion: "guarded", music: "tension" }, sceneTags: ["misunderstanding"], next: "mis.say" },
  ...chain(
    "mis.say",
    [
      [C, (s) => `저기, ${P(s)} 씨. 하나만 여쭤봐도 될까요?`, "worried", "fidget"],
      [C, "아까 카드… 사진 찍으시던데. 혹시 어디 올리시려고요?", "worried", "look_away", "closeup"],
      ["narration", "목소리가 조금 낮아졌다. 입가는 웃고 있지만, 눈은 웃지 않았다."],
    ],
    "c4",
  ),
  c4: {
    type: "choice",
    character: C,
    prompt: "어떻게 답할까? (직접 말할 수도 있다)",
    options: [
      {
        id: "honest",
        text: "아, 문장이 좋아서 잊어버릴까 봐 찍었어요. 허락 없이 찍어서 죄송해요. 불편하시면 지울게요.",
        intents: ["honesty", "apology"],
        effect: (s) => {
          setFlag(s, "misunderstanding", "honest");
          bump(s, { trust: 4, conflict: -4 }, "카드 사진에 대한 솔직한 설명을 듣고 안도했다");
          remember(s, "card-honest", "카드 사진을 찍은 이유를 솔직하게 말하고 먼저 사과해 주었다", 8, 0.7, ["카드", "사진", "오해", "솔직"]);
        },
        next: "r4a",
        freeNext: "r4a.story",
        outcomeHint: "플레이어가 사진을 찍은 이유를 솔직하게 말했다고 판정됨. 서연은 경계를 풀고, 괜히 의심한 것을 미안해한다. 아직 지난달 사건 이야기는 하지 않는다.",
      },
      {
        id: "joke",
        text: "설마요, 제가 무슨 인플루언서도 아니고요. 하하.",
        intents: ["humor"],
        effect: (s) => {
          setFlag(s, "misunderstanding", "partial");
          bump(s, { conflict: 4 });
          openConflict(s, "card-photo", "카드 사진에 대해 분명히 답하지 않았다", 3);
        },
        next: "r4b",
        freeNext: "r4b.2",
        outcomeHint: "플레이어가 농담으로 넘겼다고 판정됨. 서연은 따라 웃지만 완전히 안심하지는 못한다.",
      },
      {
        id: "defensive",
        text: "그냥 찍은 건데요. 사진 좀 찍으면 안 되나요?",
        intents: ["defensive"],
        effect: (s) => {
          setFlag(s, "misunderstanding", "unresolved");
          openConflict(s, "card-photo", "카드 사진을 묻자 방어적으로 대답했다", 6);
          remember(s, "card-defensive", "카드 사진을 묻자 날카롭게 대답했다", 6, -0.6, ["카드", "사진", "오해"]);
        },
        next: "r4c",
        freeNext: "r4c.2",
        outcomeHint: "플레이어가 방어적으로 반응했다고 판정됨. 서연은 상처받아 짧게 대답하고 물러선다.",
      },
      {
        id: "deny",
        text: "네? 저 사진 안 찍었는데요.",
        intents: ["denial"],
        effect: (s) => {
          setFlag(s, "misunderstanding", "lied");
          openConflict(s, "card-photo", "직접 본 사진 촬영을 부인했다", 8);
          remember(s, "card-lie", "분명히 사진을 찍었는데 안 찍었다고 말했다", 8, -0.8, ["카드", "사진", "거짓말"]);
        },
        next: "r4d",
        freeNext: "r4d.2",
        outcomeHint: "플레이어가 서연이 직접 본 일을 부인했다고 판정됨. 서연은 크게 실망하지만 따지지 않는다.",
      },
      {
        id: "vague",
        text: "음… 그냥요.",
        intents: ["smalltalk"],
        condition: () => false, // 자유 입력의 대답이 분명하지 않을 때만 쓰인다
        effect: (s) => {
          setFlag(s, "misunderstanding", "partial");
          bump(s, { conflict: 3 });
          openConflict(s, "card-photo", "카드 사진에 대해 분명히 답하지 않았다", 3);
        },
        next: "r4e",
        freeNext: "r4e.2",
        outcomeHint: "플레이어의 대답이 질문에 대한 분명한 답이 아니라고 판정됨. 서연은 더 묻지 않지만 마음 한쪽이 굳는다.",
      },
    ],
    freeText: {
      placeholder: "사진을 찍은 이유를 직접 말해 보세요",
      situation:
        "문 닫기 20분 전, 서점 카운터. 서연은 손님이 아까 손글씨 추천 카드를 사진으로 찍는 것을 봤고, 방금 '혹시 어디 올리시려고요?'라고 조심스럽게 물었다. 지난달 누군가 서연의 카드를 찍어 자기 글처럼 SNS에 올린 일이 있었지만, 그 이야기는 아직 하지 않았다.",
      routes: [
        { intents: ["honesty", "apology"], option: "honest" },
        { intents: ["denial"], option: "deny" },
        { intents: ["defensive", "rude", "hostile"], option: "defensive" },
        { intents: ["humor"], option: "joke" },
      ],
      fallback: "vague",
    },
  },
  // 솔직한 설명
  ...chain(
    "r4a",
    [
      [C, "…아.", "surprised", "idle"],
      [C, "아니에요, 지우지 않으셔도 돼요. 오히려 제가 죄송해요. 괜히 의심부터 해서.", "shy", "look_away"],
    ],
    "r4a.story",
  ),
  ...chain(
    "r4a.story",
    [
      [C, "지난달에 누가 제 카드를 찍어서 자기 글처럼 올린 적이 있었거든요. 그 뒤로는 카메라 소리만 들려도 좀 움찔해요.", "sad", "sigh", "medium"],
    ],
    "c5",
  ),
  c5: {
    type: "choice",
    character: C,
    options: [
      {
        id: "empathy",
        text: "많이 속상하셨겠어요. 직접 쓰신 글인데.",
        intents: ["empathy"],
        effect: (s) => {
          remember(s, "card-story", "지난달 카드 도용 일로 속상했던 이야기를 털어놓았고, 그 마음을 알아 주었다", 8, 0.6, ["카드", "도용", "속상"]);
        },
        next: "r5a",
      },
      {
        id: "report",
        text: "그런 사람이 있었어요? 신고하시지 그랬어요.",
        intents: ["question"],
        effect: (s) => remember(s, "card-story", "지난달 카드 도용 일을 털어놓았다", 6, 0.2, ["카드", "도용"]),
        next: "r5b",
      },
    ],
  },
  ...chain("r5a", [[C, "…네. 속상했어요. 그 말 들으니까 좀 풀리네요.", "affectionate", "nod"]], "rain_stop"),
  ...chain(
    "r5b",
    [[C, "하려다가 말았어요. 카드 한 장 때문에 그렇게까지 하는 게… 좀 겁나기도 했고요. 그래도 같이 화내 주셔서 고마워요.", "neutral", "look_away"]],
    "rain_stop",
  ),
  // 농담으로 넘김
  ...chain(
    "r4b",
    [
      [C, "…그렇죠. 제가 괜히.", "happy", "small_laugh"],
      ["narration", "웃음은 금방 끝났다. 대답을 들은 것 같기도, 못 들은 것 같기도 한 얼굴이었다."],
    ],
    "r4b.2",
  ),
  ...chain("r4b.2", [[C, "그냥… 다음엔 찍기 전에 한마디만 해 주세요. 그럼 저도 좋아할 거예요.", "neutral", "fidget"]], "c4b"),
  c4b: {
    type: "choice",
    character: C,
    options: [
      {
        id: "explain",
        text: "아, 죄송해요. 문장이 좋아서 기억하려고 찍은 거예요.",
        intents: ["apology", "honesty"],
        effect: (s) => {
          setFlag(s, "misunderstanding", "late");
          resolveConflict(s, "card-photo");
          remember(s, "card-late", "농담으로 넘겼다가 곧 사진을 찍은 이유를 솔직하게 말해 주었다", 7, 0.4, ["카드", "사진", "오해"]);
        },
        next: "r4b.ok",
      },
      { id: "ok", text: "네, 그럴게요.", intents: ["agreement"], next: "rain_stop" },
    ],
  },
  ...chain("r4b.ok", [[C, "…아, 그랬구나. 그렇게 말해 주시니까 이제 좀 마음이 놓여요.", "happy", "nod"]], "rain_stop"),
  // 방어적인 대답
  ...chain("r4c", [[C, "…안 되는 건 아니죠. 제가 괜한 걸 물었네요.", "sad", "look_away"]], "r4c.2"),
  ...chain("r4c.2", [["narration", "서연은 더 묻지 않았다. 찻잔을 치우는 손이 조금 빨라졌다."]], "c4c"),
  c4c: {
    type: "choice",
    character: C,
    options: [
      {
        id: "sorry",
        text: "아니, 죄송해요. 말이 날카로웠어요. 문장이 좋아서 기억하려고 찍었어요.",
        intents: ["apology", "honesty"],
        effect: (s) => {
          setFlag(s, "misunderstanding", "late");
          resolveConflict(s, "card-photo");
          remember(s, "card-late", "날카롭게 말했다가 곧 사과하고 사진을 찍은 이유를 설명해 주었다", 7, 0.3, ["카드", "사진", "사과"]);
        },
        next: "r4c.ok",
      },
      { id: "silent", text: "(아무 말도 하지 않는다)", intents: ["smalltalk"], next: "rain_stop" },
    ],
  },
  ...chain("r4c.ok", [[C, "…네. 그렇게 말해 주시면 됐어요. 저도 좀 예민했어요.", "neutral", "nod"]], "rain_stop"),
  // 부인
  ...chain("r4d", [[C, "…그래요? 제가 잘못 봤나 보네요.", "sad", "look_away"]], "r4d.2"),
  ...chain("r4d.2", [["narration", "그녀는 분명히 봤다. 그리고 내가 그걸 안다는 것도 알고 있었다."]], "c4d"),
  c4d: {
    type: "choice",
    character: C,
    options: [
      {
        id: "confess",
        text: "…아니에요. 사실 찍었어요. 거짓말해서 죄송해요.",
        intents: ["apology", "honesty"],
        effect: (s) => {
          setFlag(s, "misunderstanding", "late");
          resolveConflict(s, "card-photo");
          bump(s, { trust: -2 }, "거짓말을 바로잡았지만, 처음의 거짓말은 마음에 남았다");
          remember(s, "card-late", "사진을 안 찍었다고 했다가 곧 거짓말을 인정하고 사과했다", 7, -0.1, ["카드", "사진", "거짓말", "사과"]);
        },
        next: "r4d.ok",
      },
      { id: "silent", text: "(그대로 넘어간다)", intents: ["smalltalk"], next: "rain_stop" },
    ],
  },
  ...chain("r4d.ok", [[C, "…솔직하게 말해 줘서 고마워요. 근데 처음부터 그렇게 말해 줬으면 더 좋았을 거예요.", "worried", "sigh"]], "rain_stop"),
  // 애매한 대답
  ...chain("r4e", [[C, "…그렇구나. 네, 알겠어요.", "neutral", "look_away"]], "r4e.2"),
  ...chain("r4e.2", [["narration", "서연은 더 묻지 않았다. 하지만 대답이 마음에 차지 않은 얼굴이었다."]], "rain_stop"),

  // ── 5. 비가 그치고 ─────────────────────────────────────
  rain_stop: {
    type: "stage",
    set: { background: "bookstore_night", weather: "cloudy", timeOfDay: "night", camera: "medium", transition: "fade", music: "night" },
    clock: { hour: 21 },
    sceneTags: ["closing"],
    next: "rain_stop.say",
  },
  ...chain(
    "rain_stop.say",
    [["narration", "어느새 빗소리가 잦아들었다. 시계는 아홉 시를 몇 분 앞두고 있었다."]],
    "closing",
  ),
  closing: {
    type: "branch",
    cases: [
      { when: (s) => s.relationships[C].boundaries.length >= 2 || stats(s).conflict >= 30, next: "closing.cold" },
      { when: (s) => resolvedWell(s) && stats(s).conflict < 20, next: "closing.warm" },
    ],
    otherwise: "closing.neutral",
  },
  ...chain("closing.warm", [[C, "비 그쳤네요. …오늘, 생각보다 좋은 저녁이었어요.", "happy", "tilt_head"]], "payoff1"),
  ...chain("closing.neutral", [[C, "비 그쳤네요. 이제 우산 없이도 가실 수 있겠어요.", "neutral", "nod"]], "payoff1"),
  ...chain("closing.cold", [[C, "비 그쳤어요. 문 닫을 시간이라서요.", "neutral", "look_away"]], "recall"),
  // 처음 건넨 말에 대한 뒤늦은 반응 (선택은 나중에 한 번 이상 돌아온다)
  payoff1: {
    type: "branch",
    cases: [
      { when: (s) => flag(s, "first_impression") === "looks", next: "payoff1.looks" },
      { when: (s) => flag(s, "first_impression") === "first", next: "payoff1.first" },
      { when: (s) => flag(s, "first_impression") === "thanks", next: "payoff1.thanks" },
    ],
    otherwise: "recall",
  },
  ...chain(
    "payoff1.looks",
    [[C, "그리고… 처음 들어오셨을 때 하신 말은, 못 들은 걸로 할게요. 그게 서로 편할 것 같아서요.", "neutral", "look_away"]],
    "recall",
  ),
  ...chain("payoff1.first", [[C, "이제 이 골목 지나가시면, 간판 보이시겠죠?", "happy", "small_laugh"]], "recall"),
  ...chain("payoff1.thanks", [[C, "아까 신세 진다고 하셨던 거, 다음에 책 한 권으로 갚으셔도 돼요. …농담이에요.", "happy", "small_laugh"]], "recall"),
  // 자유 대화에서 한 약속을 기억해 꺼낸다
  recall: {
    type: "branch",
    cases: [{ when: (s) => promise(s, "promise-reading-club")?.status === "pending", next: "recall.say" }],
    otherwise: "c6",
  },
  ...chain(
    "recall.say",
    [[C, "아, 그리고 아까 목요일에 오신다고 하셨죠. 일곱 시예요. 늦으시면… 뒤에 서서 들으셔야 해요.", "happy", "small_laugh"]],
    "recall.flag",
  ),
  "recall.flag": { type: "effect", run: (s) => setFlag(s, "promise_recalled", true), next: "c6" },
  c6: {
    type: "choice",
    character: C,
    prompt: "헤어지기 전에, 무슨 말을 할까?",
    options: [
      {
        id: "club",
        text: "목요일 낭독회, 저도 가도 될까요?",
        intents: ["promise", "question"],
        condition: (s) => !promise(s, "promise-reading-club"),
        next: "r6club",
      },
      {
        id: "club_confirm",
        text: "네, 목요일에 꼭 갈게요.",
        intents: ["promise"],
        condition: (s) => promise(s, "promise-reading-club")?.status === "pending",
        next: "r6confirm",
      },
      {
        id: "book",
        text: "오늘 고마웠어요. 다음에 그 시집 사러 올게요.",
        intents: ["thanks", "promise"],
        next: "r6book",
      },
      { id: "contact", text: "혹시 연락처 알려 주실 수 있어요?", intents: ["personal_probe"], next: "r6contact" },
      { id: "confess", text: "좋아해요. 오늘 처음 봤지만, 진심이에요.", intents: ["confession"], next: "r6confess" },
      { id: "bye", text: "그럼, 안녕히 계세요.", intents: ["farewell"], next: "r6bye" },
    ],
  },
  r6club: {
    type: "branch",
    cases: [{ when: (s) => stats(s).trust >= 35 && stats(s).conflict < 20 && s.relationships[C].boundaries.length === 0, next: "r6club.yes" }],
    otherwise: "r6club.soft",
  },
  ...chain("r6club.yes", [[C, "그럼요. 일곱 시예요. …자리 하나 남겨 둘게요.", "happy", "nod"]], "r6club.add"),
  "r6club.add": {
    type: "effect",
    run: (s) => {
      addPromise(s, "promise-reading-club", "목요일 저녁 낭독회에 오기");
      setFlag(s, "mutual_next_meeting", true);
      remember(s, "promise-reading-club", "목요일 낭독회에 오겠다고 약속했고, 자리를 남겨 두기로 했다", 7, 0.6, ["약속", "낭독회", "목요일"]);
    },
    next: "door",
  },
  ...chain(
    "r6club.soft",
    [[C, "…자리는 늘 있어요. 오시든 안 오시든, 그건 편하게 하세요.", "neutral", "look_away"]],
    "r6club.softflag",
  ),
  "r6club.softflag": { type: "effect", run: (s) => setFlag(s, "invite_soft", true), next: "door" },
  r6confirm: {
    type: "branch",
    cases: [{ when: (s) => stats(s).conflict < 25, next: "r6confirm.yes" }],
    otherwise: "r6confirm.cool",
  },
  ...chain("r6confirm.yes", [[C, "네. 그럼 목요일에 봐요.", "happy", "nod"]], "r6confirm.flag"),
  "r6confirm.flag": { type: "effect", run: (s) => setFlag(s, "mutual_next_meeting", true), next: "door" },
  ...chain("r6confirm.cool", [[C, "…네. 그때 봐요.", "neutral", "idle"]], "door"),
  ...chain("r6book", [[C, "그럼 그 시집은 따로 빼 둘게요. 다른 사람이 사 가면 안 되니까요.", "happy", "small_laugh"]], "r6book.flag"),
  "r6book.flag": {
    type: "effect",
    run: (s) => {
      const r = s.relationships[C];
      if (!r.promises.some((p) => p.id === "promise-revisit"))
        s.relationships[C] = { ...r, promises: [...r.promises, { id: "promise-revisit", characterId: C, content: "그 시집을 사러 다시 오기", status: "pending", madeAt: Date.now() }] };
      remember(s, "promise-revisit", "그 시집을 사러 다시 오겠다고 했다", 5, 0.4, ["시집", "약속", "다시"]);
    },
    next: "door",
  },
  ...chain(
    "r6contact",
    [[C, "연락처는… 아직요. 서점 계정은 있어요. 낭독회 공지도 거기 올라가요.", "neutral", "tilt_head"]],
    "door",
  ),
  ...chain(
    "r6confess",
    [
      [C, "…네?", "surprised", "step_back", "close"],
      [C, (s) => `${P(s)} 씨, 그 말은 고마운데요. 저는 오늘 처음 뵌 분한테 그런 대답을 할 수가 없어요.`, "worried", "look_away"],
      [C, "…조심히 가세요.", "neutral", "idle"],
    ],
    "r6confess.flag",
  ),
  "r6confess.flag": { type: "effect", run: (s) => setFlag(s, "premature_confession", true), next: "door" },
  ...chain("r6bye", [[C, "네, 조심히 가세요. 바닥 미끄러워요.", "neutral", "nod"]], "door"),

  // ── 6. 문 앞에서 ──────────────────────────────────────
  door: { type: "stage", set: { background: "street_night", camera: "wide", transition: "dip" }, sfx: "door_bell", sceneTags: ["farewell"], next: "door.cg" },
  "door.cg": { type: "effect", run: (s) => unlock(s, "cg_door"), next: "door.say" },
  ...chain(
    "door.say",
    [["narration", "문밖으로 나서자 젖은 골목이 가로등 불빛을 길게 비추고 있었다. 등 뒤에서 작은 종소리가 한 번 더 울렸다."]],
    "door.branch",
  ),
  "door.branch": {
    type: "branch",
    cases: [
      { when: (s) => flag(s, "mutual_next_meeting") === true, next: "door.warm" },
      { when: (s) => flag(s, "premature_confession") === true || stats(s).conflict >= 25, next: "door.cold" },
    ],
    otherwise: "door.neutral",
  },
  ...chain(
    "door.warm",
    [
      [C, (s) => `${P(s)} 씨.`, "happy", "lean_in"],
      [C, "…우산은 이제 필요 없겠네요. 목요일에 봐요.", "affectionate", "small_laugh", "close"],
    ],
    "epi_check",
  ),
  ...chain("door.neutral", [["narration", "돌아보니 서연이 유리문 너머에서 가볍게 고개를 숙였다."]], "epi_check"),
  ...chain("door.cold", [["narration", "돌아보았을 때, 서점의 불은 이미 하나씩 꺼지고 있었다."]], "epi_check"),
  epi_check: {
    type: "branch",
    cases: [{ when: (s) => promise(s, "promise-reading-club")?.status === "pending", next: "epi" }],
    otherwise: "end",
  },

  // ── 에필로그: 목요일 ───────────────────────────────────
  epi: {
    type: "stage",
    set: { background: "home_evening", weather: "clear", timeOfDay: "evening", character: null, camera: "wide", transition: "dip", music: "home" },
    clock: { day: 2, weekday: 4, hour: 18 },
    title: "이틀 뒤 · 목요일 저녁",
    sceneTags: ["promise_day"],
    next: "epi.say",
  },
  ...chain(
    "epi.say",
    [
      ["narration", "목요일 저녁 여섯 시 반. 나갈 준비를 하는데 휴대폰이 울렸다. 오랜 친구였다. 오늘 꼭 만나서 할 이야기가 있다고 한다."],
      ["narration", "지금 친구를 만나러 가면, 일곱 시 낭독회에는 갈 수 없다."],
    ],
    "c7",
  ),
  c7: {
    type: "choice",
    character: C,
    prompt: "어떻게 할까?",
    options: [
      {
        id: "keep",
        text: "친구에게 내일 보자고 하고, 약속대로 서점에 간다.",
        intents: ["promise"],
        effect: (s) => {
          setPromiseStatus(s, "promise-reading-club", "kept");
          bump(s, { trust: 8, intimacy: 6, excitement: 3, conflict: -5 }, "약속대로 낭독회에 온 것을 기억했다");
          remember(s, "promise-kept", "약속한 목요 낭독회에 정말로 와 주었다", 8, 0.9, ["약속", "낭독회", "목요일"]);
        },
        next: "club",
      },
      {
        id: "notice",
        text: "서점 계정으로 '오늘은 못 갈 것 같아요, 죄송해요'라고 미리 연락한다.",
        intents: ["apology", "honesty"],
        effect: (s) => {
          setPromiseStatus(s, "promise-reading-club", "cancelled_with_notice");
          bump(s, { trust: -1, excitement: -2 }, "낭독회에 못 온다는 연락을 미리 받았다");
          remember(s, "promise-notice", "낭독회에 못 온다고 미리 연락해 주었다", 6, 0.1, ["약속", "낭독회", "연락"]);
        },
        next: "notice",
      },
      {
        id: "break",
        text: "그냥 친구를 만나러 간다. 별일 아니겠지.",
        intents: ["smalltalk"],
        effect: (s) => {
          setPromiseStatus(s, "promise-reading-club", "broken");
          bump(s, { trust: -12, conflict: 12, excitement: -5 }, "약속한 낭독회에 연락 없이 오지 않아 실망했다");
          openConflict(s, "promise-broken", "약속한 낭독회에 연락 없이 오지 않았다", 7);
          remember(s, "promise-broken", "오겠다고 약속한 낭독회에 연락 없이 오지 않았다", 8, -0.9, ["약속", "낭독회", "목요일"]);
        },
        next: "empty",
      },
    ],
  },
  club: {
    type: "stage",
    set: { background: "bookstore_reading", weather: "clear", timeOfDay: "night", camera: "medium", transition: "dip", music: "reading" },
    sfx: "door_bell",
    clock: { hour: 19 },
    sceneTags: ["reading_club"],
    next: "club.cg",
  },
  "club.cg": { type: "effect", run: (s) => unlock(s, "cg_reading"), next: "club.say" },
  ...chain(
    "club.say",
    [
      ["narration", "일곱 시 이 분. 문을 열자 다섯 개의 의자가 둥글게 놓여 있었다. 하나는 비어 있었다."],
      [C, "…오셨네요. 자리, 남겨 뒀어요.", "affectionate", "small_laugh", "close"],
    ],
    "club.tea",
  ),
  "club.tea": {
    type: "branch",
    cases: [{ when: (s) => flag(s, "tea") === "no", next: "club.tea.no" }],
    otherwise: "club.read",
  },
  ...chain("club.tea.no", [[C, "오늘은 차, 사양하지 마세요. 물은 미리 끓여 놨거든요.", "happy", "tilt_head"]], "club.read"),
  ...chain(
    "club.read",
    [["narration", "낭독회는 조용히 흘러갔다. 마지막 차례에 서연이 『어떤 비는 오래 내린다』를 펼쳤다. 37쪽이었다."]],
    "club.book",
  ),
  "club.book": {
    type: "branch",
    cases: [
      { when: (s) => flag(s, "book_choice") === "spoil", next: "club.book.spoil" },
      { when: (s) => flag(s, "book_choice") === "poem", next: "club.book.poem" },
    ],
    otherwise: "club.book.card",
  },
  ...chain("club.book.spoil", [[C, "37쪽, 말로 알려 드리는 대신 오늘 읽어 드릴게요. 이건 스포일러 아니죠?", "happy", "small_laugh"]], "club.verse"),
  ...chain("club.book.poem", [[C, "시집은 잘 안 읽으신다고 하셨죠. 그래도 이 문장은 남는다고 하셔서, 골랐어요.", "shy", "look_away"]], "club.verse"),
  ...chain("club.book.card", [[C, "카드에 적었던 문장이에요. 오늘은 카드 말고, 소리로요.", "shy", "fidget"]], "club.verse"),
  ...chain(
    "club.verse",
    [
      [C, "「우산을 접는 법을 배운 날, 나는 젖는 법도 배웠다.」", "neutral", "idle", "closeup"],
      ["narration", "그녀는 읽기를 마치고, 아주 잠깐 이쪽을 보았다."],
    ],
    "club.after",
  ),
  "club.after": { type: "stage", set: { background: "bookstore_night", camera: "medium", transition: "fade", music: "warm" }, sceneTags: ["after_reading"], next: "club.after.say" },
  ...chain(
    "club.after.say",
    [
      ["narration", "사람들이 돌아가고, 의자를 정리하는 소리만 남았다."],
      [C, "정리 좀 도와주실래요? …그냥, 조금 더 이야기하고 싶어서요.", "shy", "fidget"],
    ],
    "free2",
  ),
  free2: {
    type: "free",
    character: C,
    situation:
      "목요일 밤 8시 반, 낭독회가 끝난 서점. 이틀 전 비 오는 날 처음 만난 손님이 약속대로 낭독회에 와 주었다. 서연은 기쁘지만 티를 많이 내지는 않는다. 함께 의자를 정리하며 이야기한다. 마지막에 37쪽 문장을 직접 읽어 주었다.",
    minTurns: 1,
    maxTurns: 4,
    allowedEvents: ["recommend_book", "offer_more_tea"],
    suggestions: (s) => [
      "오늘 낭독 좋았어요. 37쪽, 직접 들으니까 다르네요.",
      "약속 지키려고 친구 약속을 미뤘어요.",
      "제가 이틀 전에 뭐라고 했는지 기억해요?",
      s.relationships[C].knownFacts.length ? "제가 무슨 일 하는지 기억해요?" : "다음 주에도 와도 돼요?",
    ],
    exitLabel: "정리를 마친다",
    next: "club.end",
    abortNext: "abort",
  },
  ...chain(
    "club.end",
    [
      [C, "다음 주 목요일에도 해요. …이건 초대예요. 손님 말고, 그냥 오는 사람으로요.", "affectionate", "lean_in", "close"],
    ],
    "club.flag",
  ),
  "club.flag": { type: "effect", run: (s) => setFlag(s, "invited_again", true), next: "end" },
  ...chain(
    "notice",
    [
      ["narration", "메시지를 보내고 십 분쯤 지나 답장이 왔다."],
      ["narration", "「괜찮아요. 미리 말해 줘서 고마워요. 낭독회는 다음 주 목요일에도 해요. ― 문장 사이」"],
    ],
    "end",
  ),
  empty: {
    type: "stage",
    set: { background: "bookstore_reading", weather: "clear", timeOfDay: "night", character: C, camera: "wide", transition: "dip", music: "empty" },
    clock: { hour: 21 },
    sceneTags: ["broken_promise"],
    next: "empty.cg",
  },
  "empty.cg": { type: "effect", run: (s) => unlock(s, "cg_empty_chair"), next: "empty.say" },
  ...chain(
    "empty.say",
    [
      ["narration", "같은 시각, '문장 사이'. 낭독회가 끝날 때까지 의자 하나가 비어 있었다."],
      [C, "…그렇구나.", "sad", "look_away", "close"],
      ["narration", "서연은 비어 있던 의자를 접어 서가 옆에 세웠다."],
    ],
    "end",
  ),

  // ── 대화 중단 ────────────────────────────────────────
  ...chain(
    "abort",
    [
      [C, "오늘은 여기까지 할게요. …나가 주세요.", "angry", "step_back", "close"],
      ["narration", "문이 닫혔다. 비는 아직 그치지 않았다."],
    ],
    "abort.flag",
  ),
  "abort.flag": { type: "effect", run: (s) => setFlag(s, "boundary_crossed_hard", true), next: "end" },

  end: { type: "ending" },
};

function resolveEnding(s: GameState): EndingInfo {
  const st = stats(s);
  const club = promise(s, "promise-reading-club");
  const name = P(s);

  if (flag(s, "boundary_crossed_hard"))
    return {
      id: "after_rain",
      title: "비가 그친 뒤",
      cg: "cg_end_after",
      text: "그날 이후로 그 골목을 지나지 않았다. 가끔 비가 오면, 닫히던 유리문과 꺼지던 조명이 떠오른다. 어떤 말은 한 번 하면 다시 주워 담을 수 없다는 것을, 그 저녁에 배웠다.",
    };
  if (club?.status === "kept" && !["unresolved", "lied", "partial"].includes(String(flag(s, "misunderstanding"))) && st.conflict < 30)
    return {
      id: "next_chapter",
      title: "다음 장을 펼치면",
      cg: "cg_end_next",
      text: `비 오는 화요일에 시작된 이야기는 목요일 밤의 낭독회로 이어졌다. 서연은 다음 주 의자를 하나 더 펴 두겠다고 했다. 손님이 아니라, 그냥 오는 사람의 자리로. ${name}의 휴대폰 사진첩에는 카드 한 장이 남아 있다. 이제는 서연도 알고 있는 사진이다.`,
    };
  if (club?.status === "kept")
    return {
      id: "umbrella_distance",
      title: "우산 하나만큼의 거리",
      cg: "cg_end_umbrella",
      text: "약속대로 낭독회에 갔고, 서연은 반갑게 맞아 주었다. 하지만 그날 저녁의 대답 하나가 아직 둘 사이에 남아 있다. 서두르지 않기로 했다. 그녀가 그렇듯이.",
    };
  if (club?.status === "broken")
    return {
      id: "after_rain",
      title: "비가 그친 뒤",
      cg: "cg_end_after",
      text: "다음 주에 서점 앞을 지나갔다. 유리문 너머로 서연과 눈이 마주쳤다. 그녀는 정중하게 고개를 숙였다. 처음 만난 날보다 조금 더 먼 인사였다. 지키지 않은 약속은, 하지 않은 약속보다 무겁다.",
    };
  if (club?.status === "cancelled_with_notice")
    return {
      id: "umbrella_distance",
      title: "우산 하나만큼의 거리",
      cg: "cg_end_umbrella",
      text: "이번 목요일은 가지 못했다. 그래도 미리 보낸 메시지에 서연은 '다음 주에도 해요'라고 답했다. 문은 닫히지 않았다. 다음 목요일은, 아직 남아 있다.",
    };
  if (flag(s, "premature_confession"))
    return {
      id: "after_rain",
      title: "비가 그친 뒤",
      cg: "cg_end_after",
      text: "너무 이른 말이었다. 서연은 끝까지 정중했지만, 그 정중함이 대답이었다. 그 서점의 카드는 지금도 손글씨로 쓰이고 있을 것이다. 다만 그 문을 다시 열 이유를, 아직 찾지 못했다.",
    };
  if (["unresolved", "lied"].includes(String(flag(s, "misunderstanding"))) || st.conflict >= 25)
    return {
      id: "after_rain",
      title: "비가 그친 뒤",
      cg: "cg_end_after",
      text: "비는 그쳤고, 대답하지 못한 질문 하나가 남았다. 휴대폰 속 카드 사진을 볼 때마다 서연의 낮아진 목소리가 떠오른다. 그 사진은 지우지 않았다. 지운다고 해결될 일이 아니라는 것을 알기 때문이다.",
    };
  return {
    id: "umbrella_distance",
    title: "우산 하나만큼의 거리",
    cg: "cg_end_umbrella",
    text: `특별한 약속은 하지 않았다. 그래도 그 골목을 지날 때면 '문장 사이'의 불빛을 한 번씩 확인하게 된다. 다음에 비가 오면, 이번에는 우산을 들고 들어가 볼까. ${eunNeun(name)} 그런 생각을 한다.`,
  };
}

export const seoyeonSpring1: Scenario = {
  id: "seoyeon-spring-1",
  title: "비 오는 저녁, 문장 사이",
  character: C,
  start: "start",
  nodes,
  resolveEnding,
  albumEntries: {
    cg_card: { title: "카드 한 장", caption: "「우산을 접는 법을 배운 날, 나는 젖는 법도 배웠다.」" },
    cg_tea: { title: "보리차 두 잔", caption: "손님 없는 저녁, 카운터 옆 작은 탁자" },
    cg_door: { title: "비 그친 골목", caption: "가로등 불빛이 길게 번진 밤" },
    cg_reading: { title: "목요 낭독회", caption: "남겨 둔 의자 하나" },
    cg_empty_chair: { title: "비어 있던 의자", caption: "끝까지 아무도 앉지 않은 자리" },
    cg_end_next: { title: "엔딩 · 다음 장을 펼치면", caption: "약속을 지킨 목요일" },
    cg_end_umbrella: { title: "엔딩 · 우산 하나만큼의 거리", caption: "서두르지 않는 사이" },
    cg_end_after: { title: "엔딩 · 비가 그친 뒤", caption: "다시 열지 못한 문" },
  },
};
