# hyunju-games

Netlify 사이트 `hyunju-games`(https://hyunju-games.netlify.app)로 배포되는 게임 모음입니다.
게임 파일을 `_site`로 모아 올리며(`build.sh`), 첫 화면은 `index.html`(게임 목록)입니다. 빌드 단계가 있는 것은 「너에게 닿는 계절」 하나입니다.

## 비주얼 노벨

- [seasons-reach](seasons-reach/) — 너에게 닿는 계절: AI 자유 대화를 결합한 2D 비주얼 노벨 (서연 봄 1화). React와 Vite로 만들었고, `build.sh`가 화면을 `/seasons-reach/`에, 대화 API를 Netlify 함수 `seasons-dialogue`에, 대사 음성을 `seasons-tts`에 빌드합니다. AI 대화에는 이 Netlify 프로젝트의 환경 변수 `ANTHROPIC_API_KEY`와 `GAME_CODE`(게임 암호)가, 인물 목소리에는 `GEMINI_API_KEY`가 필요합니다. 없으면 오프라인 응답기로, 목소리 없이 플레이합니다. 자세한 내용은 `seasons-reach/README.md`를 보세요.

## 고전 게임

- [block-stack](block-stack/) — 블록 쌓기
- [snake](snake/) — 뱀 게임
- [brick-breaker](brick-breaker/) — 벽돌 깨기
- [2048](2048/) — 2048
- [dino-run](dino-run/) — 공룡 달리기
- [frog-cross](frog-cross/) — 개구리 건너기

모두 외부 파일이 필요 없는 한 장짜리 HTML이며, 각 폴더의 `index.html`을 브라우저로 열면 바로 할 수 있습니다.

## 픽셀 게임

- [lulu-land](lulu-land/) — 룰루랜드: 탕후루 먹방 픽셀 게임
- [rira-shift](rira-shift/) — 퇴근 불가: 리라네 근무표 픽셀 게임
- [panda-clause](panda-clause/) — 판다 면제 조항: 러바오가 나오는 리라 에피소드 2 픽셀 애니메이션
- [panda-shift](panda-shift/) — 판다 면제 조항 게임판: 러바오가 VIP로 오는 토요일 근무 픽셀 게임

위의 고전 게임과 픽셀 게임은 원래 `koty1905/colab` 저장소에 있었으며, 수정 기록을 그대로 가지고 이 저장소로 옮겨 왔습니다.
