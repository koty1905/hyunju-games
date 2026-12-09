// 실제 브라우저로 첫 화면부터 엔딩까지 플레이한다.
// 사용법: npm run build && node tests/e2e/play.cjs  (서버를 직접 띄운다. SHOTS=디렉터리 로 스크린숏 저장)
const { chromium, devices } = require("playwright");
const { spawn } = require("node:child_process");
const path = require("node:path");

const root = path.join(__dirname, "..", "..");
const PORT = 8790;
const BASE = `http://localhost:${PORT}`;
const SHOTS = process.env.SHOTS;
let failures = 0;

function check(cond, msg) {
  if (cond) console.log(`  ✓ ${msg}`);
  else {
    failures++;
    console.log(`  ✗ ${msg}`);
  }
}

async function shot(page, name) {
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
}

async function startServer(port = PORT, extraEnv = {}) {
  const proc = spawn(process.execPath, [path.join(root, "node_modules/tsx/dist/cli.mjs"), "server/index.ts"], {
    cwd: root,
    detached: process.platform !== "win32",
    windowsHide: true,
    env: { ...process.env, NODE_ENV: "production", AI_PROVIDER: "offline", API_PORT: String(port), ...extraEnv },
    stdio: ["ignore", "pipe", "inherit"],
  });
  await new Promise((resolve, reject) => {
    proc.stdout.on("data", (d) => String(d).includes("[server]") && resolve());
    proc.on("exit", (c) => reject(new Error(`server exited ${c}`)));
  });
  return proc;
}

// 선택지·자유 대화·엔딩이 나올 때까지 대화창을 누른다
async function proceed(page, tap = false) {
  for (let i = 0; i < 200; i++) {
    if (await page.locator('[data-testid="ending"]').isVisible()) return "ending";
    if (await page.locator('[data-testid="meeting"]').isVisible()) {
      await shot(page, "meeting");
      await page.locator('[data-testid="meeting-close"]').click();
      continue;
    }
    if (await page.locator('[data-testid="ai-error"]').isVisible()) return "error";
    if (await page.locator('[data-testid="choices"]').isVisible()) return "choice";
    if (await page.locator('[data-testid="free-panel"]').isVisible()) return "free";
    const box = page.locator('[data-testid="textbox"]');
    if (await box.isVisible()) {
      if (tap) await box.tap();
      else await box.click();
    }
    await page.waitForTimeout(60);
  }
  throw new Error("진행이 멈췄습니다");
}

async function choose(page, id, tap = false) {
  const btn = page.locator(`[data-option="${id}"]`);
  if (tap) await btn.tap();
  else await btn.click();
}

async function say(page, text) {
  await page.locator('[data-testid="free-input"]').last().fill(text);
  await page.locator('[data-testid="free-send"]').last().click();
  await page.waitForFunction(() => !document.querySelector('[data-testid="thinking"]'));
  await page.waitForTimeout(100);
}

// 타자 효과가 끝날 때까지 기다린 뒤 대사를 읽는다
async function lineText(page) {
  let prev = null;
  for (let i = 0; i < 60; i++) {
    const t = (await page.locator('[data-testid="line-shown"]').innerText()).trim();
    if (t === prev) return t;
    prev = t;
    await page.waitForTimeout(150);
  }
  return prev;
}

async function newGame(page, name, base = BASE) {
  await page.goto(base);
  await page.locator('[data-testid="new-game"]').click();
  await page.locator('[data-testid="name"]').fill(name);
  await page.locator('[data-testid="setup-start"]').click();
  await page.locator('[data-testid="map"]').waitFor();
}

