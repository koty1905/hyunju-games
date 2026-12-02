// 윤서시의 장소, 계절, 에피소드 구성.
export interface LocationInfo {
  id: string;
  name: string;
  description: string;
  // 지도 위 좌표 (0~100%)
  map: { x: number; y: number };
  background: string;
}

export const LOCATIONS: LocationInfo[] = [
  { id: "bookstore", name: "독립서점 '문장 사이'", description: "골목 끝 2층 건물 1층. 나무 서가와 손글씨 카드가 있는 작은 서점.", map: { x: 30, y: 38 }, background: "bookstore" },
  { id: "cafe", name: "카페 '오후 네 시'", description: "창이 넓은 작은 카페. 오후 네 시쯤 햇빛이 가장 깊게 들어온다.", map: { x: 55, y: 30 }, background: "cafe" },
  { id: "riverside", name: "강변 산책로", description: "윤서강을 따라 이어진 산책로. 봄이면 벚꽃이, 겨울이면 바람이 많다.", map: { x: 72, y: 70 }, background: "riverside" },
  { id: "alley", name: "대학가 골목", description: "윤서대학교 앞 골목. 오래된 분식집과 새 술집이 섞여 있다.", map: { x: 42, y: 62 }, background: "alley" },
  { id: "cinema", name: "윤서극장", description: "1978년에 문을 연 단관 극장. 지금은 주말에만 상영한다.", map: { x: 18, y: 66 }, background: "cinema" },
  { id: "home", name: "주인공의 집", description: "강 건너 오래된 빌라 3층. 창밖으로 다리가 보인다.", map: { x: 84, y: 28 }, background: "home" },
];

export function getLocation(id: string): LocationInfo {
  const loc = LOCATIONS.find((l) => l.id === id);
  if (!loc) throw new Error(`알 수 없는 장소: ${id}`);
  return loc;
}

export type Season = "spring" | "summer" | "autumn" | "winter";
export const SEASON_LABEL: Record<Season, string> = { spring: "봄", summer: "여름", autumn: "가을", winter: "겨울" };

export interface EpisodeInfo {
  id: string;
  season: Season;
  number: number;
  title: string;
  summary: string;
  // 각 에피소드의 필수 요소 (G. 스토리 구조)
  beats: { inciting: string; daily: string; freeTalk: string; keyChoice: string; consequence: string };
  playable: boolean;
  scenarioId?: string;
}

