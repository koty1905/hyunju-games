#!/bin/sh
# Netlify 빌드: 저장소의 게임 파일만 _site로 모아 배포한다. 너에게 닿는 계절만 빌드 단계가 있다.
# 저장소 전체(.)를 배포하면 Netlify가 되살린 예전 빌드 캐시(node_modules 등)까지 함께 올라가므로 이렇게 한다.
set -eu
rm -rf _site _functions
mkdir _site _functions
for f in *; do
  case "$f" in
    _site|_functions|node_modules|README.md|netlify.toml|build.sh|seasons-reach) ;;
    *) cp -R "$f" _site/ ;;
  esac
done
# 너에게 닿는 계절: 소스를 빌드해 화면은 /seasons-reach/에, 대화 API는 Netlify 함수 seasons-dialogue로 둔다
(
  cd seasons-reach
  npm ci --no-audit --no-fund
  VITE_BASE=/seasons-reach/ VITE_API_BASE=/seasons-reach/api npx vite build --outDir ../_site/seasons-reach --emptyOutDir
  FUNCTIONS_OUT=../_functions npx vite build --config vite.function.config.ts
  FUNCTION=tts FUNCTIONS_OUT=../_functions npx vite build --config vite.function.config.ts
)
echo "배포할 파일 $(find _site -type f | wc -l)개"
