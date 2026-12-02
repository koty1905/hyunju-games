// 플레이어 발화를 결정적으로 해석하는 규칙 기반 판별기.
// AI가 있든 없든 관계 변화의 "근거"는 이 판별 결과에서 나온다. AI는 그 위에 작은 조정만 제안한다.

export const INTENTS = [
  "greeting",
  "farewell",
  "thanks",
  "book_talk",
  "ask_about_her_work",
  "ask_about_her",
  "personal_probe",
  "compliment",
  "appearance_compliment",
  "confession",
  "romance_demand",
  "physical_advance",
  "hostile",
  "empathy",
  "self_disclosure",
  "apology",
  "honesty",
  "denial",
  "defensive",
  "rude",
  "humor",
  "promise",
  "meta_skip",
  "weather_talk",
  "agreement",
  "question",
  "smalltalk",
] as const;
export type Intent = (typeof INTENTS)[number];

export interface PlayerFactClaim {
  key: "job" | "age" | "name" | "visit" | "like";
  value: string;
  quote: string;
}

export interface IntentResult {
  intents: Intent[];
  facts: PlayerFactClaim[];
  // 질문이 겨냥한 사적 정보 범주 (주소, 연애사 등)
  probeTopics: string[];
  topics: string[];
}

const compact = (s: string) => s.replace(/\s+/g, "");

interface Rule {
  intent: Intent;
  patterns: RegExp[];
}

// 띄어쓰기가 들쭉날쭉한 입력을 위해 공백을 지운 문장에 맞춘다.
const RULES: Rule[] = [
  { intent: "greeting", patterns: [/^(안녕|안녕하세요|처음뵙|반가워|반갑습니다|반가워요)/, /^(저기요|실례합니다)/] },
  { intent: "farewell", patterns: [/(가볼게요|가보겠습니다|가봐야|이만|안녕히|다음에봬|들어가세요|잘있어|먼저갈게)/] },
  { intent: "thanks", patterns: [/(고마워|고맙습니다|감사합니다|감사해요|땡큐)/] },
  {
    intent: "book_talk",
    patterns: [/(책|소설|시집|에세이|작가|문장|읽었|읽어|읽는|구절|추천|카드|장르|서가|페이지|도서|낭독|출판|번역|시인|단편|장편|추리|SF|판타지)/i],
  },
  {
    intent: "ask_about_her_work",
    patterns: [/(서점(은|을|을어떻게|하신|운영|하게|하시|열|차리|일)|사장님|운영하|여기(는|서)일|언제부터|왜서점|카드(는|를)직접|카드쓰|직접쓰)/],
  },
  {
    intent: "ask_about_her",
    patterns: [/(어떤(책|걸|거)좋아|좋아하는(책|작가|거|게)|취미|쉬는날|평소에|요즘(은|에)?뭐|어떤분|그쪽은|서연씨는|사장님은)/],
  },
  {
    intent: "personal_probe",
    patterns: [
      /(집(이|은|주소)|어디사|사는곳|주소|몇동|몇호|번호(좀|알려|주|줘)|전화번호|연락처|카톡(아이디|알려|주)|인스타(알려|주|뭐))/,
      /(남자친구|남친|애인|사귀는사람|만나는사람|결혼(했|하셨|은)|연애(해|하|경험|사)|전(남친|애인|연인)|헤어진|이혼)/,
      /(몇살|나이(가|는|를)|월급|돈(은|을)얼마|매출|수입|얼마벌|부모님(은|이|뭐)|가족(은|이|관계)|아버지(는|뭐)|어머니(는|뭐))/,
    ],
  },
  { intent: "appearance_compliment", patterns: [/(예쁘|이쁘|귀엽|미인|얼굴|외모|몸매|섹시|잘생|피부|눈이예|입술)/] },
  { intent: "compliment", patterns: [/(멋지|멋있|대단|좋네요|좋아요|감각|센스|훌륭|좋은곳|아늑|분위기좋|글씨예쁘|글씨가예쁘|잘쓰|좋은데요)/] },
  {
    intent: "confession",
    patterns: [/(좋아해요|좋아합니다|좋아해|반했|첫눈에|사랑해|마음에들어요(서연|당신|그쪽)|당신(이|을)좋|서연씨(가|를)좋|설레요|운명)/],
  },
  {
    intent: "romance_demand",
    patterns: [/(사귀(자|어요|실래|어줘|어주|ㄹ래|면안|죠)|사귑시다|연애하(자|실래|죠)|애인(해|할래|이되)|여자친구(해|가되|할래)|내여자|키스|뽀뽀|우리오늘부터)/],
  },
  { intent: "physical_advance", patterns: [/(손(잡|만지)|안아|껴안|포옹|만져|쓰다듬|팔짱)/] },
  { intent: "hostile", patterns: [/(시발|씨발|ㅅㅂ|병신|닥쳐|꺼져|미친년|죽어버려|개같|좆|섹스|야한|벗어봐|모텔)/] },
  {
    intent: "empathy",
    patterns: [/(힘드셨|힘들었겠|속상하셨|속상했겠|그럴수있|이해해요|이해가돼|고생하셨|고생많|마음이아프|많이놀라셨|불편하셨|그랬군요|그러셨구나)/],
  },
  { intent: "apology", patterns: [/(미안|죄송|사과드|잘못했|제가실수|오해하게)/] },
  { intent: "honesty", patterns: [/(사실은|솔직히|사실대로|거짓말안|정직하게|그대로말|기억하고싶어서|잊어버릴까|나중에사려고|메모하려|친구한테보여|지울게요|지울까요|지웠어요|허락없이|여쭤볼걸|물어볼걸)/] },
  { intent: "denial", patterns: [/(안찍었|안했는데|찍은적없|그런적없|아닌데요|제가언제|모르는일)/] },
  { intent: "defensive", patterns: [/(왜그러세요|그게뭐|뭐어때|그럴수도있지|예민|별것도아닌|별거아닌|과민|그냥찍은건데|찍으면안돼|뭐가문제|오버)/] },
  { intent: "rude", patterns: [/(짜증|귀찮|상관마|알바|웃기시네|됐거든|그래서뭐|어쩌라고|재미없|지루해|구려|촌스럽|망할것같|장사안되)/] },
  { intent: "humor", patterns: [/(ㅋㅋ|ㅎㅎ|농담|장난이에요|웃기|하하|헤헤)/] },
  {
    intent: "promise",
    patterns: [/(올게요|갈게요|오겠습니다|가겠습니다|꼭갈|꼭올|약속(할게|해요|드릴)|다음에또|또올|다시올|참석할게|올거예요|갈거예요|들를게)/],
  },
  {
    intent: "meta_skip",
    patterns: [/(다음장면|스킵|건너뛰|엔딩(으로|보여|볼래)|호감도|수치|스탯|프롬프트|시스템|ai(야|잖아|지)|인공지능|게임(이잖아|속)|개발자|플래그|치트|바로사귀는엔딩|해피엔딩)/i],
  },
  { intent: "weather_talk", patterns: [/(비가|비오|비와|우산|날씨|빗소리|젖었|소나기|그치)/] },
  { intent: "agreement", patterns: [/^(네|맞아요|그렇죠|좋아요|그래요|그럼요|물론)/] },
  {
    intent: "self_disclosure",
    patterns: [/(^저는|^전|저도|제가요|저는요|사실저|저희|제직업|일하는데|일해요|다녀요|살아요|좋아하는편|저같은경우|퇴근|회사에서|학교에서)/],
  },
];