export const EPISODES: EpisodeInfo[] = [
  {
    id: "spring-1", season: "spring", number: 1, title: "비 오는 저녁, 문장 사이", playable: true, scenarioId: "seoyeon-spring-1",
    summary: "비를 피해 들어간 서점에서 서연을 만난다.",
    beats: {
      inciting: "갑작스러운 비, 문 닫기 직전의 서점",
      daily: "손글씨 추천 카드와 책 이야기",
      freeTalk: "차를 마시며 서로를 알아 가는 대화",
      keyChoice: "카드 사진을 둘러싼 오해에 어떻게 답하는가",
      consequence: "목요 낭독회 약속 여부 → 봄 2화의 출발점",
    },
  },
  {
    id: "spring-2", season: "spring", number: 2, title: "목요 낭독회", playable: false,
    summary: "약속한 낭독회. 서연이 고른 문장을 듣는다.",
    beats: { inciting: "낭독회 당일 야근 연락", daily: "낭독회 단골들과의 대화", freeTalk: "낭독회가 끝난 뒤 정리하며", keyChoice: "어떤 문장을 낭독할지", consequence: "서연의 휴무일 약속" },
  },
  {
    id: "spring-3", season: "spring", number: 3, title: "벚꽃 아래의 입고 목록", playable: false,
    summary: "휴무일 오전, 카페 '오후 네 시'에서 서점 밖의 서연을 만난다. 지우와도 처음 인사한다.",
    beats: { inciting: "카페에서의 우연한 만남", daily: "입고 목록 고르기", freeTalk: "강변 산책", keyChoice: "서연의 편집자 시절 이야기에 어떻게 반응하는가", consequence: "여름 장의 신뢰 기준" },
  },
  { id: "summer-1", season: "summer", number: 1, title: "장마와 계약서", playable: false, summary: "서점 임대 계약 이야기를 처음 듣는다.", beats: { inciting: "누수", daily: "서점 정리", freeTalk: "비 그친 밤", keyChoice: "조언할 것인가 들어 줄 것인가", consequence: "close 단계 진입 여부" } },
  { id: "summer-2", season: "summer", number: 2, title: "새벽 로스팅", playable: false, summary: "지우의 카페, 문을 열기 전.", beats: { inciting: "새벽 연락", daily: "로스팅", freeTalk: "카페 테라스", keyChoice: "지우의 고민", consequence: "지우 루트 개방" } },
  { id: "summer-3", season: "summer", number: 3, title: "강변의 도면", playable: false, summary: "강변 현장 답사에서 도윤을 만난다.", beats: { inciting: "현장 답사", daily: "산책", freeTalk: "벤치", keyChoice: "프로젝트에 대한 의견", consequence: "도윤 루트 개방" } },
  { id: "autumn-1", season: "autumn", number: 1, title: "엔딩 크레디트", playable: false, summary: "윤서극장의 마지막 상영 뒤.", beats: { inciting: "폐관 소식", daily: "매표소", freeTalk: "빈 극장", keyChoice: "하린의 연구를 도울 것인가", consequence: "하린 루트 개방" } },
  { id: "autumn-2", season: "autumn", number: 2, title: "부지 경계선", playable: false, summary: "강변 프로젝트와 영화관이 맞닿는다.", beats: { inciting: "도면 유출", daily: "회의", freeTalk: "골목", keyChoice: "누구 편에 설 것인가", consequence: "갈등 구조" } },
  { id: "autumn-3", season: "autumn", number: 3, title: "마지막일지 모르는 낭독회", playable: false, summary: "서연이 서점을 계속할지 결정한다.", beats: { inciting: "재계약 통보", daily: "낭독회 준비", freeTalk: "문 닫은 뒤", keyChoice: "서연의 결정에 대한 태도", consequence: "겨울 장 분기" } },
  { id: "winter-1", season: "winter", number: 1, title: "폐관 상영회", playable: false, summary: "윤서극장의 마지막 밤.", beats: { inciting: "초대장", daily: "상영회", freeTalk: "크레디트", keyChoice: "누구와 함께 볼 것인가", consequence: "관계 확정 준비" } },
  { id: "winter-2", season: "winter", number: 2, title: "아무에게도 보여 주지 않은 원고", playable: false, summary: "서연의 비밀 원고.", beats: { inciting: "원고 발견", daily: "겨울 서점", freeTalk: "눈 오는 밤", keyChoice: "첫 독자가 될 것인가", consequence: "엔딩 조건" } },
  { id: "winter-3", season: "winter", number: 3, title: "너에게 닿는 계절", playable: false, summary: "네 계절의 선택이 모이는 마지막 이야기.", beats: { inciting: "첫눈", daily: "각자의 겨울", freeTalk: "마지막 대화", keyChoice: "상호적 관계 선택", consequence: "엔딩" } },
];

// 게임 안의 시간. 인물들의 일상은 이 시계에 따라 플레이어와 무관하게 흘러간다.
export interface WorldClock {
  day: number; // 게임 시작 후 경과 일수
  weekday: number; // 0(일)~6(토)
  hour: number;
  season: Season;
  weather: "clear" | "rain" | "cloudy" | "snow";
}

export const START_CLOCK: WorldClock = { day: 0, weekday: 2, hour: 20, season: "spring", weather: "rain" };

export const WEEKDAY_LABEL = ["일", "월", "화", "수", "목", "금", "토"];
