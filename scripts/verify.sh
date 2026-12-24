#!/usr/bin/env bash
# 空白の検査・テンプレートの資産の確認・依存の導入・型チェック・成果物を消してからのビルド・xrift check を順に行う。
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."

git diff --check "$(git hash-object -t tree /dev/null)" HEAD
node scripts/template-assets.mjs check
for file in public/signs.webp public/reverb.png public/market.webp public/dining.webp public/frontage.webp public/optics.webp public/boutique.webp public/outfits.glb public/plants.webp public/rain.webp; do
  test -s "$file" && git cat-file -e "HEAD:$file" || { echo "missing or uncommitted $file" >&2; exit 1; }
done
npm ci --no-audit --no-fund
npm run typecheck
node --test scripts/check-report.test.mjs
rm -rf -- dist
npm run build
node --test scripts/world.test.mjs scripts/kaze.test.mjs scripts/career.test.mjs scripts/stream.test.mjs scripts/harpo.test.mjs

report="$(mktemp)"
trap 'rm -f -- "$report"' EXIT
# 種類（world / item）を書かない。書くと --build・--json が親のコマンドに取られて子に渡らない（xrift-poc #57）。
status=0
xrift check --json > "$report" || status=$?
node scripts/check-report.mjs "$report" "$status"
