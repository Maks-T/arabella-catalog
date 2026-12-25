#!/usr/bin/env bash
# Собирает каталог и кладёт dist/ одним коммитом в отдельную ветку.
# Рабочая копия и текущая ветка не меняются.
#   bash scripts/deploy.sh             собрать и выложить
#   bash scripts/deploy.sh --dry-run   собрать и показать, что уйдёт, без пуша
# Настройки: DEPLOY_BRANCH (deploy/catalog), DEPLOY_REMOTE (origin)
set -euo pipefail

branch="${DEPLOY_BRANCH:-deploy/catalog}"
remote="${DEPLOY_REMOTE:-origin}"
dry=0
case "${1:-}" in
  '') ;;
  --dry-run) dry=1 ;;
  *) echo "Неизвестный параметр: $1" >&2; exit 2 ;;
esac

cd "$(dirname "${BASH_SOURCE[0]}")/.."
git check-ref-format "refs/heads/$branch" || { echo "Неверное имя ветки: $branch" >&2; exit 1; }
if [[ "$branch" != deploy/* ]]; then
  echo "Ветка должна начинаться с deploy/, чтобы не затереть исходники: $branch" >&2
  exit 1
fi

node scripts/build.mjs

ref="refs/heads/$branch"
remote_line="$(git ls-remote "$remote" "$ref")"
old="${remote_line%%[[:space:]]*}"
if [[ -n "$old" ]]; then
  git fetch -q --depth=1 "$remote" "$ref"
  if ! git cat-file -e "$old:catalog-build.json" 2>/dev/null; then
    echo "В ветке $branch лежит не сборка каталога. Задайте другую через DEPLOY_BRANCH." >&2
    exit 1
  fi
fi

git_dir="$(git rev-parse --absolute-git-dir)"
source_sha="$(git rev-parse --short HEAD)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
export GIT_INDEX_FILE="$tmp/index"
(cd dist && git --git-dir="$git_dir" --work-tree=. add -A -f .)
tree="$(git write-tree)"
echo "Ветка: $remote/$branch, файлов: $(git ls-tree -r --full-tree --name-only "$tree" | wc -l | tr -d ' ')"

if [[ -n "$old" && "$(git rev-parse "$old^{tree}")" == "$tree" ]]; then
  echo "Изменений нет, выкладывать нечего."
  exit 0
fi
if [[ "$dry" == 1 ]]; then
  echo "Пробный запуск: пуша не было."
  exit 0
fi

commit="$(git commit-tree "$tree" -m "build: $source_sha")"
# История сборок не копится. Пуш пройдёт, только если ветку никто не обновил за это время.
git push --force-with-lease="$ref:$old" "$remote" "$commit:$ref"
echo "Выложено: $commit"