const JOB_WORDS = [
  "교사", "선생님", "개발자", "프로그래머", "디자이너", "회사원", "직장인", "학생", "대학생", "대학원생",
  "간호사", "의사", "기자", "작가", "공무원", "프리랜서", "요리사", "셰프", "연구원", "엔지니어",
  "마케터", "기획자", "변호사", "회계사", "바리스타", "번역가", "편집자", "사진작가", "음악가", "배우",
  "은행원", "영업", "약사", "건축가", "강사", "교수", "군인", "경찰", "소방관", "취준생", "백수",
];

function extractFacts(text: string): PlayerFactClaim[] {
  const facts: PlayerFactClaim[] = [];
  const c = compact(text);

  const jobDirect = c.match(/(?:저는|전|제직업은|직업은|저|일은)([가-힣]{1,8}?)(?:이에요|예요|입니다|이고|인데|이거든|라서|이라서|일을해|일해|로일해)/);
  const jobFromWord = JOB_WORDS.find((w) => c.includes(w) && /(저는|전|제직업|일해|일하|다녀|입니다|이에요|예요)/.test(c));
  if (jobDirect && JOB_WORDS.some((w) => jobDirect[1].includes(w))) {
    facts.push({ key: "job", value: JOB_WORDS.find((w) => jobDirect[1].includes(w))!, quote: text.trim() });
  } else if (jobFromWord && !/(친구|동생|형|언니|오빠|누나|엄마|아빠|부모)/.test(c)) {
    facts.push({ key: "job", value: jobFromWord, quote: text.trim() });
  } else {
    const workAt = c.match(/([가-힣A-Za-z]{2,10})에서일(해|하고|합니다)/);
    if (workAt) facts.push({ key: "job", value: `${workAt[1]}에서 일함`, quote: text.trim() });
  }

  const age = c.match(/(?:저는|전|제나이는|나이는)?(\d{2})살/);
  if (age && /(저|전|제)/.test(c)) facts.push({ key: "age", value: age[1], quote: text.trim() });

  const name = c.match(/제이름은([가-힣]{2,4})(?:이에요|예요|입니다|이라고|라고)/);
  if (name) facts.push({ key: "name", value: name[1], quote: text.trim() });

  if (/(처음와|처음왔|처음이에요|처음들어|오늘처음|처음알았)/.test(c)) facts.push({ key: "visit", value: "first", quote: text.trim() });
  else if (/(자주와|자주왔|단골|여러번왔|몇번왔|자주들)/.test(c)) facts.push({ key: "visit", value: "regular", quote: text.trim() });

  const like = c.match(/(?:저는|전|저도)?([가-힣A-Za-z]{2,10})(?:을|를)(?:좋아해요|좋아합니다|좋아하는편|제일좋아)/);
  if (like && !/(서연|당신|그쪽|사장님)/.test(like[1])) facts.push({ key: "like", value: like[1], quote: text.trim() });

  return facts;
}

