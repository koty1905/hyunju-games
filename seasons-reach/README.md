# 너에게 닿는 계절

현실적인 성인 연애를 다루는 2D 비주얼 노벨 프로토타입입니다. 정해진 선택지와 AI 자유 대화를 결합했습니다.
이번 버전은 서연을 중심으로 한 봄 1화 「비 오는 저녁, 문장 사이」를 처음부터 엔딩까지 플레이할 수 있습니다.

[awesome-gamedev-agent-skills](https://github.com/koty1905/awesome-gamedev-agent-skills)의 스킬(visual-novel, save-systems, game-ui-ux, input-systems, game-feel, audio-design, create-game-assets)로 다시 점검하고 다듬었습니다. 무엇을 바꿨는지는 [`docs/SKILLS-APPLIED.md`](docs/SKILLS-APPLIED.md)에 있습니다.

## 조작

| 동작 | 키보드 | 게임패드 | 화면 |
|---|---|---|---|
| 대사 진행 | Space · Enter | A | 대화창이나 무대를 누르기 |
| 선택지 고르기 | 숫자 1~9, ↑↓ 후 Enter | 십자키 ↑↓ 후 A | 선택지 누르기 |
| 읽은 문장 건너뛰기 | S (켜기/끄기), Ctrl 누르는 동안 | RB 누르는 동안 | 건너뛰기 |
| 자동 진행 | A | X | 자동 |
| 지난 대화 | L | Y · LB | 기록 |
| 메뉴 · 뒤로 | Esc | B · Start | 메뉴 |
| 퀵세이브 · 퀵로드 | F5 · F9 | | 메뉴 안 |

## 실행

```bash
cd seasons-reach
npm install
npm run dev          # API 서버(8787) + Vite 개발 서버(5173). 브라우저에서 http://localhost:5173
```

AI 자유 대화를 쓰려면 `.env.example`을 참고해 서버 환경 변수를 설정합니다.

| 변수 | 설명 |
|---|---|
| `ANTHROPIC_API_KEY` | 있으면 Claude로 자유 대화를 생성합니다. 브라우저에는 노출되지 않습니다. |
| `AI_PROVIDER` | `anthropic` 또는 `offline`. 지정하지 않으면 키가 있을 때 `anthropic`, 없으면 `offline` |
| `CLAUDE_MODEL` | 기본 `claude-opus-5-5` |
| `API_PORT` | 기본 `8787` |
| `GAME_CODE` | 설정하면 AI 대화와 인물 목소리에 이 암호가 필요합니다 |
| `GEMINI_API_KEY` | 있으면 Gemini TTS로 인물 대사를 목소리로 읽습니다. 브라우저에는 노출되지 않습니다. |
| `GEMINI_TTS_MODEL` | 기본 `gemini-2.5-flash-preview-tts`. 더 새로운 TTS 모델이 나오면 이 값만 바꿉니다. |

API 키가 없어도 게임은 끝까지 플레이됩니다. 이때 자유 대화는 규칙 기반 오프라인 응답기가 맡습니다.

배포용 실행: `npm run build && npm start` (API 서버가 `dist/`도 함께 제공합니다).

## Netlify 게임 사이트에서 플레이 (휴대폰)

이 저장소(koty1905/hyunju-games)가 게임 사이트이고, 맨 위의 `build.sh`가 이 게임을 함께 빌드합니다. 휴대폰 브라우저로 `https://hyunju-games.netlify.app/seasons-reach/`를 열면 됩니다.

- 화면: `VITE_BASE=/seasons-reach/ VITE_API_BASE=/seasons-reach/api npx vite build`로 `_site/seasons-reach/`에 빌드
- 대화 함수: `vite.function.config.ts`가 `_functions/seasons-dialogue.mjs` 한 파일로 묶는다
- 음성 함수: `FUNCTION=tts`로 같은 설정을 다시 빌드해 `_functions/seasons-tts.mjs`를 만든다
- `netlify.toml`의 리디렉션이 `/seasons-reach/api/tts`는 음성 함수로, 나머지 `/seasons-reach/api/*`는 대화 함수로 보낸다 (Node 22)

`hyunju-games` 프로젝트의 **Project configuration → Environment variables**에 다음을 넣고 다시 배포합니다.

| 이름 | 값 | 필수 |
|---|---|---|
| `ANTHROPIC_API_KEY` | `sk-ant-...` | AI 대화에 필수 |
| `GAME_CODE` | 게임 암호 (예: `spring2026`) | 강력 권장 |
| `CLAUDE_MODEL` | 기본 `claude-opus-5-5` | 선택 |
| `GEMINI_API_KEY` | Google AI Studio에서 발급한 키 | 인물 목소리에 필수 |
| `GEMINI_TTS_MODEL` | 기본 `gemini-2.5-flash-preview-tts` | 선택 |

- 처음 열면 시작 화면에 "설정에서 암호를 입력하세요"가 보입니다. 설정 화면의 **AI 대화 암호**에 `GAME_CODE`를 넣으면 그 브라우저에 기억됩니다.
- 암호를 넣지 않았거나 틀리면 오프라인 응답기로 대화가 이어집니다. 게임은 끝까지 플레이할 수 있습니다.
- 주소와 암호를 아는 사람은 누구나 그 API 키로 대화할 수 있습니다. 이 용도의 키를 따로 만들고 월 사용 한도를 걸어 두세요.
- 목소리는 인물 대사에만 붙습니다(내레이션과 주인공 대사는 읽지 않습니다). 인물별 목소리는 서연 `Achernar`, 지우 `Laomedeia`, 하린 `Erinome`, 도윤 `Alnilam`이고, 말투 지시와 장면의 표정을 함께 보냅니다(`server/tts.ts`).
- 대사 한 줄마다 Gemini를 한 번 부릅니다. 같은 대사는 브라우저가 기억해 다시 부르지 않고, 다음 대사가 확정되어 있으면 미리 받아 둡니다. 설정의 **인물 목소리** 토글로 끌 수 있고, **목소리** 음량은 따로 조절합니다.
- 음성 생성이 실패하거나 늦으면 목소리 없이 그대로 진행합니다. 자동 진행은 목소리가 끝날 때까지 기다리되, 8초가 지나면 기다리지 않습니다.
- Netlify 함수에는 실행 시간 제한이 있어서, 함수는 재시도 없이 약 24초까지만 기다립니다. 늦어지면 화면에 "다시 시도"와 "AI 없이 이어 가기"가 나옵니다.

## 검사

```bash
npm run typecheck    # TypeScript
npm test             # 단위·통합 테스트 (Vitest)
npm run build && npm run e2e   # 실제 브라우저로 첫 화면부터 엔딩까지 플레이 (Playwright)
SKILLS_DIR=<awesome-gamedev-agent-skills 경로> npm run assets:qa   # 그림 에셋 검사 (create-game-assets 스킬의 스크립트)
```

종단 간 검사는 일곱 가지 흐름을 확인합니다: 데스크톱으로 엔딩까지, 저장 후 다시 시작, AI 연결 끊김, 휴대폰 터치로 엔딩까지, 키보드만으로 진행(포커스, 백로그, 퀵세이브, 글자 크기), 읽은 문장 건너뛰기와 화면 흔들림 복귀·소리 크기 측정, 가짜 Gemini 서버를 이용한 인물 목소리 재생.

## 시스템 구조

```
브라우저 (React + Zustand)                         Node API 서버
┌──────────────────────────────────┐             ┌─────────────────────────────┐
│ 화면: 시작·저장 칸·플레이어 설정·  │  /api/      │ 요청 검증 (Zod)              │
│ 도시 지도·대화·자유 대화·관계 기록· │ dialogue   │ 프롬프트 구성 (비밀 제외)     │
│ 추억 앨범·설정·엔딩               │ ─────────▶ │ AIProvider ─┬ Anthropic     │
│                                  │            │             └ Offline       │
│ 엔진 (src/engine, 서버와 공유)     │ ◀───────── │ 응답 검증기 (허용 값만 통과)  │
│  intent → relationship → memory  │  검증된     └─────────────────────────────┘
│  scenario(노드 그래프) → ending   │  제안
│ IndexedDB: 저장 칸·설정·앨범       │
└──────────────────────────────────┘
```

- **한 턴의 흐름**: 플레이어 발화(선택지든 직접 입력이든) → `intent.classify`(규칙 기반 의도 판별) → `relationship.appraise`(인물의 가치관에 따른 평가) → 관계·기억·사실 반영 → AI(또는 오프라인 응답기)가 대사·표정·작은 조정을 **제안** → 서버 검증기 → 엔진이 제한된 범위에서 반영.
- **AI의 권한**: 대사, 표정, 동작, ±3 이내의 수치 조정 제안, 근거가 있는 기억 후보(중요도 7 이하), 시나리오가 허용한 작은 사건 제안까지만. 노드 이동, 스토리 플래그, 연인 단계 진입, 장기 기억은 시나리오와 엔진만 바꿀 수 있습니다.
- **외부로 보내는 맥락**: 인물 프로필(비밀 제외), 장면 설명, 관계 단계와 태도 서술(수치 아님), 관련 기억 5개 이하, 지켜지지 않은 약속, 플레이어가 직접 말한 사실, 최근 대화 8줄, 이번 발화. 저장 데이터 전체는 보내지 않습니다.

## 폴더

| 경로 | 내용 |
|---|---|
| `src/shared/schema.ts` | 모든 데이터 모델(Zod): 관계 상태, 기억, AI 응답, 대화 요청 |
| `src/data/characters/` | 서연·지우·하린·도윤 프로필 (공개 정보, 말투, 일정, 과거, 비밀, 단계별 태도, 갈등 방식, 경계, 사건과 엔딩) |
| `src/data/world.ts` | 윤서시 장소 6곳, 네 계절 × 3화 에피소드 구성, 게임 시계 |
| `src/data/scenario/seoyeon-spring-1.ts` | 봄 1화 시나리오와 엔딩 판정 |
| `src/engine/` | 의도 판별, 관계 평가, 기억, 시나리오 엔진, 통합 대화 처리, 검증기, 오프라인 응답기, 인물 일정 |
| `server/` | API 서버와 AI 공급자 (`providers/anthropic.ts`, `providers/offline.ts`) |
| `src/client/` | React 화면과 Zustand 저장소, IndexedDB 저장 |
| `scripts/generate-assets.ts` | 임시 그래픽 생성기 (`npm run assets`) |
| `scripts/qa-assets.sh` | 그림 에셋 검사 (`npm run assets:qa`) |
| `src/engine/saveMigration.ts` | 저장 형식 버전 이전과 검증 |
| `src/client/lib/audio.ts` | 절차적 사운드 엔진 (버스, 음악, 환경음, 효과음, 덕킹) |
| `src/client/lib/feel.ts` | 화면 흔들림과 플래시 |
| `src/client/lib/input.ts` | 키보드·게임패드 입력과 포커스 |
| `docs/ROUTE-MAP.md` | 경로도, 플래그, 엔딩 조건 |
| `docs/ART-DIRECTION.md` | 아트 디렉션 브리프 |
| `public/assets/` | 인물별 표정 8종, 디자인 시트, 장소 배경, `manifest.json` |

## 그래픽 에셋

`public/assets/illustrations/`에 승인된 기본 인물 4장, 새 자세·의상 8장, 서연의 추가 표정 7장, 배경을 포함한 상황 그림 4장을 담았습니다. 인물은 1024×1536 투명 PNG이고 장면화는 가로형 PNG입니다. 내장 OpenAI image_gen으로 제작했으며 출처·크기·해시는 이 폴더의 `manifest.json`, 프롬프트는 `docs/ART-PROMPTS.json`에 기록했습니다.

서연의 본편은 서점의 책 추천 자세, 골목의 트렌치코트, 낭독회 장면화를 사용합니다. 갈등·슬픔은 개별 표정을 유지하며, 낭독회와 약속 불이행 장면은 서로 다른 그림을 표시합니다. 기존 배경과 예비 표정 SVG는 보존했습니다.

시작 화면·지도·추억 앨범에서 **윤서의 하루**를 열 수 있습니다. 네 인물의 16개 일상을 고르면 차림·자세·상황이 달라지고, 각 장면에서 두 가지 대답을 골라 반응을 볼 수 있습니다. 일상 선택은 본편 저장과 관계 수치를 변경하지 않습니다.

추가 브라우저 검사: 서버 실행 후 `GAME_BASE=http://localhost:8787 node tests/e2e/daily.cjs`. PC·휴대폰에서 16개 장면과 64개 선택 응답을 검사합니다. Windows에서 별도 Chromium을 쓰면 `CHROMIUM_PATH`에 실행 파일을 지정할 수 있습니다.

## 프로토타입 범위와 한계

- 플레이 가능한 에피소드는 봄 1화 하나입니다. 나머지 11화는 구성(도입·일상·자유 대화·핵심 선택·결과)만 데이터로 있고 "준비 중"으로 표시됩니다.
- 지우·하린·도윤의 본편 루트는 준비 중입니다. 별도의 **윤서의 하루**에서 세 사람의 짧은 일상 대화와 상황별 모습을 만날 수 있습니다.
- 오프라인 응답기는 규칙 기반이라 AI만큼 유연하지 않습니다. 대신 의도 판별과 관계 판정은 AI 유무와 관계없이 같습니다.
- 소리는 WebAudio로 합성한 임시 음악과 효과음입니다. 녹음된 음원은 없습니다.
- 게임패드는 표준 배치로 구현했지만 실제 기기로 시험하지 않았습니다.