async function desktopFullRun(browser) {
  console.log("1) 데스크톱: 첫 화면 → 엔딩 '다음 장을 펼치면'");
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(BASE);
  await page.locator('[data-testid="title"]').waitFor();
  await shot(page, "01-title");
  await page.locator('[data-testid="new-game"]').click();
  await page.locator('[data-testid="name"]').fill("민준");
  await page.locator('[data-testid="job"]').fill("교사");
  await shot(page, "02-setup");
  await page.locator('[data-testid="setup-start"]').click();
  await page.locator('[data-testid="map"]').waitFor();
  check(await page.locator('[data-testid="clock"]').innerText().then((t) => t.includes("화")), "도시 지도에 게임 시계 표시");
  await page.locator('[data-testid="pin-cafe"]').click();
  check(await page.getByText("아직 갈 수 없는 곳").isVisible(), "다른 장소는 다음 에피소드로 잠겨 있음");
  await page.locator('[data-testid="pin-bookstore"]').click();
  await shot(page, "03-map");
  await page.locator('[data-testid="start-episode"]').click();
  await page.locator('[data-testid="game"]').waitFor();
  await page.waitForTimeout(400);
  await shot(page, "04-street");

  check((await proceed(page)) === "choice", "첫 선택지 도착");
  await shot(page, "05-first-choice");
  const expr1 = await page.locator("img[data-expression]").getAttribute("data-expression");
  await choose(page, "first");
  check((await proceed(page)) === "choice", "책 이야기 선택지 도착");
  await choose(page, "card");
  // 이름을 밝히면 만남 화면이 뜬다 (proceed가 닫는다)
  check((await proceed(page)) === "choice", "차 권유 선택지");
  const expr2 = await page.locator("img[data-expression]").getAttribute("data-expression");
  check(expr1 !== null && expr2 !== null, `표정 이미지 표시 (${expr1} → ${expr2})`);
  await choose(page, "yes");
  check((await proceed(page)) === "free", "자유 대화 구간 도착");
  await shot(page, "06-free-talk");
  check(await page.locator('[data-testid="free-exit"]').isDisabled(), "최소 대화 전에는 마무리할 수 없음");

  await say(page, "저는 교사예요. 오늘은 좀 지치는 날이었어요.");
  check((await lineText(page)).includes("교사시구나"), `직업에 반응: ${await lineText(page)}`);
  await say(page, "이 서점은 어떻게 맡게 되셨어요?");
  await say(page, "목요일 낭독회, 저도 꼭 갈게요.");
  check((await lineText(page)).includes("목요일 일곱 시"), `약속에 반응: ${await lineText(page)}`);
  await shot(page, "07-promise");
  check(await page.locator('[data-testid="free-exit"]').isEnabled(), "세 번 말한 뒤 마무리 가능");
  await page.locator('[data-testid="free-exit"]').click();

  check((await proceed(page)) === "choice", "오해 장면 선택지 도착");
  await shot(page, "08-misunderstanding");
  check(await page.locator('[data-testid="free-panel"]').isVisible(), "핵심 선택에서도 직접 입력 가능");
  await say(page, "사실은 문장이 좋아서 잊어버릴까 봐 찍었어요. 허락 없이 찍어서 죄송해요.");
  check((await proceed(page)) === "choice", "솔직한 설명 → 서연의 이야기 → 공감 선택지");
  await choose(page, "empathy");
  check((await proceed(page)) === "choice", "헤어지기 전 선택지");
  const logText = await page.evaluate(() => document.body.innerText);
  await page.locator('[data-testid="btn-log"]').click();
  const backlog = await page.locator('[data-testid="backlog"]').innerText();
  check(backlog.includes("아까 목요일에 오신다고 하셨죠"), "자유 대화의 약속을 서연이 먼저 기억해 꺼냄");
  await page.getByRole("button", { name: "닫기" }).click();
  void logText;
  await shot(page, "09-farewell-choice");
  await choose(page, "club_confirm");
  check((await proceed(page)) === "choice", "목요일 에필로그 선택지");
  await choose(page, "keep");
  check((await proceed(page)) === "free", "낭독회 뒤 자유 대화");
  await shot(page, "10-reading");
  await say(page, "제가 이틀 전에 뭐라고 약속했는지 기억해요?");
  check((await lineText(page)).includes("낭독회"), `약속 기억: ${await lineText(page)}`);
  await page.locator('[data-testid="free-exit"]').click();
  check((await proceed(page)) === "ending", "엔딩 도달");
  const ending = await page.locator('[data-testid="ending"]').getAttribute("data-ending");
  check(ending === "next_chapter", `엔딩: ${ending}`);
  await page.waitForTimeout(500);
  await shot(page, "11-ending");

  // 관계 기록과 앨범
  await page.getByRole("button", { name: "관계 기록 보기" }).click();
  const record = await page.locator('[data-testid="record"]').innerText();
  check(record.includes("목요일 저녁 낭독회에 오기") && record.includes("지킴"), "관계 기록에 약속과 결과 표시");
  check(!/attraction|trust: \d/.test(record), "개발자 모드가 아니면 수치를 숨김");
  await shot(page, "12-record");
  await page.locator('[data-testid="back"]').click();
  await page.getByRole("button", { name: "추억 앨범" }).click();
  const unlocked = await page.locator('[data-unlocked="true"]').count();
  check(unlocked >= 5, `추억 앨범 해금 ${unlocked}개`);
  await shot(page, "13-album");
  check(errors.length === 0, `브라우저 오류 없음 ${errors.join(" | ")}`);
  await page.close();
}

