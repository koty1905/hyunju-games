const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");

async function shot(page, name) {
  if (!process.env.SHOTS) return;
  fs.mkdirSync(process.env.SHOTS, { recursive: true });
  await page.screenshot({ path: path.join(process.env.SHOTS, name + ".png") });
}

async function tour(browser, mobile) {
  const ctx = await browser.newContext({ viewport: mobile ? { width: 360, height: 800 } : { width: 1360, height: 850 }, hasTouch: mobile, reducedMotion: "no-preference" });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => { if (r.url().includes("/assets/") && r.status() >= 400) errors.push(r.url()); });
  const click = (locator) => mobile ? locator.tap() : locator.click();
  const id = (key) => page.getByTestId(key);
  const walker = (actor) => page.locator('[data-walker="'+actor+'"]');
  try {
    await page.goto(process.env.GAME_BASE || "http://localhost:8787", { waitUntil: "networkidle" });
    await click(id("new-game"));
    await id("name").fill("하늘");
    await click(id("setup-start"));
    await id("walk-map").waitFor();
    await page.waitForLoadState("networkidle");
    await page.locator(".city-walkers img").evaluateAll(images => Promise.all(images.map(img => img.decode())));
    await shot(page, mobile ? "mobile-map" : "desktop-map");
    assert.equal(await page.locator("[data-walker]").count(), 4);
    for (const [actor, place] of [["seoyeon","home"],["harin","bookstore"],["jiwoo","alley"],["doyoon","cinema"]]) {
      await click(id("walker-"+actor));
      const before = await walker(actor).getAttribute("transform");
      await page.evaluate((a) => {
        window.walkFrames = new Set();
        const figure = document.querySelector('[data-walker="'+a+'"]');
        window.walkObserver = new MutationObserver(() => {
          const frame = figure.querySelector("svg");
          if (frame?.querySelector("image")?.getAttribute("href")?.includes("stride-"+a)) window.walkFrames.add(frame.getAttribute("viewBox"));
        });
        window.walkObserver.observe(figure, {attributes:true, subtree:true, childList:true});
      },actor);
      await click(id("pin-"+place));
      const label = await id("pin-"+place).innerText();
      await page.waitForFunction((l) => document.querySelector(".city-help")?.textContent.includes(l+" 도착"), label);
      const frames = await page.evaluate(() => { window.walkObserver.disconnect(); return window.walkFrames.size; });
      assert.ok(frames >= 2, actor + " 보행 프레임 " + frames);
      assert.notEqual(await walker(actor).getAttribute("transform"), before);
      assert.equal(await id("pin-"+place).getAttribute("aria-pressed"), "true");
    }
    await click(id("visit-daily"));
    assert.equal(await id("daily-stage").getAttribute("data-art"), "harin-credits");
    await click(id("daily-person-harin"));
    await click(id("daily-moment-harin-fieldwork"));
    await id("daily-stage").scrollIntoViewIfNeeded();
    const box = await id("daily-stage").boundingBox();
    await page.mouse.move(box.x+box.width*.12,box.y+box.height*.4);
    await page.waitForTimeout(180);
    const transforms = () => id("daily-stage").evaluate((el) => [".depth-back",".depth-actor",".depth-front"].map(s => getComputedStyle(el.querySelector(s)).transform));
    assert.equal(new Set(await transforms()).size,3);
    await id("daily-stage").evaluate(el => Promise.all(el.getAnimations({subtree:true}).map(a => a.finished)));
    await shot(page,mobile ? "mobile-daily" : "desktop-daily");
    await page.emulateMedia({reducedMotion:"reduce"});
    await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-testid="daily-stage"] .depth-front')).transform === "none");
    await click(id("back"));
    assert.equal(await id("pin-cinema").getAttribute("aria-pressed"),"true");
    assert.equal(await id("walker-doyoon").getAttribute("aria-pressed"),"true");
    await click(id("pin-home"));
    await page.waitForSelector('[data-walker="doyoon"][data-walking="false"]');
    const before = await walker("doyoon").getAttribute("transform");
    await id("walk-map").focus();
    await page.keyboard.press("ArrowLeft");
    await page.waitForFunction((old) => document.querySelector('[data-walker="doyoon"]').getAttribute("transform") !== old, before);
    const floor = await id("walk-map").evaluate((svg) => {
      const p=new DOMPoint(328+(7-4.5)*33,120+(7+4.5)*16.5).matrixTransform(svg.getScreenCTM());
      return [p.x,p.y];
    });
    const oldFloor = await walker("doyoon").getAttribute("transform");
    if(mobile) await page.touchscreen.tap(...floor); else await page.mouse.click(...floor);
    await page.waitForFunction((old) => document.querySelector('[data-walker="doyoon"]').getAttribute("transform") !== old, oldFloor);
    if (mobile) {
      await click(id("pin-bookstore"));
      await click(id("start-episode"));
      await page.emulateMedia({reducedMotion:"no-preference"});
      const stage = id("stage-click");
      const box = await stage.boundingBox();
      const y = box.y + box.height * .6;
      const touch = await ctx.newCDPSession(page);
      await stage.evaluate(el => { window.stageTaps = 0; el.addEventListener("click", () => window.stageTaps++); });
      await touch.send("Input.dispatchTouchEvent", {type:"touchStart", touchPoints:[{x:box.width*.25,y}]});
      await touch.send("Input.dispatchTouchEvent", {type:"touchMove", touchPoints:[{x:box.width*.72,y}]});
      await page.waitForFunction(() => Number(document.querySelector("[data-depth-scene]").style.getPropertyValue("--look-x")) > 0);
      await touch.send("Input.dispatchTouchEvent", {type:"touchEnd", touchPoints:[]});
      assert.equal(await page.evaluate(() => window.stageTaps),0);
      await page.touchscreen.tap(box.width*.4,y);
      assert.equal(await page.evaluate(() => window.stageTaps),1);
      await touch.detach();
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth<=innerWidth), true);
    assert.deepEqual(errors, []);
    console.log((mobile ? "모바일" : "데스크톱")+" · 네 인물 보행, 여섯 장소 지도, 장소별 일상, 복귀, 시차와 움직임 줄이기 통과");
  } finally { await ctx.close(); }
}

(async () => {
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  try { await tour(browser, false); await tour(browser, true); }
  finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
