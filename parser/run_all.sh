#!/usr/bin/env bash
# Разбирает Broshure.pdf заново и собирает данные и сайт.
#   bash run_all.sh путь/к/Broshure.pdf
# Нужны Python 3.10+, пакеты из requirements.txt и poppler-utils (pdftocairo, pdftoppm).
# Результат: dist/ (данные и картинки) и site/ (страница). Папки data/ и site/ проекта не меняются.
set -euo pipefail
pdf="$(realpath "${1:?Укажите путь к Broshure.pdf}")"
cd "$(dirname "${BASH_SOURCE[0]}")"
jobs="${JOBS:-4}"
export PYTHONHASHSEED=0

rm -rf out dist site svg pk pg
mkdir -p svg pk pg types
ln -sf "$pdf" b.pdf
cp ../data/images/types/* types/

echo '1/4 страницы PDF в вектор и текст'
seq 1 184 | xargs -P "$jobs" -I{} pdftocairo -svg -f {} -l {} b.pdf svg/{}.svg
seq 1 184 | xargs -n 23 -P "$jobs" python3 ext.py > /dev/null

echo '2/4 товары, фото и чертежи'
# Пропущены обложка, содержание и разделители без товаров.
seq 4 184 | grep -vxE '6|7|8|9|21|27|28|29|30|34|43|55|58|64|74|86|90|147|152' | xargs -n 6 -P "$jobs" python3 run.py > /dev/null
python3 - <<'P'
import glob, json
parts = [json.load(open(f)) for f in glob.glob('out/part-*.json')]
json.dump(sorted(sum(parts, []), key=lambda i: i['page']), open('raw.json', 'w'), ensure_ascii=False)
P
python3 manual.py
python3 patch.py

echo '3/4 данные'
python3 final.py > /dev/null
python3 pub.py
python3 w3d.py > /dev/null
python3 xl.py

echo '4/4 страница'
python3 atlas.py
python3 nodes.py
cp page.html site/index.html
cp -r ../site/lib ../site/m3d ../site/*.js site/
echo 'Готово: parser/dist и parser/site'