async function saveLoadRun(browser) {
  console.log("2) 저장 후 다시 시작");
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  await newGame(page, "지원");
  await page.locator('[data-testid="start-episode"]').click();
  await proceed(page);
  await choose(page, "thanks");
  await proceed(page);
  await choose(page, "poem");
  await proceed(page);
  const before = await lineText(page);
  await page.locator('[data-testid="btn-menu"]').click();
  await page.locator('[data-testid="menu-save"]').click();
  await page.locator('[data-testid="slot-1"]').click();
  await page.locator('[data-testid="toast"]').waitFor();
  check(true, "1번 칸에 저장");
  await page.reload();
  await page.locator('[data-testid="continue"]').click();
  await page.locator('[data-testid="slot-1"]').click();
  await page.locator('[data-testid="game"]').waitFor();
  const after = await lineText(page);
  check(before === after, `불러온 뒤 같은 장면: "${after.slice(0, 30)}"`);
  check(await page.locator('[data-testid="choices"]').isVisible(), "선택지 상태도 복원");
  // 개발자 모드
  await page.locator('[data-testid="btn-menu"]').click();
  await page.getByRole("button", { name: "설정" }).click();
  await page.locator('[data-testid="toggle-dev"]').click();
  await page.locator('[data-testid="back"]').click();
  await page.keyboard.press("Escape"); // 메뉴 모달 닫기 (화면 스택: 설정 → 메뉴 → 게임)
  check(await page.locator('[data-testid="dev-overlay"]').isVisible(), "개발자 모드에서 수치 표시");
  await shot(page, "14-devmode");
  await ctx.close();
}

async function apiDownRun(browser) {
  console.log("3) AI API 연결이 끊기는 경우");
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  await newGame(page, "하늘");
  await page.locator('[data-testid="start-episode"]').click();
  await proceed(page);
  await choose(page, "thanks");
  await proceed(page);
  await choose(page, "spoil");
  await proceed(page);
  await choose(page, "no");
  await proceed(page);
  await page.route("**/api/dialogue", (r) => r.abort("internetdisconnected"));
  await page.locator('[data-testid="free-input"]').fill("비 오는 날 좋아하세요?");
  await page.locator('[data-testid="free-send"]').click();
  await page.locator('[data-testid="ai-error"]').waitFor({ timeout: 10000 });
  check(true, "연결 실패 안내와 재시도·대체 버튼 표시");
  await shot(page, "15-api-down");
  await page.locator('[data-testid="ai-retry"]').click();
  await page.locator('[data-testid="ai-error"]').waitFor();
  check(true, "재시도도 실패하면 다시 안내");
  await page.locator('[data-testid="ai-fallback"]').click();
  await page.waitForTimeout(150);
  const reply = await lineText(page);
  check(reply.length > 0 && !(await page.locator('[data-testid="ai-error"]').isVisible()), `AI 없이 대화 계속: ${reply.slice(0, 40)}`);
  await page.unroute("**/api/dialogue");
  await ctx.close();
}

