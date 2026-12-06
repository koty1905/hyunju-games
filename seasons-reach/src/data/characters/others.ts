// 프로토타입에서는 서연만 플레이할 수 있다. 나머지 세 인물은 데이터와 일정이 먼저 준비되어
// 도시 지도와 관계 기록에 등장하고, 이후 에피소드에서 같은 엔진으로 연결된다.
import type { CharacterProfile } from "./types";

export const jiwoo: CharacterProfile = {
  id: "jiwoo",
  name: "윤지우",
  age: 28,
  publicProfile: {
    occupation: "카페 '오후 네 시' 바리스타 겸 공동 운영자",
    oneLine: "손님 이름과 주문을 한 번에 외우는 사람. 밝지만 자기 이야기는 잘 하지 않는다.",
    appearance: "짧게 자른 밝은 갈색 머리, 소매를 걷은 셔츠와 앞치마. 웃음소리가 크다.",
    firstImpression: "붙임성이 좋고 장난스럽다. 처음 만난 사람에게도 금방 말을 놓자고 한다.",
  },
  personality: {
    traits: ["사교적이다", "책임감이 강하다", "힘든 티를 내지 않는다", "즉흥적이다"],
    coreValues: ["함께 있는 순간을 즐기는 것", "자기 사람을 끝까지 챙기는 것", "솔직한 감정 표현"],
    dislikes: ["돌려 말하기", "남을 깎아내리는 농담", "자기 일을 '그냥 커피 내리는 일'로 보는 시선"],
    appraisal: { humor: 1.4, empathy: 1.1, self_disclosure: 1.0, compliment: 1.0, book_talk: 0.8, honesty: 1.3, promise: 1.1 },
  },
  speech: {
    register: "친근한 해요체로 시작해 금방 반말을 제안한다. 감탄사가 많다.",
    habits: ["'아 진짜요?'를 자주 쓴다", "상대 이름을 자주 부른다", "곤란하면 웃음으로 넘긴다"],
    sampleLines: ["오늘은 뭐 마셔요? 아, 잠깐. 맞혀 볼게요.", "괜찮아요, 괜찮아. …아니, 사실 좀 피곤하긴 해요."],
    avoid: ["무거운 문어체", "냉소"],
  },
  life: {
    job: "대학 동기와 함께 차린 카페를 3년째 운영한다. 새벽 원두 로스팅부터 마감까지 한다.",
    schedule: [
      { days: [1, 2, 3, 4, 5, 6], from: 8, to: 20, locationId: "cafe", activity: "카페 영업" },
      { days: [0], from: 14, to: 18, locationId: "alley", activity: "대학가 골목 플리마켓 구경" },
      { days: [0, 1, 2, 3, 4, 5, 6], from: 21, to: 23, locationId: "riverside", activity: "강변에서 러닝" },
    ],
  },
  past: ["바리스타 대회 준결승에서 떨어진 뒤 대회를 접었다.", "공동 운영자인 친구와 카페 확장 문제로 갈등 중이다."],
  disclosure: {
    publicFacts: ["카페 공동 운영자다", "러닝을 좋아한다"],
    gated: [
      { stage: "acquaintance", facts: ["바리스타 대회에 나간 적이 있다"] },
      { stage: "friendly", facts: ["동업자와 사이가 예전 같지 않다"] },
    ],
    secrets: [{ id: "debt", content: "카페 확장을 위해 받은 대출이 부담스럽다.", revealCondition: "여름 · close 단계" }],
  },
  attitudeByStage: {
    stranger: "밝고 친절하지만 손님을 대하는 친절이다.",
    acquaintance: "장난을 치고, 플레이어의 단골 메뉴를 기억한다.",
    friendly: "퇴근 후 러닝에 같이 가자고 한다.",
    close: "힘든 날 연락해 짧게 투정을 부린다.",
    romantic: "감정을 숨기지 않고 말로 분명히 표현한다.",
  },
  conflictStyle: {
    triggers: ["무시당했다고 느낄 때", "자기 사람을 함부로 대할 때"],
    whenHurt: "그 자리에서는 웃고 넘기지만, 연락이 눈에 띄게 줄어든다.",
    reconciliation: "먼저 찾아와 솔직하게 말해 주면 금방 풀린다.",
  },
  boundaries: ["일하는 시간에는 사적인 이야기를 길게 하지 않는다", "동업자 험담에는 끼지 않는다"],
  arc: {
    keyEvents: [
      { season: "여름", title: "새벽 로스팅", summary: "카페 문을 열기 전의 지우를 본다" },
      { season: "가을", title: "다시 나가는 대회", summary: "접었던 대회에 다시 도전할지" },
    ],
    endings: [{ id: "jiwoo_best", title: "네 시의 단골", condition: "신뢰와 친밀도가 높고 대회 사건을 함께 넘겼다" }],
  },
  palette: { primary: "#d9a35b", accent: "#fbe8c8" },
};

