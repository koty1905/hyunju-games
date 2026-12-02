// 임시 에셋 생성: 인물별 표정 8종 + 디자인 시트, 장소 배경, 에셋 목록(manifest.json).
// 실제 일러스트로 바꾸려면 파일을 덮어쓰거나 manifest.json의 경로만 바꾸면 된다.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { EXPRESSIONS } from "../src/shared/schema";
import { CHARACTERS } from "../src/data/characters";
import { characterSvg, designSheetSvg, DESIGNS } from "./art/character";
import { BACKGROUNDS } from "./art/backgrounds";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "assets");
const manifest: { characters: Record<string, Record<string, string>>; backgrounds: Record<string, string>; sheets: Record<string, string> } = {
  characters: {},
  backgrounds: {},
  sheets: {},
};

for (const [id, design] of Object.entries(DESIGNS)) {
  const dir = join(root, "characters", id);
  mkdirSync(dir, { recursive: true });
  manifest.characters[id] = {};
  for (const e of EXPRESSIONS) {
    writeFileSync(join(dir, `${e}.svg`), characterSvg(design, e));
    manifest.characters[id][e] = `assets/characters/${id}/${e}.svg`;
  }
  const name = CHARACTERS[id as keyof typeof CHARACTERS].name;
  writeFileSync(join(dir, "sheet.svg"), designSheetSvg(design, EXPRESSIONS, name));
  manifest.sheets[id] = `assets/characters/${id}/sheet.svg`;
}

mkdirSync(join(root, "backgrounds"), { recursive: true });
for (const [id, make] of Object.entries(BACKGROUNDS)) {
  writeFileSync(join(root, "backgrounds", `${id}.svg`), make());
  manifest.backgrounds[id] = `assets/backgrounds/${id}.svg`;
}

writeFileSync(join(root, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");

// 출처·라이선스·검사 상태 기록 (create-game-assets 스킬의 asset-manifest 형식).
// technical_checks_passed는 npm run assets:qa가 검사를 통과한 뒤 true로 바꾼다.
const record = (id: string, role: string, path: string, dims: string, alpha: boolean) => ({
  id,
  role,
  path: `public/${path}`,
  status: "placeholder",
  technical: { dimensions: dims, alpha, anchor: alpha ? "bottom-center" : "full-frame", frames: 1, filtering: "vector (SVG)" },
  visual_locks: alpha ? ["palette", "silhouette", "proportions", "facing", "light-direction"] : ["palette", "light-direction", "horizon"],
  source: {
    kind: "procedural-svg",
    url_or_tool: alpha ? "scripts/art/character.ts" : "scripts/art/backgrounds.ts",
    creator: "seasons-reach 프로젝트",
    created_at: new Date().toISOString().slice(0, 10),
    license: "저장소와 같은 조건 (프로젝트 자체 제작)",
    attribution: "",
    prompt_or_source_record: "매개변수형 SVG 생성기. 생성형 AI 이미지는 쓰지 않았다.",
  },
  verification: { native_scale_reviewed: false, in_engine_reviewed: false, technical_checks_passed: false, approved_by: "" },
});
const assetManifest = {
  schema_version: 1,
  art_direction_brief: "docs/ART-DIRECTION.md",
  assets: [
    ...Object.entries(manifest.characters).flatMap(([id, exprs]) =>
      Object.entries(exprs).map(([e, path]) => record(`${id}-${e}`, `${id} 표정 ${e}`, path, "600x900", true)),
    ),
    ...Object.entries(manifest.backgrounds).map(([id, path]) => record(`bg-${id}`, `배경 ${id}`, path, "1600x900", false)),
  ],
};
writeFileSync(join(root, "asset-manifest.json"), JSON.stringify(assetManifest, null, 2) + "\n");
console.log(`에셋 생성 완료: 인물 ${Object.keys(DESIGNS).length}명 × 표정 ${EXPRESSIONS.length}종, 배경 ${Object.keys(BACKGROUNDS).length}종`);
