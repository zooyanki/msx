# Установка TorrServer, Jackett и MSX (Windows + Hisense VIDAA)

Для Ильи. Команды написаны для **Git Bash (MINGW64)**. Дата: 26.12.2026.
Подробности и источники — в [SPEC_v0.1.md](SPEC_v0.1.md).

Схема: телевизор открывает MSX в браузере. Каталог берётся из TMDB, раздачи ищутся в Jackett на компьютере, видео идёт потоком с TorrServer на компьютере. Компьютер должен быть включён, пока вы смотрите, и находиться в той же сети, что и телевизор.

---

## 0. Узнать IP-адрес компьютера

В Git Bash:

```bash
ipconfig | grep -A 20 -iE "Wireless|Беспровод|Ethernet" | grep -iE "IPv4"
```

Или просто `ipconfig` и найти «IPv4-адрес» у активного адаптера. Это адрес вида `192.168.1.50`. Ниже он обозначен как `<IP-ПК>`.

Желательно закрепить этот адрес за компьютером в настройках роутера (резервирование DHCP), чтобы он не менялся.

---

## 1. TorrServer

### Вариант А. Обычный exe (рекомендуется)

1. Скачать последний `TorrServer-windows-amd64.exe` со страницы [релизов TorrServer](https://github.com/YouROK/TorrServer/releases). Из Git Bash:

```bash
mkdir -p ~/TorrServer && cd ~/TorrServer
curl -L -o TorrServer-windows-amd64.exe https://github.com/YouROK/TorrServer/releases/latest/download/TorrServer-windows-amd64.exe
```

2. Запустить:

```bash
cd ~/TorrServer
./TorrServer-windows-amd64.exe --port 8090
```

Окно не закрывать, пока смотрите. Если Windows Firewall спросит разрешение, разрешить для **частных** сетей.

3. Проверить на компьютере: открыть http://127.0.0.1:8090 в Firefox. В Git Bash:

```bash
curl -s http://127.0.0.1:8090/echo
```

Должна вернуться версия, например `MatriX.153`.

4. Проверить CORS (должно быть `Access-Control-Allow-Origin: *`):

```bash
curl -s -i -H "Origin: http://msx.benzac.de" http://127.0.0.1:8090/echo | grep -i access-control
```

TorrServer разрешает CORS сам, настраивать ничего не нужно.

Авторизацию (`--httpauth`) для первой версии не включаем.

### Вариант Б. Docker Desktop

```bash
docker run -d --name torrserver --restart unless-stopped -p 8090:8090 -v ~/ts:/opt/ts ghcr.io/yourok/torrserver:latest
docker logs torrserver | tail -5
curl -s http://127.0.0.1:8090/echo
```

Остановить и запустить снова: `docker stop torrserver`, `docker start torrserver`.
Источник: [README TorrServer, Docker](https://github.com/YouROK/TorrServer).

---

## 2. Jackett

### Вариант А. Установщик Windows (рекомендуется)

1. Скачать [Jackett.Installer.Windows.exe](https://github.com/Jackett/Jackett/releases/latest/download/Jackett.Installer.Windows.exe) и запустить. По желанию отметить «Install as Windows Service», чтобы Jackett запускался вместе с Windows.
2. Открыть http://127.0.0.1:9117.

Источник: [Jackett README, Windows Installation](https://github.com/Jackett/Jackett/blob/master/README.md).

### Вариант Б. Архив без установки

```bash
mkdir -p ~/Jackett && cd ~/Jackett
curl -L -o Jackett.Binaries.Windows.zip https://github.com/Jackett/Jackett/releases/latest/download/Jackett.Binaries.Windows.zip
unzip -o Jackett.Binaries.Windows.zip
cd Jackett && ./JackettConsole.exe
```

### Вариант В. Docker Desktop

```bash
docker run -d --name jackett --restart unless-stopped -p 9117:9117 -v ~/jackett-config:/config -e TZ=Europe/Moscow lscr.io/linuxserver/jackett:latest
```

Источник: [LinuxServer.io Jackett](https://hub.docker.com/r/linuxserver/jackett/).

### Настройка Jackett

1. В http://127.0.0.1:9117 нажать **Add indexer** и добавить нужные источники. Какие источники использовать, решаете вы: в приложении адресов трекеров нет.
2. Включить флажок **Allow CORS**. По умолчанию он выключен, и без него браузер телевизора не сможет читать ответы Jackett (проверено на Jackett 0.25.282). Сохранить настройки.
3. Скопировать **API Key** вверху страницы. Он понадобится в настройках приложения.
4. Если Jackett просит пароль администратора, задать его. На работу API по ключу это не влияет.

Проверка API и CORS из Git Bash (подставьте свой ключ вместо `<КЛЮЧ>`):

```bash
curl -s "http://127.0.0.1:9117/api/v2.0/indexers/all/results?apikey=<КЛЮЧ>&Query=sintel" | head -c 500
curl -s -i -H "Origin: http://msx.benzac.de" "http://127.0.0.1:9117/api/v2.0/indexers/all/results/torznab/api?apikey=<КЛЮЧ>&t=caps" | grep -i access-control
```

Во второй команде должна быть строка `Access-Control-Allow-Origin: *`. Если её нет, Allow CORS не включён.

Проверка Torznab:

```bash
curl -s "http://127.0.0.1:9117/api/v2.0/indexers/all/results/torznab/api?apikey=<КЛЮЧ>&t=search&q=sintel" | head -c 800
```

---

## 3. Проверить доступ с другого устройства в сети

С телефона в той же Wi-Fi-сети открыть:
- `http://<IP-ПК>:8090/echo` — должна показаться версия TorrServer;
- `http://<IP-ПК>:9117` — должна открыться страница Jackett.

Если не открывается, почти всегда виноват брандмауэр Windows. Разрешить входящие подключения для TorrServer и Jackett в частных сетях: «Брандмауэр Защитника Windows» → «Разрешение взаимодействия с приложением». Ещё одна возможная причина: сеть Windows помечена как «Общедоступная», её нужно переключить на «Частную».

---

## 4. Ключ TMDB

1. Зарегистрироваться на https://www.themoviedb.org.
2. В настройках аккаунта открыть раздел API и запросить ключ.
3. Взять **API Key (v3 auth)**. Его введём на телевизоре при первом запуске приложения.

Источник: [TMDB Authentication](https://developer.themoviedb.org/docs/authentication-application).

---

## 5. MSX на телевизоре Hisense VIDAA

Важно: приложение Media Station X **снято из магазина VIDAA в октябре 2026 года** ([MSX Platform Support](https://msx.benzac.de/info/?tab=PlatformSupport)). Поэтому используем веб-версию в браузере телевизора.

1. Если MSX уже установлен на телевизоре и запускается, **не удаляйте его**.
2. Открыть встроенный браузер VIDAA. Где он находится, подскажет электронное руководство: Настройки → Поддержка → Электронное руководство, поиск «браузер» ([MSXPlayer: Hisense VIDAA](https://msxplayer.ru/docs/devices/hisense-vidaa)).
3. Ввести адрес **по HTTP, без s**: `http://msx.benzac.de`. По HTTPS браузер заблокирует обращения к TorrServer и Jackett в локальной сети (mixed content).
4. Проверить, что пульт работает в MSX: стрелки, OK, Назад.
5. Когда приложение будет опубликовано, открыть прямую ссылку (имя репозитория подставим позже):

```
http://msx.benzac.de/?start=menu:request:interaction:init@https://zooyanki.github.io/<repo>/app.html
```

6. Сохранить эту ссылку в закладки браузера, чтобы не вводить её каждый раз.

Если MSX уже установлен из магазина, стартовый параметр задаётся в Settings → Start Parameter → Setup. Если репозиторий будет называться `msx`, достаточно ввести `zooyanki.github.io`. Если MSX установлен из магазина, он может работать в защищённом контексте, и тогда локальные HTTP-сервисы могут оказаться недоступны. Это нужно проверить.

Если браузер не открывает MSX, сообщите: тогда рассмотрим запасные варианты из SPEC, раздел 2.1.

Запишите, пожалуйста, версию VIDAA: Home → Настройки → Поддержка → Об устройстве.

---

## 6. Что сообщить после установки

- IP-адрес компьютера.
- Версию VIDAA и открывается ли `http://msx.benzac.de` в браузере телевизора.
- Открываются ли `http://<IP-ПК>:8090/echo` и `http://<IP-ПК>:9117` с телефона.
- Установлен ли MSX на телевизоре из магазина.