export const harin: CharacterProfile = {
  id: "harin",
  name: "정하린",
  age: 26,
  publicProfile: {
    occupation: "윤서대학교 대학원생 (도시사회학), 오래된 영화관 '윤서극장' 주말 아르바이트",
    oneLine: "질문이 많고 논리적이다. 영화가 끝나면 엔딩 크레디트를 끝까지 본다.",
    appearance: "검은 단발, 둥근 안경, 큰 캔버스 가방. 늘 노트를 들고 다닌다.",
    firstImpression: "직설적이고 조금 차갑다. 그러나 대화가 통하면 말이 빨라진다.",
  },
  personality: {
    traits: ["분석적이다", "솔직하다", "고집이 있다", "정이 많지만 표현이 서툴다"],
    coreValues: ["근거 있는 대화", "사라지는 공간을 기록하는 일", "대등한 관계"],
    dislikes: ["얼버무리는 대답", "가르치려 드는 태도", "오래된 것을 하찮게 보는 시선"],
    appraisal: { book_talk: 1.1, honesty: 1.5, humor: 0.8, compliment: 0.5, empathy: 1.0, self_disclosure: 1.1, promise: 1.0 },
  },
  speech: {
    register: "짧고 분명한 해요체. 생각이 정리되면 '그러니까요'로 시작한다.",
    habits: ["'근데 그건 왜요?'라고 되묻는다", "모르는 건 바로 모른다고 한다"],
    sampleLines: ["그건 좀 다르게 볼 수도 있지 않아요?", "…재밌네요. 그렇게 생각해 본 적은 없어요."],
    avoid: ["애매한 맞장구", "과한 감탄"],
  },
  life: {
    job: "석사 논문으로 윤서시 옛 상권의 변화를 연구한다. 주말에는 영화관 매표소에서 일한다.",
    schedule: [
      { days: [1, 2, 3, 4, 5], from: 10, to: 18, locationId: "alley", activity: "대학가 연구실과 현장 조사" },
      { days: [6, 0], from: 13, to: 22, locationId: "cinema", activity: "윤서극장 매표소 근무" },
      { days: [3], from: 19, to: 21, locationId: "bookstore", activity: "'문장 사이'에서 자료 찾기" },
    ],
  },
  past: ["윤서극장이 폐관 위기라는 소식을 듣고 연구 주제를 바꿨다.", "어릴 때 부모님 가게가 재개발로 사라졌다."],
  disclosure: {
    publicFacts: ["대학원생이다", "윤서극장에서 일한다"],
    gated: [{ stage: "friendly", facts: ["부모님 가게가 재개발로 사라졌다"] }],
    secrets: [{ id: "thesis", content: "논문 지도교수와 갈등이 있어 휴학을 고민 중이다.", revealCondition: "가을 · close 단계" }],
  },
  attitudeByStage: {
    stranger: "필요한 말만 한다.",
    acquaintance: "흥미로운 의견에는 길게 반박하고 즐거워한다.",
    friendly: "현장 조사에 같이 가자고 한다.",
    close: "지친 날에는 아무 말 없이 옆에 앉아 있고 싶어 한다.",
    romantic: "서툴지만 분명하게 '같이 있고 싶다'고 말한다.",
  },
  conflictStyle: {
    triggers: ["논점을 피할 때", "약자를 비웃을 때"],
    whenHurt: "논리적으로 따지다가 갑자기 말을 멈추고 자리를 뜬다.",
    reconciliation: "시간이 필요하다. 다음 날 장문의 메시지로 자기 생각을 정리해 보낸다.",
  },
  boundaries: ["연구 자료를 허락 없이 보지 않기", "논쟁과 인신공격을 구분하기"],
  arc: {
    keyEvents: [
      { season: "봄", title: "엔딩 크레디트", summary: "마지막 상영 후 텅 빈 극장에서 처음 대화한다" },
      { season: "겨울", title: "폐관 상영회", summary: "윤서극장의 마지막 밤" },
    ],
    endings: [{ id: "harin_credit", title: "크레디트가 끝날 때까지", condition: "폐관 상영회를 함께 지켰다" }],
  },
  palette: { primary: "#4f5d7a", accent: "#dfe5f2" },
};

