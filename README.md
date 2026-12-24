# Каталог душевой фурнитуры

Статический сайт: `site/` содержит страницу, данные и картинки. Зависимостей нет, нужен Node.js 20 или новее.

```bash
npm run dev         # посмотреть исходники на http://localhost:4173
npm run build       # проверить данные и собрать dist/
npm run deploy:dry  # собрать и показать, что уйдёт, без пуша
npm run deploy      # собрать и выложить в ветку deploy/catalog
```

## Деплой

Сборка уходит одним коммитом в ветку `deploy/catalog`. Рабочая копия не меняется, история сборок не копится.

Схема та же, что у showers-3d, но ветка своя, чтобы не перезаписать сборку виджета в `deploy/build`. Скрипт откажется писать в ветку, где лежит не каталог.

Через GitHub Actions (`.github/workflows/catalog-deploy.yml`) деплой идёт по пушу в `demo` или вручную:

```bash
git push origin main:demo
```

| Переменная репозитория | По умолчанию | Зачем |
| --- | --- | --- |
| `CATALOG_DEPLOY_BRANCH` | `deploy/catalog` | другая ветка, имя должно начинаться с `deploy/` |
| `CATALOG_DIR` | `.` | папка каталога, если он лежит внутри другого репозитория |

Внутри другого репозитория файл workflow нужно перенести в корневую папку `.github/workflows/`.

## Открыть сборку на сервере

Первый раз:

```bash
git clone --depth 1 --single-branch -b deploy/catalog <адрес репозитория> catalog
```

Обновление:

```bash
cd catalog && git fetch --depth 1 origin deploy/catalog && git reset --hard FETCH_HEAD
```

Папку `catalog` отдаёт любой веб-сервер, закройте в нём доступ к `.git`. Для GitHub Pages выберите ветку `deploy/catalog` и папку `/ (root)`.
