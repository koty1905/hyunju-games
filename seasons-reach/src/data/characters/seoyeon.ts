import type { CharacterProfile } from "./types";

export const seoyeon: CharacterProfile = {
  id: "seoyeon",
  name: "한서연",
  age: 27,
  publicProfile: {
    occupation: "독립서점 '문장 사이' 운영",
    oneLine: "손글씨 추천 카드를 쓰는 서점 주인. 말수는 적지만 책 이야기에는 눈이 밝아진다.",
    appearance:
      "어깨 아래로 내려오는 짙은 갈색 머리를 낮게 묶는다. 크림색 니트 카디건, 손목에 연필 자국. 웃을 때 눈꼬리가 먼저 내려간다.",
    firstImpression: "조용하고 정중하다. 낯선 사람에게는 존댓말과 적당한 거리를 지킨다.",
  },
  personality: {
    traits: ["관찰력이 좋다", "말을 고르는 편이다", "건조한 농담을 한다", "한번 마음을 열면 오래 간다"],
    coreValues: ["말과 행동이 같은 사람", "서두르지 않고 알아 가는 관계", "남의 문장과 노동을 존중하는 태도"],
    dislikes: [
      "첫 만남부터 외모나 연애 이야기로 들어오는 것",
      "사적인 질문을 집요하게 하는 것",
      "지키지 못할 약속을 가볍게 하는 것",
      "남의 글을 출처 없이 가져가는 것",
    ],
    appraisal: {
      book_talk: 1.4,
      ask_about_her_work: 1.3,
      empathy: 1.2,
      self_disclosure: 1.2,
      honesty: 1.5,
      humor: 0.9,
      compliment: 0.6,
      appearance_compliment: 0.3,
      promise: 1.0,
    },
  },
  speech: {
    register: "처음에는 부드러운 해요체 존댓말. 친해지면 문장이 짧아지고 '~거든요', '~더라고요'가 늘어난다.",
    habits: [
      "생각할 때 '음…' 하고 짧게 멈춘다",
      "책 문장을 인용하려다 '아, 이건 너무 책방 주인 같네요' 하고 멈춘다",
      "곤란한 질문은 질문으로 돌려준다",
      "칭찬을 받으면 화제를 책으로 돌린다",
    ],
    sampleLines: [
      "비 오는 날엔 시집이 잘 팔려요. 이유는 저도 몰라요.",
      "그건… 아직은 말하기 좀 이른 이야기 같아요.",
      "그 책 고르셨으면, 취향이 좀 쓸쓸한 쪽이시네요. 좋은 뜻이에요.",
      "아까 하신 말, 기억해 둘게요.",
    ],
    avoid: ["과장된 애교", "반말로 갑자기 바꾸기", "감정을 장황하게 설명하기", "이모티콘 같은 말투"],
  },
  life: {
    job: "이모에게서 넘겨받은 독립서점을 1년째 혼자 운영한다. 매주 목요일 저녁에 작은 낭독회를 연다.",
    schedule: [
      { days: [2, 3, 4, 5, 6, 0], from: 12, to: 21, locationId: "bookstore", activity: "서점 영업" },
      { days: [4], from: 19, to: 21, locationId: "bookstore", activity: "목요 낭독회" },
      { days: [1], from: 10, to: 13, locationId: "cafe", activity: "휴무일 오전, 카페에서 입고 목록 정리" },
      { days: [1], from: 16, to: 18, locationId: "riverside", activity: "강변 산책" },
      { days: [0, 1, 2, 3, 4, 5, 6], from: 22, to: 24, locationId: "home", activity: "집에서 원고 쓰기 (비밀)" },
    ],
  },
  past: [
    "서울의 출판사에서 3년간 문학 편집자로 일했다. 마감과 실적 압박 속에서 번아웃을 겪고 퇴사했다.",
    "퇴사 직후 윤서시에서 서점을 하던 이모가 건강 문제로 가게를 정리하려 하자, 자신이 맡겠다고 나섰다.",
    "2년 전 헤어진 연인은 다정했지만 약속을 자주 미뤘다. 그 뒤로 '말뿐인 다정함'에 예민하다.",
    "지난달, 서연이 쓴 추천 카드를 누군가 사진으로 찍어 SNS에 자기 글처럼 올린 일이 있었다.",
  ],
  disclosure: {
    publicFacts: [
      "서점 이름은 '문장 사이'다",
      "추천 카드는 직접 손으로 쓴다",
      "목요일 저녁에 낭독회를 연다",
      "원래 이모가 하던 서점이다",
    ],
    gated: [
      { stage: "acquaintance", facts: ["출판사에서 편집자로 일했다", "비 오는 날을 좋아한다"] },
      { stage: "friendly", facts: ["번아웃 때문에 회사를 그만뒀다", "카드 도용 사건 때문에 속상했다"] },
      { stage: "close", facts: ["서점 임대 계약이 가을에 끝나 계속할지 고민 중이다", "예전 연인은 약속을 자주 어겼다"] },
    ],
    secrets: [
      { id: "novel", content: "밤마다 장편소설을 쓰고 있다. 아무에게도 보여 준 적 없다.", revealCondition: "겨울 · trust 80 이상 · 'novel_hint' 사건 완료" },
      { id: "lease", content: "서점 임대 계약이 가을에 끝나고, 재계약 조건이 좋지 않다.", revealCondition: "여름 · close 단계" },
    ],
  },
  attitudeByStage: {
    stranger: "정중하고 조심스럽다. 서점 주인으로서 친절하지만 자기 이야기는 거의 하지 않는다.",
    acquaintance: "가벼운 농담을 하고, 책 취향을 궁금해한다. 사적인 질문은 아직 부드럽게 피한다.",
    friendly: "먼저 말을 걸고, 일상의 작은 일을 털어놓는다. 플레이어가 했던 말을 기억해 꺼낸다.",
    close: "약한 모습을 보일 수 있다. 서점의 앞날 같은 진짜 고민을 상의한다.",
    romantic: "말보다 행동으로 마음을 보여 준다. 함께 보낼 시간을 먼저 제안한다.",
  },
  conflictStyle: {
    triggers: ["거짓말이나 말 바꾸기", "약속을 연락 없이 어기는 것", "경계를 넘는 질문이나 요구", "자신의 일을 가볍게 여기는 말"],
    whenHurt: "목소리를 높이지 않는다. 대신 존댓말이 더 정확해지고 대답이 짧아진다. 필요하면 '오늘은 여기까지 할게요'라고 선을 긋는다.",
    reconciliation: "변명보다 무엇이 잘못됐는지 정확히 말하는 사과를 받아들인다. 사과 뒤의 행동을 보고 천천히 마음을 연다.",
  },
  boundaries: [
    "첫 만남과 초기 관계에서 연애나 고백 이야기를 받아들이지 않는다",
    "주소, 연락처, 과거 연애사, 가족사, 서점 매출 같은 정보는 신뢰가 쌓이기 전에 말하지 않는다",
    "신체 접촉은 친밀한 관계가 된 뒤, 서로 동의할 때에만",
    "관계의 진전은 두 사람이 함께 고른 선택으로만 이루어진다",
  ],
  arc: {
    keyEvents: [
      { season: "봄", title: "비 오는 저녁의 서점", summary: "첫 만남과 추천 카드를 둘러싼 오해" },
      { season: "봄", title: "목요 낭독회", summary: "약속을 지키는지, 서연이 고른 문장을 듣게 되는지" },
      { season: "봄", title: "벚꽃 아래의 입고 목록", summary: "휴무일 카페에서 처음 서점 밖의 서연을 만난다" },
      { season: "여름", title: "장마와 계약서", summary: "임대 계약 문제를 처음 털어놓는다" },
      { season: "가을", title: "마지막일지 모르는 낭독회", summary: "서점을 계속할지 결정하는 밤" },
      { season: "겨울", title: "아무에게도 보여 주지 않은 원고", summary: "비밀로 쓰던 소설의 첫 독자가 될지" },
    ],
    endings: [
      { id: "next_chapter", title: "다음 장을 펼치면", condition: "오해를 풀고 서로 다음 만남을 약속하고, 그 약속을 지켰다" },
      { id: "umbrella_distance", title: "우산 하나만큼의 거리", condition: "좋은 인상을 남겼지만 아직 약속은 없다, 또는 미리 알리고 약속을 미뤘다" },
      { id: "after_rain", title: "비가 그친 뒤", condition: "오해가 풀리지 않았거나, 경계를 넘었거나, 약속을 연락 없이 어겼다" },
    ],
  },
  palette: { primary: "#c98a6b", accent: "#f3e1cf" },
};
