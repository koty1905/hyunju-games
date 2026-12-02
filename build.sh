#!/bin/sh
# Netlify 빌드: 저장소의 게임 파일만 _site로 모아 배포한다.
# 저장소 전체(.)를 배포하면 Netlify가 되살린 예전 빌드 캐시(node_modules 등)까지 함께 올라가므로 이렇게 한다.
set -eu
rm -rf _site
mkdir _site
for f in *; do
  case "$f" in
    _site|node_modules|README.md|netlify.toml|build.sh) ;;
    *) cp -R "$f" _site/ ;;
  esac
done
echo "배포할 파일 $(find _site -type f | wc -l)개"