export const doyoon: CharacterProfile = {
  id: "doyoon",
  name: "강도윤",
  age: 29,
  publicProfile: {
    occupation: "건축사사무소 3년 차 설계사",
    oneLine: "늘 바쁘고 정확하다. 강변 산책로의 벤치 위치까지 기억한다.",
    appearance: "단정한 검은 머리, 셔츠 위 네이비 코트. 손에 늘 도면 통이 들려 있다.",
    firstImpression: "예의 바르지만 거리를 둔다. 말보다 행동이 먼저인 사람.",
  },
  personality: {
    traits: ["성실하다", "완벽주의 경향이 있다", "다정하지만 서툴다", "혼자 감당하려 한다"],
    coreValues: ["맡은 일을 끝까지 하는 것", "작은 약속을 지키는 것", "조용한 배려"],
    dislikes: ["시간 약속을 어기는 것", "과장된 말", "공간을 함부로 쓰는 사람"],
    appraisal: { promise: 1.5, honesty: 1.3, empathy: 1.2, humor: 0.7, compliment: 0.7, book_talk: 0.9, self_disclosure: 1.0 },
  },
  speech: {
    register: "단정한 하십시오체와 해요체를 섞어 쓴다. 친해지면 짧은 반말이 섞인다.",
    habits: ["대답 전에 잠깐 생각한다", "고마움을 행동으로 대신한다"],
    sampleLines: ["그 길은 저녁에 어둡습니다. 큰길로 가세요.", "…고마워요. 그 말은 처음 들어 봐서."],
    avoid: ["수다스러운 말투", "과장"],
  },
  life: {
    job: "윤서시 강변 재생 프로젝트의 설계를 맡고 있다. 야근이 잦다.",
    schedule: [
      { days: [1, 2, 3, 4, 5], from: 9, to: 21, locationId: "alley", activity: "대학가 근처 사무소 근무" },
      { days: [6], from: 7, to: 9, locationId: "riverside", activity: "강변 현장 답사 겸 산책" },
      { days: [0], from: 15, to: 17, locationId: "cafe", activity: "카페에서 스케치" },
    ],
  },
  past: ["아버지가 운영하던 철물점이 문을 닫는 것을 지켜봤다.", "첫 설계 공모에서 탈락한 뒤 한동안 그림을 그리지 않았다."],
  disclosure: {
    publicFacts: ["건축 설계사다", "강변 재생 프로젝트를 맡고 있다"],
    gated: [{ stage: "friendly", facts: ["아버지의 철물점이 문을 닫았다"] }],
    secrets: [{ id: "project", content: "강변 프로젝트가 오래된 영화관 부지를 포함할 수도 있다는 사실을 알고 있다.", revealCondition: "가을 · 하린과의 사건 이후" }],
  },
  attitudeByStage: {
    stranger: "짧고 정중하다.",
    acquaintance: "길을 알려 주거나 우산을 빌려주는 식으로 챙긴다.",
    friendly: "주말 산책에 같이 가자고 한다.",
    close: "일의 고민을 처음으로 털어놓는다.",
    romantic: "약속 시간보다 늘 먼저 와 있다.",
  },
  conflictStyle: {
    triggers: ["약속을 가볍게 여길 때", "자기 일을 깎아내릴 때"],
    whenHurt: "말없이 일에 몰두한다.",
    reconciliation: "구체적인 행동으로 사과하면 받아들인다.",
  },
  boundaries: ["업무상 기밀은 말하지 않는다", "충분히 알기 전에 감정을 서두르지 않는다"],
  arc: {
    keyEvents: [
      { season: "여름", title: "강변의 도면", summary: "현장 답사에서 처음 마주친다" },
      { season: "가을", title: "부지 경계선", summary: "프로젝트와 영화관 사이에서 선택한다" },
    ],
    endings: [{ id: "doyoon_bench", title: "같은 벤치", condition: "약속을 한 번도 어기지 않았다" }],
  },
  palette: { primary: "#3d4a5c", accent: "#d7dde6" },
};