async function mobileRun(browser) {
  console.log("4) 모바일 터치: 첫 화면 → 엔딩");
  const ctx = await browser.newContext({ ...devices["iPhone 13"] });
  const page = await ctx.newPage();
  await page.goto(BASE);
  await page.locator('[data-testid="new-game"]').tap();
  await page.locator('[data-testid="name"]').fill("서윤");
  await page.locator('[data-testid="setup-start"]').tap();
  await page.locator('[data-testid="start-episode"]').tap();
  await page.locator('[data-testid="game"]').waitFor();
  check((await proceed(page, true)) === "choice", "탭으로 진행");
  await shot(page, "16-mobile");
  await choose(page, "looks", true);
  await proceed(page, true);
  await choose(page, "spoil", true);
  await proceed(page, true);
  await choose(page, "yes", true);
  check((await proceed(page, true)) === "free", "모바일 자유 대화");
  await page.locator('[data-testid="suggestions"] button').first().tap();
  await page.waitForFunction(() => !document.querySelector('[data-testid="thinking"]'));
  await page.locator('[data-testid="free-input"]').fill("집이 어디예요?");
  await page.locator('[data-testid="free-send"]').tap();
  await page.waitForFunction(() => !document.querySelector('[data-testid="thinking"]'));
  await page.locator('[data-testid="free-input"]').fill("그래도 사는 곳 알려 주세요");
  await page.locator('[data-testid="free-send"]').tap();
  await page.waitForFunction(() => !document.querySelector('[data-testid="thinking"]'));
  check((await lineText(page)).includes("아까도"), `거듭된 사적 질문에 선을 그음: ${await lineText(page)}`);
  await shot(page, "17-mobile-free");
  await page.locator('[data-testid="free-exit"]').tap();
  await proceed(page, true);
  await choose(page, "deny", true);
  await proceed(page, true);
  await choose(page, "silent", true);
  await proceed(page, true);
  await choose(page, "bye", true);
  check((await proceed(page, true)) === "ending", "모바일 엔딩 도달");
  const ending = await page.locator('[data-testid="ending"]').getAttribute("data-ending");
  check(ending === "after_rain", `거짓말로 넘긴 경우 엔딩: ${ending}`);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  check(!overflow, "가로 스크롤 없음");
  await shot(page, "18-mobile-ending");
  await ctx.close();
}


async function keyboardRun(browser) {
  console.log("5) 키보드만으로: 시작 → 선택 → 백로그 → 퀵세이브/퀵로드 → 글자 크기");
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  await page.goto(BASE);
  await page.locator('[data-testid="title"]').waitFor();
  check(await page.evaluate(() => document.activeElement?.getAttribute("data-testid")) === "new-game", "시작 화면에서 '새 게임'에 포커스");
  await page.keyboard.press("Enter");
  await page.locator('[data-testid="name"]').waitFor();
  check(await page.evaluate(() => document.activeElement?.getAttribute("data-testid")) === "name", "설정 화면에서 이름 입력에 포커스");
  await page.keyboard.type("하람");
  await page.keyboard.press("Enter");
  await page.locator('[data-testid="map"]').waitFor();
  await page.keyboard.press("Enter"); // '봄 1화' 버튼에 포커스가 있다
  await page.locator('[data-testid="game"]').waitFor();
  for (let i = 0; i < 40 && !(await page.locator('[data-testid="choices"]').isVisible()); i++) {
    await page.keyboard.press("Space");
    await page.waitForTimeout(60);
  }
  check(await page.locator('[data-testid="choices"]').isVisible(), "Space만으로 첫 선택지까지 진행");
  await page.keyboard.press("2"); // 숫자 키로 두 번째 선택지
  await page.waitForTimeout(100);
  check((await page.locator('[data-testid="backlog"]').count()) === 0, "숫자 키 선택 후 진행");
  await page.keyboard.press("l");
  check(await page.locator('[data-testid="backlog"]').isVisible(), "L 키로 지난 대화 열기");
  check((await page.locator('[data-testid="backlog"]').innerText()).includes("처음 알았어요"), "백로그에 고른 선택지가 남음");
  await page.keyboard.press("Escape");
  check(!(await page.locator('[data-testid="backlog"]').isVisible()), "Esc로 닫기");
  await page.keyboard.press("Space");
  await page.waitForTimeout(400);
  const saved = await lineText(page);
  await page.keyboard.press("F5");
  await page.locator('[data-testid="toast"]').waitFor();
  check((await page.locator('[data-testid="toast"]').innerText()).includes("퀵세이브"), "F5 퀵세이브");
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press("Space");
    await page.waitForTimeout(80);
    await page.keyboard.press("Space");
    await page.waitForTimeout(80);
  }
  await page.keyboard.press("F9");
  await page.waitForTimeout(500);
  check((await lineText(page)) === saved, `F9 퀵로드로 같은 줄 복귀: "${saved.slice(0, 24)}"`);
  // 메뉴 → 설정 → 글자 크기
  await page.keyboard.press("Escape");
  check(await page.locator('[data-testid="menu"]').isVisible(), "Esc로 메뉴 열기");
  await page.getByRole("button", { name: "설정" }).click();
  await page.locator('[data-testid="range-text-scale"]').focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowRight");
  const scale = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--text-scale").trim());
  check(scale === "1.5", `글자 크기 150% (--text-scale=${scale})`);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.locator('[data-testid="game"]').waitFor();
  const size = await page.locator('[data-testid="line"]').evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  check(size >= 28, `대사 글자 크기 ${size}px`);
  await shot(page, "19-text-scale");
  await ctx.close();
}