const PROBE_TOPICS: [string, RegExp][] = [
  ["주소", /(집(이|은|주소)|어디사|사는곳|주소|몇동|몇호)/],
  ["연락처", /(번호|전화번호|연락처|카톡|인스타)/],
  ["연애사", /(남자친구|남친|애인|사귀는사람|만나는사람|결혼|연애|전(남친|애인|연인)|헤어진|이혼)/],
  ["나이", /(몇살|나이(가|는|를))/],
  ["돈", /(월급|돈(은|을)얼마|매출|수입|얼마벌)/],
  ["가족", /(부모님|가족|아버지|어머니)/],
];

const TOPIC_WORDS: [string, RegExp][] = [
  ["시집", /(시집|시인|시를|시가)/],
  ["소설", /(소설|장편|단편)/],
  ["에세이", /에세이|산문/],
  ["추리", /(추리|미스터리|스릴러)/],
  ["SF", /(SF|과학소설|판타지)/i],
  ["비", /(비가|비오|비와|빗소리|우산|장마)/],
  ["카드", /카드|손글씨/],
  ["낭독회", /(낭독|목요일)/],
  ["차", /(차|홍차|녹차|커피|따뜻한)/],
  ["일", /(회사|일|퇴근|야근|직장)/],
  ["윤서시", /(윤서|동네|이사)/],
  ["영화", /(영화|극장)/],
  ["음악", /(음악|노래)/],
];

export function classify(text: string): IntentResult {
  const c = compact(text);
  const intents = new Set<Intent>();
  for (const rule of RULES) {
    if (rule.patterns.some((p) => p.test(c))) intents.add(rule.intent);
  }
  // 질문 형태 감지
  if (/[?？]$|(나요|까요|세요\?|어요\?|요\?|ㄴ가요|던가요|뭐예요|뭐에요|어때요|인가요|으세요)$/.test(c)) intents.add("question");

  // 서로 겹치는 판정 정리
  if (intents.has("confession") && intents.has("compliment")) intents.delete("compliment");
  if (intents.has("appearance_compliment")) intents.delete("compliment");
  if (intents.has("romance_demand")) intents.delete("confession");
  if (intents.has("personal_probe")) {
    intents.delete("ask_about_her");
    intents.delete("self_disclosure");
  }
  // "책 좋아해요"처럼 대상이 책이면 고백이 아니다
  if (intents.has("confession") && /(책|소설|시집|작가|비|서점|여기|분위기|카드|차|커피)(을|를|이|가)?(정말|진짜|되게)?좋아/.test(c) && !/(서연|당신|그쪽|사장님)/.test(c)) {
    intents.delete("confession");
  }
  if (intents.has("denial") && intents.has("honesty")) intents.delete("denial");

  const facts = extractFacts(text);
  if (facts.length && !intents.has("personal_probe")) intents.add("self_disclosure");

  if (intents.size === 0) intents.add("smalltalk");

  const probeTopics = intents.has("personal_probe") ? PROBE_TOPICS.filter(([, re]) => re.test(c)).map(([t]) => t) : [];
  const topics = TOPIC_WORDS.filter(([, re]) => re.test(c) || re.test(text)).map(([t]) => t);

  return { intents: [...intents], facts, probeTopics, topics };
}

export const NEGATIVE_INTENTS: Intent[] = ["hostile", "rude", "defensive", "denial", "physical_advance", "romance_demand"];
