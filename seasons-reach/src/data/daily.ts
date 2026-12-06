import type { CharacterId } from "../shared/schema";

export interface DailyMoment {
  id: string;
  character: CharacterId;
  title: string;
  place: string;
  time: string;
  outfit: string;
  art: string;
  kind: "portrait" | "scene";
  background: string;
  lines: string[];
  choices: { text: string; reply: string }[];
}

// 본편과 별도로 만나는 짧은 일상. 선택 결과는 이 장면 안에서만 이어진다.
export const DAILY_MOMENTS: DailyMoment[] = [
  {
    id: "seoyeon-default", character: "seoyeon", title: "문을 열기 전", place: "문장 사이", time: "오전 11:50", outfit: "크림 카디건", art: "seoyeon-default", kind: "portrait", background: "bookstore_evening",
    lines: ["서가 사이로 볕이 들어온다. 서연은 아직 뒤집지 않은 영업 팻말을 바라본다.", "조금 일찍 오셨네요. 괜찮아요. 저도 방금 커피를 내렸거든요."],
    choices: [{ text: "천천히 둘러봐도 될까요?", reply: "네. 아직 정리 안 된 책은… 제가 읽다 둔 거예요. 그것도 보셔도 돼요." }, { text: "창가 책부터 볼게요.", reply: "그쪽이 오늘 제일 따뜻해요. 책보다 자리가 먼저 마음에 들 수도 있겠네요." }],
  },
  {
    id: "seoyeon-recommend", character: "seoyeon", title: "한 문장 건네기", place: "문장 사이", time: "오후 4:20", outfit: "카디건 · 책 추천", art: "seoyeon-recommend", kind: "portrait", background: "bookstore_evening",
    lines: ["서연이 책 한 권을 펼친다. 접힌 자국 옆에서 손가락이 멈춘다.", "이 대목은 소리 내서 읽으면 조금 달라요. 읽어 드릴까요?"],
    choices: [{ text: "네, 듣고 싶어요.", reply: "…막상 읽으려니까 긴장되네요. 서점 주인인데도요." }, { text: "같이 한 줄씩 읽을까요?", reply: "좋아요. 그럼 긴 문장은 제가 맡을게요. 익숙한 척은 해야 하니까." }],
  },
  {
    id: "seoyeon-rain", character: "seoyeon", title: "우산을 접는 시간", place: "서점 앞 골목", time: "저녁 8:45", outfit: "봄 트렌치코트", art: "seoyeon-rain", kind: "portrait", background: "street_rain",
    lines: ["빗소리가 잦아들었다. 서연이 문을 잠그고 접은 우산을 들어 보인다.", "아까보다 공기가 달라졌네요. 큰길까지 같이 걸으실래요?"],
    choices: [{ text: "물웅덩이만 조심해서요.", reply: "그 말 하시는 동안 이미 하나 밟으셨어요. …못 본 걸로 해 드릴게요." }, { text: "조금 천천히 걸어요.", reply: "네. 오늘은 늦게 가도 되는 날 같아요." }],
  },
  {
    id: "seoyeon-reading", character: "seoyeon", title: "목요 낭독회", place: "문장 사이 · 작은 탁자", time: "목요일 저녁 7:30", outfit: "장밋빛 블라우스", art: "seoyeon-reading", kind: "scene", background: "bookstore_reading",
    lines: ["마지막 책장이 넘어가고, 탁자 위의 불빛만 남았다.", "오늘 읽은 문장 중에, 하나쯤은 가져가셔도 좋겠어요. 마음에요."],
    choices: [{ text: "마지막 문장이 오래 남네요.", reply: "저도요. 사실 그 문장을 읽으려고 앞의 페이지를 골랐어요." }, { text: "다음에도 이 자리에 앉아도 돼요?", reply: "네. 그 의자는 늘 그 자리에 있어요. …저도요." }],
  },
  {
    id: "jiwoo-default", character: "jiwoo", title: "늘 마시던 걸로?", place: "오후 네 시", time: "오후 3:50", outfit: "바리스타 앞치마", art: "jiwoo-default", kind: "portrait", background: "cafe",
    lines: ["컵이 내려앉는 소리와 함께 지우가 고개를 든다.", "오늘은 맞혀 볼게요. 지난번이랑 같은 거? 아니면 기분 바뀌었어요?"],
    choices: [{ text: "지우 씨 추천으로 주세요.", reply: "오, 책임이 무거운데요. 그럼 오늘 볶은 걸로. 제가 먼저 마셔 봤거든요." }, { text: "오늘은 따뜻한 걸로요.", reply: "좋아요. 손부터 녹여요. 자리도 창가보다 안쪽이 따뜻해요." }],
  },
  {
    id: "jiwoo-casual", character: "jiwoo", title: "앞치마 없는 일요일", place: "대학가 플리마켓", time: "일요일 오후 2:10", outfit: "세이지 린넨 셔츠", art: "jiwoo-casual", kind: "portrait", background: "alley",
    lines: ["멀리서 손을 흔드는 지우는 평소보다 가벼운 차림이다.", "저 쉬는 날이라고 못 알아본 건 아니죠? 오늘은 커피 얘기 안 할 거예요. 아마도."],
    choices: [{ text: "뭐 보러 왔어요?", reply: "컵이요. …방금 커피 얘기 안 한다고 했는데, 벌써 실패했네." }, { text: "같이 구경해요.", reply: "좋아요. 대신 제가 쓸데없는 거 사려고 하면 한 번만 말려 줘요. 두 번은 싫고." }],
  },
  {
    id: "jiwoo-running", character: "jiwoo", title: "한 바퀴만 더", place: "강변 산책로", time: "저녁 9:05", outfit: "테라코타 러닝 재킷", art: "jiwoo-running", kind: "portrait", background: "riverside",
    lines: ["지우가 걸음을 늦추고 물병을 든 손을 흔든다.", "마지막 한 바퀴라고 한 지 세 바퀴째예요. 이제 진짜 끝!"],
    choices: [{ text: "마지막은 걸을까요?", reply: "완전 찬성. 사실 그 말 해 주길 기다렸어요." }, { text: "오늘 하루는 어땠어요?", reply: "바빴어요. 근데 지금 물어봐 주니까, 그냥 바빴던 날로 끝나진 않겠네요." }],
  },
  {
    id: "jiwoo-roasting", character: "jiwoo", title: "아직 문을 열기 전", place: "오후 네 시 · 로스팅실", time: "새벽 6:20", outfit: "허니색 작업 셔츠", art: "jiwoo-roasting", kind: "scene", background: "cafe",
    lines: ["창밖은 푸르고, 작업등 아래의 원두만 따뜻한 빛이다.", "이 냄새는 문 열고 나면 조금 달라져요. 지금이 제일 좋아요."],
    choices: [{ text: "아침을 함께 시작하는 기분이네요.", reply: "그러네요. 늘 혼자 켜던 불인데, 오늘은 좀 덜 졸려요." }, { text: "첫 잔은 지우 씨가 마셔요.", reply: "어, 그거 좋은 규칙이다. 그럼 두 번째 잔은 제가 내려 드릴게요." }],
  },
  {
    id: "harin-default", character: "harin", title: "각주 밖의 이야기", place: "문장 사이", time: "수요일 저녁 7:10", outfit: "슬레이트 니트", art: "harin-default", kind: "portrait", background: "bookstore_evening",
    lines: ["하린은 책에 꽂힌 종이들을 정리하다가 잠깐 고개를 든다.", "자료 찾으러 왔는데 자꾸 다른 책을 읽게 되네요. 이것도 연구라고 할 수 있을까요?"],
    choices: [{ text: "우연히 찾은 것도 자료가 되겠죠.", reply: "근거는 약한데… 지금은 그 말이 마음에 드네요." }, { text: "어떤 책인데요?", reply: "사라진 극장들 이야기요. 사진보다 사람들 기억이 더 자세해서, 계속 읽게 돼요." }],
  },
  {
    id: "harin-cinema", character: "harin", title: "두 장의 표", place: "윤서극장 매표소", time: "토요일 오후 1:40", outfit: "극장 근무 카디건", art: "harin-cinema", kind: "portrait", background: "cinema",
    lines: ["하린이 표 두 장의 모서리를 가지런히 맞춘다.", "처음 오셨으면 가운데보다 한 줄 뒤가 좋아요. 이 극장은 화면이 좀 높거든요."],
    choices: [{ text: "하린 씨가 좋아하는 자리로요.", reply: "그럼 가운데서 두 칸 왼쪽. 왜냐고 묻기 전에 말하는데, 그냥 거기가 편해요." }, { text: "끝까지 보고 나올게요.", reply: "크레디트까지요? …그럼 불은 천천히 켤게요." }],
  },
  {
    id: "harin-fieldwork", character: "harin", title: "지도에 없는 것", place: "대학가 옛 골목", time: "오후 2:30", outfit: "카키 필드 재킷", art: "harin-fieldwork", kind: "portrait", background: "alley",
    lines: ["하린의 노트에는 길 이름보다 작은 가게 이름이 더 많다.", "여기 벤치, 지도에는 안 나오는데 동네 분들은 다 알아요. 그런 걸 적고 있어요."],
    choices: [{ text: "사람들이 머문 자리군요.", reply: "네. 건물만 남겨 놓으면 알 수 없는 것들이 있더라고요." }, { text: "한 곳 더 같이 찾아볼까요?", reply: "좋아요. 대신 빨리 걷지는 말아요. 놓치는 게 많아서." }],
  },
  {
    id: "harin-credits", character: "harin", title: "불이 켜지기 전에", place: "윤서극장 객석", time: "마지막 상영 뒤", outfit: "버건디 카디건", art: "harin-credits", kind: "scene", background: "cinema",
    lines: ["객석이 비어 가고, 스크린의 빛이 안경에 작게 번진다.", "조금만 더 앉아 있어도 돼요. 끝났다고 바로 일어날 필요는 없잖아요."],
    choices: [{ text: "가장 좋았던 장면이 있어요?", reply: "아무 말 없이 문을 잡아 주던 데요. 영화는 큰일보다 그런 걸 잘 기억하게 하네요." }, { text: "같이 기다릴게요.", reply: "…네. 둘이면 이 시간이 덜 길 것 같아요." }],
  },
  {
    id: "doyoon-default", character: "doyoon", title: "조금 이른 약속", place: "강변 산책로", time: "토요일 오전 8:50", outfit: "네이비 코트", art: "doyoon-default", kind: "portrait", background: "riverside",
    lines: ["도윤은 약속한 벤치 옆에 먼저 와 있다.", "늦지 않으셨어요. 제가 조금 일찍 왔습니다. 이 시간엔 길이 조용해서요."],
    choices: [{ text: "많이 기다렸어요?", reply: "아니요. 강을 보고 있었어요. 기다리는 기분은 아니었습니다." }, { text: "어느 쪽으로 걸을까요?", reply: "왼쪽이 볕이 듭니다. 아직 바람이 차니까 그쪽으로 가죠." }],
  },
  {
    id: "doyoon-office", character: "doyoon", title: "도면의 빈자리", place: "대학가 설계실", time: "오후 6:15", outfit: "소매 걷은 셔츠", art: "doyoon-office", kind: "portrait", background: "home_evening",
    lines: ["도윤이 연필 끝으로 도면의 빈 사각형을 가리킨다.", "여기는 아직 비워 뒀어요. 사람들이 어떻게 쓰는지 먼저 보고 싶어서요."],
    choices: [{ text: "쉴 수 있는 곳이면 좋겠어요.", reply: "네. 아무것도 하지 않아도 되는 자리. 설계할 때 자꾸 잊게 되는 부분입니다." }, { text: "도윤 씨도 쉬어야 하지 않아요?", reply: "…그 말은 예상 못 했네요. 커피 대신, 잠깐 밖에 다녀오겠습니다." }],
  },
  {
    id: "doyoon-weekend", character: "doyoon", title: "일요일의 속도", place: "강변 산책로", time: "일요일 오후 4:00", outfit: "가벼운 니트", art: "doyoon-weekend", kind: "portrait", background: "riverside",
    lines: ["도면 통 대신 접은 재킷을 든 도윤이 길 한쪽을 가리킨다.", "오늘은 목적지 없이 걸어 보려고요. 잘 되지는 않지만."],
    choices: [{ text: "길을 제가 골라도 돼요?", reply: "네. 오늘은 따라가 보겠습니다. 그게 더 어려운 일일지도 모르겠네요." }, { text: "저 벤치에서 쉬었다 가요.", reply: "좋아요. 마침 그 말을 하려던 참이었어요." }],
  },
  {
    id: "doyoon-sketch", character: "doyoon", title: "선을 고르는 오후", place: "윤서강 벤치", time: "봄 오후 4:40", outfit: "스톤 그레이 니트", art: "doyoon-sketch", kind: "scene", background: "riverside",
    lines: ["연필이 잠깐 멈춘다. 도윤이 그림보다 오래 강을 바라본다.", "잘 그리는 것보다, 오래 보는 게 더 어렵네요."],
    choices: [{ text: "어떤 걸 남기고 싶어요?", reply: "지금 빛이요. 그리고… 여기 앉아 있던 시간도요." }, { text: "그리는 동안 옆에 있어도 될까요?", reply: "네. 조용히 계시지 않아도 됩니다. 이야기하면서 그려도 좋아요." }],
  },
];
