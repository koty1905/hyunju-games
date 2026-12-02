// 에셋 검사용 PNG 렌더러 (create-game-assets 스킬 11단계).
// SVG 인물(투명 배경)과 배경을 실제 크기의 PNG로 그려 build/asset-qa/에 둔다.
// 그다음 스킬의 asset_report.py, build_preview_sheet.py로 크기·알파를 검사하고 대조표를 만든다.
// 사용법: node scripts/render-asset-pngs.cjs
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "public/assets/manifest.json"), "utf8"));
const out = path.join(root, "build/asset-qa");

(async () => {
  fs.mkdirSync(path.join(out, "characters"), { recursive: true });
  fs.mkdirSync(path.join(out, "backgrounds"), { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const render = async (file, dest, w, h) => {
    await page.setViewportSize({ width: w, height: h });
    // SVG 파일을 직접 연다 (빈 페이지에서 file:// 이미지를 불러오면 막혀서 빈 그림이 찍힌다)
    await page.goto("file://" + path.join(root, "public", file));
    await page.screenshot({ path: dest, omitBackground: true });
  };
  let n = 0;
  for (const [id, exprs] of Object.entries(manifest.characters)) {
    for (const [expr, file] of Object.entries(exprs)) {
      await render(file, path.join(out, "characters", `${id}-${expr}.png`), 600, 900);
      n++;
    }
  }
  for (const [id, file] of Object.entries(manifest.backgrounds)) {
    await render(file, path.join(out, "backgrounds", `${id}.png`), 1600, 900);
    n++;
  }
  await browser.close();
  console.log(`PNG ${n}개를 ${path.relative(root, out)}에 렌더링했습니다`);
})();
