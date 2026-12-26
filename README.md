# MSX Фильмы

Приложение для [Media Station X](https://msx.benzac.de): каталог фильмов TMDB, настройки TorrServer/Jackett и страница диагностики (вехи **M0** и **M1**). Поиск раздач и воспроизведение торрентов — в следующих вехах (M2/M3).

Спецификация и установка бэкенда на Windows: [`design/SPEC_v0.1.md`](design/SPEC_v0.1.md), [`design/SETUP_windows.md`](design/SETUP_windows.md).

Интерфейс на русском. Код плагина — **ES5** (старые браузеры ТВ). Ключи API **не** хранятся в репозитории.

---

## GitHub Pages

1. Репозиторий должен называться **`msx`** (уже так): тогда стартовый параметр MSX — просто `zooyanki.github.io`.
2. GitHub → **Settings → Pages**.
3. **Source**: Deploy from a branch → ветка **`main`**, папка **`/` (root)**.
4. Сохранить. Через минуту проверьте:  
   `https://zooyanki.github.io/msx/start.json`

`start.json` лежит в корне и указывает на interaction plugin `app.html`.

---

## Запуск на телевизоре

### Вариант A — установленный MSX (VIDAA / Android TV)

1. **Не удаляйте** MSX, если он уже стоит (в магазине VIDAA снят с публикации в октябре 2026).
2. Settings → Start Parameter → Setup.
3. Введите стартовый параметр: **`zooyanki.github.io`**  
   (MSX загрузит `https://zooyanki.github.io/msx/start.json`).
4. Для TorrServer/Jackett в локальной сети предпочтительнее открывать веб-MSX по **HTTP** (см. вариант B): установленное приложение может работать в HTTPS-контексте и блокировать LAN.

### Вариант B — браузер / веб-MSX (рекомендуется для Hisense VIDAA)

Откройте **по HTTP (без s)**:

```
http://msx.benzac.de/?start=menu:request:interaction:init@https://zooyanki.github.io/msx/app.html
```

HTTPS у MSX блокирует запросы к `http://<IP-ПК>:8090` / `:9117` (mixed content). Подробности — в SPEC, раздел 4.

Сохраните ссылку в закладки браузера ТВ.

---

## Проверка в браузере на компьютере

```bash
npm run serve
```

Затем откройте **по HTTP**:

```
http://msx.benzac.de/?start=menu:request:interaction:init@http://127.0.0.1:8080/app.html
```

Локальный сервер отдаёт CORS (`--cors`). Для живого каталога TMDB нужен ключ v3 (themoviedb.org → API); без ключа есть **Демо-каталог** (фильмы Blender).

В новых Chrome при тесте с `127.0.0.1` браузер может блокировать Local Network Access (публичная страница → localhost). Если плагин не грузится, разрешите доступ к локальной сети или временно запустите Chrome с отключёнными проверками LNA. На телевизоре к GitHub Pages эта проблема не относится.

---

## Что умеет сейчас

| Раздел | Содержимое |
| --- | --- |
| Каталог | Популярные / Сейчас в кино / Топ рейтинга (TMDB, `ru-RU`), постеры, карточка фильма |
| Настройки | Ключ TMDB, base URL API и картинок (прокси), TorrServer, Jackett URL + key; экранная клавиатура; проверка связей; сброс |
| Диагностика (M0) | Версия/платформа MSX, проверка TorrServer (`/echo`) и Jackett (`caps`), тест кодеков по публичным URL, Sintel через TorrServer (магнет) |

На первом запуске приложение просит ключ TMDB. Клавиатура своя (Input Plugin MSX требует ответ сервера — на статическом Pages его нет).

---

## Разработка

```bash
npm run check   # JSON + ES5-проверка + unit-тесты
npm test
```

Структура:

- `app.html` + `js/*` — interaction plugin
- `start.json` — вход для установленного MSX
- `design/` — спецификация и setup
- `test/` — автопроверки
- `.github/workflows/ci.yml` — CI

Трекеры в код не зашиты: индексаторы настраиваются только в Jackett на ПК пользователя.
