// GAME_BASE=http://localhost:8787 node tests/e2e/daily.cjs
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
require("tsx/cjs");
const { DAILY_MOMENTS } = require("../../src/data/daily.ts");
const root = path.join(__dirname, "../..");
const shots = process.env.SHOTS || path.join(root, "test-results/daily");
fs.mkdirSync(shots, { recursive: true });
function check(value, message) { if (!value) throw new Error(message); }

(async () => {
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  let cases = 0;
  try {
    for (const [name, viewport] of [["desktop", { width: 1440, height: 1000 }], ["mobile", { width: 390, height: 844 }]]) {
      const context = await browser.newContext({ viewport });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("response", (r) => { if (r.status() >= 400 && /assets\//.test(r.url())) errors.push(`${r.status()} ${r.url()}`); });
      await page.goto(process.env.GAME_BASE || "http://localhost:8787", { waitUntil: "networkidle" });
      await page.getByTestId("open-daily").click();
      for (const character of ["seoyeon", "jiwoo", "harin", "doyoon"]) {
        await page.getByTestId(`daily-person-${character}`).click();
        for (const moment of DAILY_MOMENTS.filter((m) => m.character === character)) {
          await page.getByTestId(`daily-moment-${moment.id}`).click();
          await page.waitForFunction(() => [...document.querySelectorAll('[data-testid="daily-stage"] img')].every((i) => i.complete && i.naturalWidth > 0));
          check(await page.getByTestId("daily-stage").getAttribute("data-art") === moment.art, `${moment.id}: 그림 선택`);
          check(await page.getByTestId("daily-line").innerText() === moment.lines[0], `${moment.id}: 대화 초기화`);
          await page.getByTestId("daily-next").click();
          for (let choice = 0; choice < 2; choice++) {
            await page.getByTestId(`daily-choice-${choice}`).click();
            check(await page.getByTestId("daily-line").innerText() === moment.choices[choice].reply, `${moment.id}: 선택 응답 ${choice}`);
            cases++;
            await page.getByTestId("daily-replay").click();
            await page.getByTestId("daily-next").click();
          }
          check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${moment.id}: 화면 가로 넘침`);
          if (moment.kind === "scene") {
            await page.getByTestId("daily-stage").scrollIntoViewIfNeeded();
            await page.screenshot({ path: path.join(shots, `${name}-${character}.png`), fullPage: true });
          }
        }
      }
      check(errors.length === 0, errors.join("\n"));
      await page.getByTestId("back").click();
      await page.getByTestId("new-game").waitFor();
      await context.close();
      console.log(`${name}: 인물 4명, 일상 16개, 선택 응답 32개 통과`);
    }
    console.log(`윤서의 하루: ${cases}개 선택 응답 통과`);
  } finally { await browser.close(); }
})().catch((err) => { console.error(err); process.exitCode = 1; });