async function readerRun(browser) {
  console.log("6) 읽은 문장만 건너뛰기, 소리 측정");
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  await newGame(page, "다온");
  await page.locator('[data-testid="start-episode"]').click();
  await proceed(page);
  await choose(page, "thanks");
  await proceed(page); // 책 선택지까지 읽는다
  // 다시 처음부터: 같은 브라우저라 읽은 문장 기록이 남아 있다
  await page.locator('[data-testid="btn-menu"]').click();
  await page.getByRole("button", { name: "타이틀로" }).click();
  await page.locator('[data-testid="new-game"]').click();
  await page.locator('[data-testid="name"]').fill("다온");
  await page.locator('[data-testid="setup-start"]').click();
  await page.locator('[data-testid="start-episode"]').click();
  await page.locator('[data-testid="game"]').waitFor();
  const t0 = Date.now();
  await page.locator('[data-testid="btn-skip"]').click();
  await page.locator('[data-testid="choices"]').waitFor({ timeout: 8000 });
  check(Date.now() - t0 < 6000, `읽은 문장을 건너뛰어 첫 선택지까지 ${Date.now() - t0}ms`);
  check((await page.locator('[data-testid="btn-skip"]').getAttribute("aria-pressed")) === "false", "선택지에서 건너뛰기가 멈춤");
  await choose(page, "looks"); // 처음 고르는 선택지 → 처음 보는 문장
  await page.waitForTimeout(200);
  await page.locator('[data-testid="btn-skip"]').click();
  await page.locator('[data-testid="toast"]').waitFor({ timeout: 4000 });
  check((await page.locator('[data-testid="toast"]').innerText()).includes("처음 보는 문장"), "처음 보는 문장에서 건너뛰기가 멈춤");
  // game-feel 스킬 검사: 30ms 간격으로 두 번 흔들고, 1/감쇠(약 0.83초) 안에 원래 자리로 돌아오는지 확인
  const rest = await page.evaluate(async () => {
    const { feel, emit } = window.__feel;
    emit({ type: "feedback", tier: "large", reason: "test" });
    await new Promise((r) => setTimeout(r, 30));
    emit({ type: "feedback", tier: "large", reason: "test" });
    const peak = feel.trauma;
    await new Promise((r) => setTimeout(r, 1000));
    const el = document.querySelector('[data-testid="game"] .will-change-transform');
    return { peak, trauma: feel.trauma, transform: el ? el.style.transform : "none" };
  });
  check(rest.peak > 0.9 && rest.trauma === 0 && rest.transform === "", `흔들림이 겹쳐도 1초 안에 정지 (최대 ${rest.peak.toFixed(2)} → ${rest.trauma})`);
  const m = await page.evaluate(() => window.__audioMeter(14, "rain"));
  check(m.peakDb <= -1, `소리 최대 피크 ${m.peakDb.toFixed(1)} dBFS (≤ -1)`);
  check(m.rmsDb > -45 && m.rmsDb < -14, `소리 평균 크기(RMS) ${m.rmsDb.toFixed(1)} dBFS`);
  await ctx.close();
}

