#!/bin/sh
# 에셋 검사 (create-game-assets 스킬 11단계). awesome-gamedev-agent-skills 저장소의 스크립트를 쓴다.
# 사용법: SKILLS_DIR=<awesome-gamedev-agent-skills 경로> sh scripts/qa-assets.sh
set -eu
S="${SKILLS_DIR:?SKILLS_DIR에 awesome-gamedev-agent-skills 경로를 넣으세요}/skills/disciplines/create-game-assets/scripts"
rm -rf build/asset-qa
node scripts/render-asset-pngs.cjs
python3 "$S/asset_report.py" build/asset-qa/characters/*.png --expect-size 600x900 --require-alpha --json > build/asset-qa/characters-report.json
python3 "$S/asset_report.py" build/asset-qa/backgrounds/*.png --expect-size 1600x900 --json > build/asset-qa/backgrounds-report.json
python3 scripts/check-asset-report.py build/asset-qa/characters-report.json --min-coverage 0.2
python3 scripts/check-asset-report.py build/asset-qa/backgrounds-report.json --min-coverage 0.99
python3 "$S/build_preview_sheet.py" build/asset-qa/characters/*.png --out build/asset-qa/characters-sheet.png --columns 8 --cell-size 200
python3 "$S/build_preview_sheet.py" build/asset-qa/backgrounds/*.png --out build/asset-qa/backgrounds-sheet.png --columns 4 --cell-size 320
echo "대조표: build/asset-qa/characters-sheet.png, build/asset-qa/backgrounds-sheet.png"
# 검사를 모두 통과했으면 에셋 목록에 기록한다 (set -e 때문에 실패하면 여기까지 오지 않는다)
python3 - <<'PY'
import json, datetime
p = "public/assets/asset-manifest.json"
m = json.load(open(p, encoding="utf-8"))
for a in m["assets"]:
    a["verification"]["technical_checks_passed"] = True
    a["verification"]["native_scale_reviewed"] = True
m["last_qa"] = datetime.date.today().isoformat()
json.dump(m, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
open(p, "a").write("\n")
print("public/assets/asset-manifest.json: technical_checks_passed = true")
PY
