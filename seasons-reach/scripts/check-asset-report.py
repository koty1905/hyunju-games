"""asset_report.py의 JSON 결과에 이 프로젝트의 조건을 더해 검사한다.

asset_report.py는 크기와 알파를 본다. 여기서는 그림이 실제로 그려졌는지(빈 렌더링이 아닌지)를
캔버스 덮임 비율로 확인하고, 같은 인물의 표정 파일이 서로 다른지 확인한다.
사용법: python3 scripts/check-asset-report.py build/asset-qa/characters-report.json --min-coverage 0.2
"""
import argparse
import json
import sys

parser = argparse.ArgumentParser()
parser.add_argument("report")
parser.add_argument("--min-coverage", type=float, default=0.2)
args = parser.parse_args()

report = json.load(open(args.report, encoding="utf-8"))
failures = []
if not report.get("ok"):
    failures.append("asset_report.py가 문제를 보고했습니다")
sizes = {}
for a in report["assets"]:
    name = a["path"].rsplit("/", 1)[-1]
    coverage = 1 - a["transparent_pixels"] / (a["width"] * a["height"])
    if coverage < args.min_coverage:
        failures.append(f"{name}: 그림이 캔버스의 {coverage:.0%}만 덮습니다 (빈 렌더링 의심)")
    sizes.setdefault(a["bytes"], []).append(name)
for size, names in sizes.items():
    if len(names) > 1:
        failures.append(f"서로 같은 크기의 파일: {', '.join(names)} (같은 그림이 렌더링되었을 수 있음)")

for f in failures:
    print("FAIL", f)
print(f"{len(report['assets'])}개 검사, 실패 {len(failures)}건")
sys.exit(1 if failures else 0)