// 가짜 Gemini TTS 서버: 받은 요청을 기록하고 0.4초짜리 사인파 PCM을 돌려준다
function fakeGemini() {
  const http = require("node:http");
  const calls = [];
  const rate = 24000;
  const pcm = Buffer.alloc(rate * 0.4 * 2);
  for (let i = 0; i < pcm.length / 2; i++) pcm.writeInt16LE(Math.round(Math.sin((i / rate) * 2 * Math.PI * 220) * 6000), i * 2);
  const srv = http.createServer((req, res) => {
    let body = "";
    req.on("data", (d) => (body += d));
    req.on("end", () => {
      calls.push({ url: req.url, key: req.headers["x-goog-api-key"], body: JSON.parse(body || "{}") });
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { mimeType: `audio/L16;codec=pcm;rate=${rate}`, data: pcm.toString("base64") } }] } }] }));
    });
  });
  return { srv, calls };
}

async function voiceRun(browser) {
  console.log("7) 인물 목소리 (가짜 Gemini TTS)");
  const fake = fakeGemini();
  await new Promise((r) => fake.srv.listen(0, r));
  const port = PORT + 1;
  const server = await startServer(port, { GEMINI_API_KEY: "fake-key", GEMINI_API_BASE: `http://127.0.0.1:${fake.srv.address().port}/v1beta/models`, GAME_CODE: "spring" });
  const base = `http://localhost:${port}`;
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  const wavs = [];
  page.on("response", (r) => r.url().endsWith("/api/tts") && wavs.push({ status: r.status(), type: r.headers()["content-type"] }));
  try {
    await page.goto(base);
    await page.evaluate(() => localStorage.setItem("seasons-reach.game-code", "spring"));
    await newGame(page, "다온", base);
    await page.locator('[data-testid="start-episode"]').click();
    let heard = false;
    for (let i = 0; i < 40 && !heard; i++) {
      await page.locator('[data-testid="textbox"]').click();
      await page.waitForTimeout(150);
      heard = await page.evaluate(() => window.__voiceStatus() === "playing");
    }
    check(heard, "인물 대사에서 목소리가 재생됨");
    check(wavs.length > 0 && wavs.every((w) => w.status === 200 && w.type === "audio/wav"), `음성 응답 ${wavs.length}건이 모두 WAV`);
    check(fake.calls.length > 0 && fake.calls.every((c) => c.key === "fake-key"), "API 키는 서버에서만 Gemini로 전달됨");
    const voices = new Set(fake.calls.map((c) => c.body.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName));
    check(voices.size === 1, `서연 대사는 한 목소리로 읽음 (${[...voices].join(", ")})`);
    // 넘기면 이전 음성이 끊기고, 목소리를 끄면 더 부르지 않는다
    await page.locator('[data-testid="btn-menu"]').click();
    await page.getByRole("button", { name: "설정" }).click();
    await page.locator('[data-testid="toggle-voice"]').click();
    await page.locator('[data-testid="settings"]').waitFor();
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
    const before = fake.calls.length;
    let clicks = 0;
    for (let i = 0; i < 12; i++) {
      if (!(await page.locator('[data-testid="textbox"]').isVisible())) break;
      await page.locator('[data-testid="textbox"]').click();
      clicks++;
      await page.waitForTimeout(120);
    }
    check(clicks >= 6 && fake.calls.length === before, `목소리를 끄면 음성을 요청하지 않음 (대사 ${clicks}번 넘김)`);
  } finally {
    await ctx.close();
    fake.srv.close();
    if (process.platform === "win32") server.kill();
    else process.kill(-server.pid, "SIGTERM");
  }
}

(async () => {
  const server = await startServer();
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  try {
    await desktopFullRun(browser);
    await saveLoadRun(browser);
    await apiDownRun(browser);
    await mobileRun(browser);
    await keyboardRun(browser);
    await readerRun(browser);
    await voiceRun(browser);
  } catch (e) {
    failures++;
    console.error(e);
  } finally {
    await browser.close();
    if (process.platform === "win32") server.kill();
    else process.kill(-server.pid, "SIGTERM");
  }
  console.log(failures ? `\n실패 ${failures}건` : "\n모든 종단 간 검사 통과");
  process.exit(failures ? 1 : 0);
})();
