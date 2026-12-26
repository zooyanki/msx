# Приложение для Media Station X: просмотр фильмов. Спецификация v0.1

Дата: 26.12.2026. Статус: черновик для обсуждения с Ильёй.
Целевое устройство: телевизор Hisense на VIDAA (подтверждено Ильёй 26.12.2026).
Репозиторий: GitHub `zooyanki`, хостинг GitHub Pages. Код пишет Петр, проверяет Ники.

---

## 1. Коротко

- **MSX на VIDAA.** Приложение Media Station X из магазина VIDAA App Store (для VIDAA U6+) **снято с распространения в октябре 2026 года**. Так написано в официальной таблице платформ MSX: «Discontinued in October 2026 due to a new annual app fee required by VIDAA» ([MSX Platform Support](https://msx.benzac.de/info/?tab=PlatformSupport)). Если MSX уже стоит на телевизоре, его лучше не удалять: сторонние инструкции предупреждают, что заново поставить его может не получиться ([MSXPlayer: Hisense VIDAA](https://msxplayer.ru/docs/devices/hisense-vidaa)).
- **Рабочий путь для VIDAA: веб-версия MSX во встроенном браузере телевизора.** Та же таблица для «Other TVs» советует открыть `http://msx.benzac.de` в обычном браузере. Наше приложение открывается прямой ссылкой с параметром `start`, стартовый параметр вводить не нужно.
- **Главный риск: mixed content.** GitHub Pages работает только по HTTPS. Если MSX открыт по HTTPS, браузер блокирует запросы и видео по HTTP к TorrServer и Jackett в локальной сети. Поэтому MSX открываем **по HTTP** (`http://msx.benzac.de/...`). Подробности в разделе 4.
- **Второй риск: CORS у Jackett.** По умолчанию он выключен. Нужно включить «Allow CORS» в настройках Jackett (проверено на Jackett 0.25.282). TorrServer отдаёт CORS-заголовки сам (проверено на MatriX.153).
- **Третий риск: кодеки.** TorrServer отдаёт файл как есть, без перекодирования. Если в раздаче MKV с AC3/DTS или HEVC, браузер VIDAA может не воспроизвести звук или видео. Это нужно проверить на телевизоре Ильи.

---

## 2. Результаты исследования

### 2.1. MSX на Hisense VIDAA

| Вопрос | Что выяснили | Источник |
| --- | --- | --- |
| Есть ли MSX в магазине VIDAA | Был, для VIDAA U6+. С октября 2026 года снят: VIDAA ввела ежегодную плату за размещение приложений | [MSX Platform Support](https://msx.benzac.de/info/?tab=PlatformSupport) |
| Как запустить MSX без приложения | Открыть `http://msx.benzac.de` во встроенном браузере телевизора | там же, строка «Other TVs and desktops/tablets/phones» |
| Подтверждения со стороны | С октября 2026 года MSX для VIDAA не поддерживается, совет тот же: браузер, либо магазины Vewd/Foxxum на части моделей Hisense | [tv-ch.ru](https://tv-ch.ru/media-station-x-and-lampa/), [LampaGuide](https://lampaguide.com/install/hisense-vidaa) |
| Если браузер не открывает MSX | Один пользователь Hisense VIDAA в комментарии от 26.11.2026 пишет, что браузер MSX не открыл. Значит, **первым делом проверяем на телевизоре Ильи, открывается ли веб-версия** | комментарии на [tv-ch.ru](https://tv-ch.ru/media-station-x-and-lampa/) |
| TorrServer на самом телевизоре | Для VIDAA сборки TorrServer нет, он работает на другом устройстве в сети (у нас на компьютере Ильи с Windows) | [LampaGuide](https://lampaguide.com/install/hisense-vidaa) |

Варианты, если веб-версия MSX в браузере VIDAA не заработает:
1. Если MSX уже установлен из магазина VIDAA и запускается, пользоваться им. Не удалять.
2. Проверить, есть ли на модели магазин Vewd или Foxxum: MSX там по-прежнему есть, версия 0.1.169 ([Platform Support](https://msx.benzac.de/info/?tab=PlatformSupport)).
3. Сторонние способы установки через смену DNS (их описывает, например, MSXPlayer). Мы их не рекомендуем как основной путь: они зависят от прошивки и могут перестать работать.
4. Внешнее устройство (приставка). По уточнению задачи вариант с Android TV не прорабатываем.

Версию VIDAA можно посмотреть так: Home → Настройки → Поддержка → Об устройстве ([MSXPlayer](https://msxplayer.ru/docs/devices/hisense-vidaa)). Её стоит записать при первой проверке.

### 2.2. Как устроено приложение MSX

- **MSX работает только на стороне клиента.** Серверной части у него нет, JSON отдаёт любой HTTP-сервер. Таймаут каждого запроса 30 секунд ([Responses](https://msx.benzac.de/wiki/index.php?title=Responses)).
- **Start object** (`start.json`): поля `name`, `version`, `parameter` (начинается с `menu:` или `content:`), необязательные `welcome` и `launcher` ([Start Object](https://msx.benzac.de/wiki/index.php?title=Start_Object)).
- **Стартовый параметр.** По умолчанию MSX загружает `http(s)://{SERVER}/msx/start.json`. Если файл лежит по другому пути, нужен сервис сокращения ссылок и синтаксис `id:{SERVICE}:{ALIAS}`, с версии 0.1.97. Если MSX открыт по HTTPS, замок безопасности включён всегда, и все JSON и плагины должны быть по HTTPS. Протокол JSON и плагинов MSX сам меняет на https, а протокол медиа (видео, картинок) не меняет, поэтому возможен mixed content ([Setup Start Parameter](https://msx.benzac.de/wiki/index.php?title=Setup_Start_Parameter)).
- **Веб-версия** принимает параметры в адресе, например `?start=...`. Параметр `secure` управляет заменой http на https: `0` означает «JSON и плагины в защищённом контексте переводить на https, медиа никогда не переводить» (по умолчанию), `1` переводит и медиа ([URL Parameters](https://msx.benzac.de/wiki/index.php?title=URL_Parameters)).
- **Меню** (`menu`): массив пунктов, у каждого `label`, `icon`, `data` или `action` ([Menu Root Object](https://msx.benzac.de/wiki/index.php?title=Menu_Root_Object)).
- **Контент**: `type: "list"` или `"pages"`, страницы `pages[].items[]` или шаблон `template` + `items` для сеток одинаковых плиток, например постеров ([Content Root Object](https://msx.benzac.de/wiki/index.php?title=Content_Root_Object), [Content Page Object](https://msx.benzac.de/wiki/index.php?title=Content_Page_Object)).
- **Запросы.** MSX дописывает к URL `?v=<версия>&t=<время>`. Есть подстановки `{PLATFORM}`, `{SECURE}`, `{PLAYER}` и другие ([Requests](https://msx.benzac.de/wiki/index.php?title=Requests)).
- **Interaction plugin** — обычная HTML-страница в фоновом iframe. Она подключает `//msx.benzac.de/js/tvx-plugin.min.js` и реализует обработчик с `init`, `ready`, `handleEvent`, `handleData`, `handleRequest(dataId, data, callback)`. Нажатия клавиш плагин не получает. MSX рекомендует писать плагины на **ES5**, потому что старые браузеры телевизоров не поддерживают ES6 ([Interaction Plugin](https://msx.benzac.de/wiki/index.php?title=Interaction_Plugin)). Загрузка: `content:request:interaction:{DATA_ID}@{URL}`, `menu:request:interaction:...`, `panel:request:interaction:...` ([Internal Actions](https://msx.benzac.de/wiki/index.php?title=Internal_Actions)).
- **Полезные средства плагина** ([Plugin API Reference](https://msx.benzac.de/wiki/index.php?title=Plugin_API_Reference)):
  - `TVXServices.storage` (`get`, `set`, `remove`) хранит настройки. Это надёжнее, чем `localStorage` внутри плагина.
  - `TVXServices.ajax` (`get`, `post`) делает HTTP-запросы.
  - `TVXInteractionPlugin.executeAction(action, data)` выполняет действия MSX.
  - `showContent`, `showPanel`, `showMenu` показывают JSON.
  - `warn`, `error` выводят сообщения.
- **Video plugin** — HTML-страница в iframe с `<video>`, управляется через `TVXVideoPlugin` ([Video/Audio Plugin](https://msx.benzac.de/wiki/index.php?title=Video/Audio_Plugin)). Для v0.1 свой видеоплагин не нужен: хватит встроенного проигрывателя через действие `video:{URL}`. Для субтитров позже можно взять штатный `html5x` ([HTML5X Plugin](https://msx.benzac.de/wiki/index.php?title=HTML5X_Plugin)).
- **Ввод текста.** Штатный Input Plugin показывает экранную клавиатуру, но после ввода делает GET-запрос к «content service» по HTTP URL и ждёт JSON в ответ ([Input Plugin](https://msx.benzac.de/wiki/index.php?title=Input_Plugin)). GitHub Pages статический и такой ответ сформировать не может. Code Panel принимает только цифры ([Code Panel](https://msx.benzac.de/wiki/index.php?title=Code_Panel)). Поэтому делаем **свою экранную клавиатуру как панель MSX**: кнопки-плитки отправляют `interaction:commit:message:key`, плагин собирает строку. Так сделано в плагине TorrServer для MSX (`http://tsmsx.yourok.ru/kbd/eng.json`, см. 2.5).
- **CORS для JSON.** Сервер, который отдаёт JSON для MSX, должен присылать CORS-заголовки, иначе будет ошибка «Server responded with status: 0» ([Setup Precondition](https://msx.benzac.de/wiki/index.php?title=Setup_Precondition), [Tips & Tricks](https://msx.benzac.de/wiki/index.php?title=Tips_%26_Tricks)).
- **GitHub Pages.** У MSX есть официальный пример размещения на GitHub Pages. Репозиторий называется `msx`, тогда стартовый параметр равен `{ACCOUNT}.github.io` с включённым замком ([GitHub Pages Example](https://benzac-de.github.io/msx/)). Проверено 26.12.2026: `https://benzac-de.github.io/msx/start.json` отдаёт `Access-Control-Allow-Origin: *`, а запрос по `http://` перенаправляется на HTTPS.

**Как подключить наше приложение:**

| Способ | Ссылка | Когда |
| --- | --- | --- |
| Браузер VIDAA, прямая ссылка (основной) | `http://msx.benzac.de/?start=menu:request:interaction:init@https://zooyanki.github.io/<repo>/app.html` | Всегда, если браузер открывает MSX |
| Установленный MSX, стартовый параметр | Репозиторий назвать `msx`: тогда `zooyanki.github.io` → `/msx/start.json`. Иначе сократить адрес через is.gd/TinyURL и ввести `id:igd:...` | Если MSX уже стоит на ТВ |
| Установленный MSX, локальный HTTP | `start.json` на компьютере Ильи, например `http://<IP-ПК>:8090/msx/start.json` от TorrServer или отдельный локальный сервер | Запасной вариант |

Примечание: стартовый параметр, который указывает на interaction plugin (`menu:request:interaction:...`), использует сам TorrServer в своём `/msx/start.json` (проверено на MatriX.153).

### 2.3. TorrServer (MatriX): API

Проверено на локальном экземпляре **TorrServer MatriX.153** 26.12.2026, тестовый торрент Sintel (свободный ролик Blender Foundation).

| Действие | Запрос | Ответ / примечание |
| --- | --- | --- |
| Проверка связи | `GET /echo` | Текст версии, например `MatriX.153` |
| Добавить магнет | `POST /torrents` JSON `{"action":"add","link":"magnet:?xt=urn:btih:...","title":"...","poster":"...","save_to_db":false}` | JSON статуса с `hash`. `link` может быть и HTTP-ссылкой на .torrent: проверено, ссылка на sintel.torrent добавилась |
| Статус и список файлов | `POST /torrents` `{"action":"get","hash":"<hash>"}` | `stat` (3 = «Torrent working»), `file_stats[]` с `id`, `path`, `length`. Пока метаданные не получены, `file_stats` может быть пустым, поэтому нужен опрос |
| Список | `POST /torrents` `{"action":"list"}` | Массив статусов |
| Удалить | `POST /torrents` `{"action":"rem","hash":"<hash>"}` (из базы) или `"drop"` | |
| Поток | `GET /stream/<имя файла>?link=<hash или magnet>&index=<id файла>&play` | `video/mp4` для mp4, `Accept-Ranges: bytes`, на Range отвечает 206. То же самое: `GET /play/<hash>/<id>` |
| Субтитры | `GET /subs/<hash>/<id>` | Список дорожек, ссылки вида `/subs/<hash>/<id>?track=N` |

Источники: исходники [stream.go](https://github.com/YouROK/TorrServer/blob/master/server/web/api/stream.go), [torrents.go](https://github.com/YouROK/TorrServer/blob/master/server/web/api/torrents.go), [route.go](https://github.com/YouROK/TorrServer/blob/master/server/web/api/route.go), [README](https://github.com/YouROK/TorrServer).

**CORS у TorrServer.** Включён всегда: `AllowAllOrigins = true`, `AllowPrivateNetwork = true` ([server.go](https://github.com/YouROK/TorrServer/blob/master/server/web/server.go)). Проверено: предварительный запрос OPTIONS с `Access-Control-Request-Private-Network: true` от origin `https://zooyanki.github.io` получает `Access-Control-Allow-Origin: *` и `Access-Control-Allow-Private-Network: true`.

**Авторизация.** Флаг `--httpauth` / `TS_HTTPAUTH=1` включает Basic-авторизацию ([README](https://github.com/YouROK/TorrServer)). Для v0.1 предполагаем, что она выключена.

**HTTPS у TorrServer.** Флаг `--ssl` поднимает HTTPS на порту 8091. Сертификат по умолчанию самоподписанный, телевизоры его не принимают. Доверенный сертификат требует домена (Let's Encrypt DNS-01 или обратный прокси) ([README, раздел HTTPS](https://github.com/YouROK/TorrServer)).

**Встроенная интеграция с MSX.** TorrServer отдаёт `GET /msx/start.json` (стартовый параметр на плагин `tsmsx.yourok.ru`) и `/msx/proxy?url=`.

### 2.4. Jackett: Torznab API

- Адрес: `http://127.0.0.1:9117/api/v2.0/indexers/<indexer>/results/torznab/api?apikey=<ключ>&t=<режим>&...`.
- Режимы: `t=search&q=`, `t=movie&q=&imdbid=&year=`, `t=caps`, `t=indexers`.
- Сводный индексатор `all`: `/api/v2.0/indexers/all/results/torznab/api?apikey=...&t=search&q=...`. Он опрашивает все настроенные индексаторы, результат ограничен 1000 записей, медленные индексаторы замедляют весь ответ.
- Ответ Torznab — XML (RSS). Есть и JSON-вариант: `/api/v2.0/indexers/all/results?apikey=...&Query=...` возвращает `{"Results":[...],"Indexers":[...]}`. Для плагина на ES5 JSON удобнее, потому что не нужен разбор XML.
- Источник: [Jackett README, API Usage](https://github.com/Jackett/Jackett/blob/master/README.md), [Jackett API wiki](https://github.com/Jackett/Jackett/wiki/Jackett-API).

**CORS у Jackett.** По умолчанию выключен. Проверено на **Jackett 0.25.282**: в `ServerConfig.json` стоит `"AllowCORS": false`, и в ответе нет `Access-Control-Allow-Origin`. После включения флажка **«Allow CORS»** в настройках Jackett ответ содержит `Access-Control-Allow-Origin: *`. Но заголовка `Access-Control-Allow-Private-Network` Jackett не отдаёт даже на предварительный запрос с `Access-Control-Request-Private-Network: true`. Старый отчёт о той же проблеме: [issue #2818](https://github.com/Jackett/Jackett/issues/2818).

Поля результата, которые нам нужны: название, размер, сиды, пиры, магнет (`MagnetUri`) или ссылка на .torrent (`Link`), infohash, имя индексатора. Если магнета нет, в TorrServer передаём ссылку на .torrent: TorrServer умеет скачивать .torrent по HTTP (проверено). Jackett проксирует скачивание .torrent через себя, поэтому ссылка ведёт на адрес Jackett.

**Источники (трекеры) пользователь добавляет в Jackett сам.** В коде приложения адресов трекеров нет.

### 2.5. Готовые проекты MSX + TorrServer

| Проект | Что это | Чем полезен |
| --- | --- | --- |
| Плагин TorrServer для MSX, `tsmsx.yourok.ru` (автор damiva), встроен в TorrServer через `/msx/start.json` | Interaction plugin: список торрентов TorrServer, поиск, файлы. Адрес сервера берётся из стартового параметра, протокол — из протокола страницы плагина (`window.location.protocol`) | Образец своей экранной клавиатуры (`kbd/eng.json`, `kbd/rus.json`) и хранения настроек в `TVXServices.storage`. Репозиторий автора: [damiva/ServeMSX](https://github.com/damiva/ServeMSX) |
| [TheoAnastasiadis/MSXTorrentPlugin](https://github.com/TheoAnastasiadis/MSXTorrentPlugin) | Видеоплагин MSX: играет торрент через WebTorrent или через TorrServer в локальной сети | Прямо предупреждает: «When serving the player through an SSL connection the ... local TorrServer more generally might not function due to insecure content». Для запуска использует `serve-insecure` и открывает `http://msx.benzac.de/?start=...` |
| [benzac-de/msx](https://benzac-de.github.io/msx/) | Официальный пример MSX на GitHub Pages | Структура репозитория и `start.json` |

Каталога TMDB с поиском через Jackett среди найденных проектов нет, так что эту связку пишем сами. Код чужих проектов не копируем, берём только идеи.

---

## 3. Архитектура v0.1

```
Hisense VIDAA, встроенный браузер
  └─ http://msx.benzac.de/  (веб-версия MSX, HTTP)
       ├─ interaction plugin app.html + js/*.js  ← https://zooyanki.github.io/<repo>/  (GitHub Pages)
       │     ├─ HTTPS → api.themoviedb.org        каталог, постеры, описания (ключ пользователя)
       │     ├─ HTTP  → http://<IP-ПК>:9117       Jackett, Torznab JSON (ключ пользователя)
       │     └─ HTTP  → http://<IP-ПК>:8090       TorrServer: /echo, /torrents
       └─ встроенный проигрыватель MSX: video:http://<IP-ПК>:8090/stream/...?link=<hash>&index=<id>&play
```

- **Статика на GitHub Pages**: `start.json`, `menu.json`, `app.html` (interaction plugin), `js/` (ES5), `kbd/*.json` (клавиатуры), `img/`. Сборки нет или она минимальная.
- **Вся логика в interaction plugin.** MSX только рисует JSON, который плагин возвращает из `handleRequest`, и выполняет действия.
- **Настройки** хранятся на телевизоре в `TVXServices.storage`: ключ TMDB, адрес и ключ Jackett, адрес TorrServer, язык.
- **Компьютер Ильи (Windows)** держит TorrServer (:8090) и Jackett (:9117) и должен быть включён во время просмотра. Телевизор и компьютер в одной локальной сети.

Поток воспроизведения:
1. Пользователь выбирает фильм в каталоге TMDB.
2. Плагин ищет раздачи в Jackett: сначала `t=movie` с `imdbid`, если IMDb ID известен, иначе `t=search` по оригинальному названию и году.
3. Пользователь выбирает раздачу. Плагин вызывает `POST /torrents add` с магнетом или ссылкой, затем опрашивает `get`, пока не появится `file_stats`.
4. Если видеофайлов несколько, показываем выбор файла, иначе берём самый большой видеофайл.
5. Действие `video:http://<IP-ПК>:8090/stream/<имя>?link=<hash>&index=<id>&play`.

---

## 4. Mixed content и HTTPS: как решаем

**Суть.** Страница, загруженная по HTTPS, не может загружать активные ресурсы (скрипты, iframe, XHR/fetch) по HTTP, а видео и аудио по HTTP блокируются или помечаются как небезопасные ([MDN: Mixed content](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Mixed_content)). Исключение — loopback (`http://127.0.0.1`, `localhost`): браузер считает его безопасным. Но телевизор обращается к компьютеру по адресу локальной сети (`192.168.x.x`), а это не loopback, так что исключение не действует.

Когда возникает проблема:
- MSX открыт как `https://msx.benzac.de`: контекст защищённый, HTTP-запросы к TorrServer и Jackett и HTTP-видео блокируются.
- MSX открыт как `http://msx.benzac.de`: контекст незащищённый, mixed content не возникает. HTTPS-ресурсы GitHub Pages и TMDB с HTTP-страницы грузятся нормально.

**Решение для v0.1: открывать MSX по HTTP.**
1. Основная ссылка: `http://msx.benzac.de/?start=menu:request:interaction:init@https://zooyanki.github.io/<repo>/app.html`.
2. Плагин определяет протокол верхней страницы. Если он https, плагин показывает предупреждение «Откройте MSX по http://, иначе TorrServer и Jackett будут недоступны».
3. Плагин строит адреса TorrServer и Jackett с `http://`, если пользователь не указал `https://` явно.

**Другие варианты (не для v0.1, на случай если HTTP-версия MSX на VIDAA не заработает):**
- **Отдавать приложение по HTTP из локальной сети.** Например, положить статику рядом с TorrServer или поднять простой HTTP-сервер на компьютере. Тогда контекст HTTP, и mixed content нет. Минус: GitHub Pages перестаёт быть единственным местом размещения, обновлять нужно на компьютере.
- **TorrServer и Jackett по HTTPS с доверенным сертификатом.** У TorrServer есть `--ssl`, но самоподписанный сертификат телевизор не примет, нужен домен и Let's Encrypt DNS-01 ([README](https://github.com/YouROK/TorrServer)). Jackett придётся ставить за HTTPS-прокси. Сложно для пользователя.
- **Обратный прокси с HTTPS** перед обоими сервисами. Та же сложность.

**Доступ к локальной сети из публичной страницы (Private/Local Network Access).** Плагин загружен с публичного HTTPS-адреса GitHub Pages и обращается к локальным адресам. Chrome вводит для этого отдельное разрешение и предварительные запросы ([Chrome: Local Network Access](https://developer.chrome.com/blog/local-network-access)). TorrServer на такие запросы отвечает `Access-Control-Allow-Private-Network: true`, Jackett — нет (проверено). Как ведёт себя браузер VIDAA, неизвестно. Ещё одна причина проверить связку на телевизоре до начала разработки M2. Если браузер заблокирует Jackett, запасной путь такой: TorrServer умеет искать через Torznab сам (`GET /torznab/search/*query`, если в его настройках включён поиск Torznab, [route.go](https://github.com/YouROK/TorrServer/blob/master/server/web/api/route.go)). Тогда Jackett настраивается внутри TorrServer, а плагин ходит только в TorrServer, у которого с локальной сетью всё в порядке. Это запасной вариант: по исходной идее Jackett опрашивает само приложение.

---

## 5. Вехи первой версии

### M0. Проверка на телевизоре (до кода)
- Открыть `http://msx.benzac.de` в браузере VIDAA, проверить пульт (стрелки, OK, Назад).
- Открыть `http://msx.benzac.de/?start=menu:https://benzac-de.github.io/msx/data/menu.json` (официальный пример).
- Записать версию VIDAA и модель.
- Если TorrServer уже запускался: открыть тестовое видео `video:http://<IP-ПК>:8090/stream/...` через `?start=`.
- Результат решает, идём ли по основному пути или по запасному (раздел 4).

### M1. Каталог TMDB в MSX
- Репозиторий, GitHub Pages, `app.html` + interaction plugin на ES5.
- Если ключа TMDB нет, открывается экран ввода ключа (своя клавиатура).
- Меню: «Популярные», «Сейчас в кино», «Настройки».
- Сетка постеров: `GET https://api.themoviedb.org/3/movie/popular?api_key=...&language=ru-RU&page=N` ([TMDB Popular](https://developer.themoviedb.org/reference/movie-popular-list)). Постер: `https://image.tmdb.org/t/p/w342/<poster_path>` ([TMDB Images](https://developer.themoviedb.org/docs/image-basics)).
- Листание страниц: пункт «Дальше» или подгрузка следующей страницы.
- Карточка фильма: `GET /3/movie/{id}?api_key=...&language=ru-RU&append_to_response=external_ids`: фон, описание, год, рейтинг, жанры, IMDb ID для поиска.
- Авторизация TMDB: ключ v3 в параметре `api_key` или токен v4 в заголовке `Authorization: Bearer` ([TMDB Auth](https://developer.themoviedb.org/docs/authentication-application)). Для v0.1 берём ключ v3: его проще вводить.
- Готово, когда на телевизоре видны популярные фильмы с постерами и открывается карточка.

### M2. Поиск раздач через Jackett
- Запрос `GET http://<IP-ПК>:9117/api/v2.0/indexers/all/results?apikey=<ключ>&Query=<запрос>` (JSON). Запасной вариант — Torznab XML.
- Запрос строим из оригинального названия и года. Если Jackett и индексаторы поддерживают поиск по IMDb ID, используем его.
- Список раздач: название, размер, сиды, индексатор. Сортировка по сидам.
- Ошибки: Jackett недоступен, неверный ключ, CORS выключен, ничего не найдено. Показываем понятный текст.
- Готово, когда из карточки фильма открывается список раздач с реального Jackett Ильи.

### M3. Воспроизведение через TorrServer
- `POST /torrents add` с магнетом или ссылкой на .torrent, `save_to_db: false`, `title` и `poster` из TMDB.
- Опрос `get` до появления `file_stats`, с ограничением по времени (например, 60 с) и кнопкой отмены.
- Выбор файла, если видеофайлов несколько.
- Запуск `video:http://<IP-ПК>:8090/stream/<имя>?link=<hash>&index=<id>&play`.
- Проверка кодеков на VIDAA: mp4/H.264/AAC, MKV, AC3/DTS, HEVC. Итог записываем.
- Готово, когда выбранная раздача играет на телевизоре, перемотка работает.

### M4. Настройки
- Экран «Настройки»: ключ TMDB, адрес Jackett, ключ Jackett, адрес TorrServer, язык TMDB, проверка соединений (`/echo` TorrServer, `t=caps` Jackett, пробный запрос TMDB), сброс настроек.
- Ввод через свою экранную клавиатуру, раскладки EN и символы; RU для поиска.
- Подсказки, если сервис недоступен: «Проверьте, что Jackett запущен и включён Allow CORS».
- Готово, когда все параметры можно задать с пульта и они сохраняются после перезапуска.

После v0.1 (не входит): субтитры через `html5x` и `/subs`, история просмотров и продолжение, поиск фильмов по названию, сериалы, избранное.

---

## 6. Экраны

1. **Первый запуск.** «Введите ключ TMDB» → клавиатура → проверка ключа → каталог.
2. **Меню** (слева): Популярные · Сейчас в кино · Настройки.
3. **Каталог**: сетка постеров (шаблон плитки примерно 2×4 ячейки), под постером название и год, в конце «Дальше».
4. **Карточка фильма**: фон, название, год, рейтинг, жанры, описание. Кнопки «Найти раздачи» и «Назад».
5. **Раздачи**: список. Строка: название раздачи, размер, сиды/пиры, индексатор. Состояния: загрузка, пусто, ошибка.
6. **Подготовка**: «Получаем список файлов…», пиры, отмена.
7. **Файлы** (если их несколько): имя, размер.
8. **Проигрыватель**: встроенный в MSX.
9. **Настройки**: пункты со значениями (ключи показаны маской), «Проверить», «Сбросить».
10. **Клавиатура**: панель с плитками символов, переключение EN/RU/символы, «Готово», «Стереть».

Управление только пультом. Тексты интерфейса на русском.

---

## 7. Конфигурация

| Параметр | Где хранится | Пример | По умолчанию |
| --- | --- | --- | --- |
| Ключ TMDB (v3) | `TVXServices.storage` | `tmdb.key` | нет, вводится при первом запуске |
| Язык TMDB | storage | `tmdb.lang` | `ru-RU` |
| Адрес Jackett | storage | `jackett.url` | `http://<IP-ПК>:9117` |
| Ключ API Jackett | storage | `jackett.key` | нет |
| Адрес TorrServer | storage | `ts.url` | `http://<IP-ПК>:8090` |
| Сохранять торрент в базе TorrServer | storage | `ts.save` | `false` |

- Ключи хранятся только на телевизоре. В репозиторий и на GitHub Pages ключи не попадают.
- В коде нет адресов трекеров. Индексаторы пользователь добавляет в Jackett сам.
- Адрес приложения: `https://zooyanki.github.io/<repo>/`. Имя репозитория ещё не выбрано (см. вопросы).

---

## 8. Требования к реализации
- Плагин на ES5, без современных библиотек ([Interaction Plugin](https://msx.benzac.de/wiki/index.php?title=Interaction_Plugin)).
- Все ошибки показывать пользователю текстом: сеть, CORS, неверный ключ, таймаут.
- Таймаут MSX 30 с. Поиск в Jackett по всем индексаторам может идти долго, поэтому долгие операции делает сам плагин через `TVXServices.ajax`, а не MSX через загрузку JSON.
- Ники проверяет в браузере на компьютере через `http://msx.benzac.de/?start=...` и на телевизоре по чек-листу M0–M4.

---

## 9. Нерешённые вопросы

1. **Открывается ли `http://msx.benzac.de` в браузере VIDAA у Ильи?** И какая версия VIDAA? От этого зависит основной путь. Есть сообщение пользователя, что браузер MSX не открыл.
2. **Установлен ли MSX на телевизоре из магазина VIDAA?** Если да, его не удалять и использовать.
3. **Разрешает ли браузер VIDAA публичной странице обращаться к локальной сети** (Jackett без заголовка PNA)? Если нет, запасной путь — поиск через TorrServer (`/torznab/search`).
4. **Какие кодеки и контейнеры играет браузер VIDAA** (MKV, HEVC, AC3, DTS)?
5. **Имя репозитория.** Если `msx`, стартовый параметр для установленного MSX будет просто `zooyanki.github.io`. Для браузера имя не важно.
6. **Где будут работать TorrServer и Jackett**: на компьютере Ильи с Windows? Нужен постоянный IP в локальной сети (резервация DHCP на роутере).
7. **Какие индексаторы Илья добавит в Jackett** и поддерживают ли они поиск фильмов по IMDb ID.
8. **Включена ли авторизация TorrServer** (`--httpauth`)? В v0.1 считаем, что нет.
9. Нужен ли поиск фильмов по названию уже в v0.1 или только каталог популярных?
