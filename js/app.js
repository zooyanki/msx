/******************************************************************************/
/* MSX Movies — interaction plugin handler (ES5)                            */
/******************************************************************************/
(function () {
  "use strict";

  var u = MSXApp.util;
  var settings = MSXApp.settings;
  var tmdb = MSXApp.tmdb;
  var ui = MSXApp.ui;
  var kbd = MSXApp.keyboard;
  var net = MSXApp.net;
  var ts = MSXApp.torrserver;
  var jackett = MSXApp.jackett;

  var cachedInfo = null;
  var editReturn = "settings";

  function notify(msg) {
    TVXInteractionPlugin.info(msg);
  }

  function warn(msg) {
    TVXInteractionPlugin.warn(msg);
  }

  function reloadContent() {
    TVXInteractionPlugin.executeAction("reload:content");
  }

  function showContent(data) {
    TVXInteractionPlugin.showContent(data);
  }

  function showPanel(data) {
    TVXInteractionPlugin.showPanel(data);
  }

  function showMenu(data) {
    TVXInteractionPlugin.showMenu(data);
  }

  function fetchInfo(done) {
    TVXInteractionPlugin.requestData("info:extended", function (resp) {
      if (resp && resp.info) {
        cachedInfo = resp.info;
      } else if (resp && resp.error) {
        TVXInteractionPlugin.debug("info error: " + resp.error);
      }
      if (done) {
        done(cachedInfo);
      }
    });
  }

  function openKeyboard(field, title, secret) {
    var cfg = settings.getAll();
    var value = "";
    switch (field) {
      case "tmdbKey":
        value = cfg.tmdbKey;
        break;
      case "tmdbApi":
        value = cfg.tmdbApi;
        break;
      case "tmdbImg":
        value = cfg.tmdbImg;
        break;
      case "tsUrl":
        value = cfg.tsUrl;
        break;
      case "jackettUrl":
        value = cfg.jackettUrl;
        break;
      case "jackettKey":
        value = cfg.jackettKey;
        break;
      default:
        warn("Неизвестное поле: " + field);
        return;
    }
    kbd.begin({
      field: field,
      title: title,
      value: value,
      secret: !!secret,
      layout: field.indexOf("Url") >= 0 || field.indexOf("Api") >= 0 || field.indexOf("Img") >= 0 ? "num" : "en"
    });
    showContent(kbd.buildContent());
  }

  function finishKeyboard(action) {
    var st = kbd.getState();
    var saved;
    var cfg;
    var previousKey;
    if (action === "cancel") {
      TVXInteractionPlugin.executeAction("content:request:interaction:" + editReturn);
      return;
    }
    if (action === "ok") {
      if (st.field === "tmdbKey") {
        previousKey = settings.getAll().tmdbKey;
        if (!st.value) {
          settings.setField("tmdbKey", "");
          notify("Ключ очищен");
          TVXInteractionPlugin.executeAction("content:request:interaction:" + editReturn);
          return;
        }
        /* Temporarily set so validate URL uses the new key. */
        settings.setField("tmdbKey", st.value);
        cfg = settings.getAll();
        notify("Проверяю ключ TMDB…");
        net.get(tmdb.buildValidateUrl(cfg), function (raw) {
          var data;
          try {
            data = tmdb.parseJson(typeof raw === "string" ? raw : net.asText(raw));
          } catch (e1) {
            data = null;
          }
          if (data && (data.status_code === 7 || data.status_code === 401)) {
            settings.setField("tmdbKey", previousKey || "");
            warn("Неверный ключ TMDB");
            showContent(kbd.buildContent());
            return;
          }
          notify("Ключ TMDB сохранён");
          TVXInteractionPlugin.executeAction("menu:request:interaction:init");
        }, function (hint, raw) {
          if (raw && String(raw).indexOf("401") >= 0) {
            settings.setField("tmdbKey", previousKey || "");
            warn("Неверный ключ TMDB");
            showContent(kbd.buildContent());
            return;
          }
          /* Network/timeout: keep the newly entered key; never wipe on unverifiable check. */
          warn("не удалось проверить — ключ сохранён без проверки (сеть/таймаут, не 401)");
          TVXInteractionPlugin.executeAction("content:request:interaction:" + editReturn);
        }, 10000);
        return;
      }
      saved = settings.setField(st.field, st.value);
      if (!saved || !saved.ok) {
        warn((saved && saved.error) || "Некорректное значение");
        showContent(kbd.buildContent());
        return;
      }
      notify("Сохранено");
      TVXInteractionPlugin.executeAction("content:request:interaction:" + editReturn);
      return;
    }
    /* layout / edit — refresh keyboard but keep focus on the pressed key */
    showContent(kbd.buildContent());
  }

  function handleSettingsAction(action) {
    var field;
    var titles;
    if (action.indexOf("edit:") === 0) {
      field = action.substring(5);
      titles = {
        tmdbKey: "Ключ TMDB (v3)",
        tmdbApi: "TMDB API base URL",
        tmdbImg: "TMDB image base URL",
        tsUrl: "Адрес TorrServer",
        jackettUrl: "Адрес Jackett",
        jackettKey: "Ключ API Jackett"
      };
      editReturn = "settings";
      openKeyboard(field, titles[field] || field, field.indexOf("Key") >= 0 || field.indexOf("key") >= 0);
      return;
    }
    if (action.indexOf("lang:") === 0) {
      settings.setField("tmdbLang", action.substring(5));
      notify("Язык TMDB: " + action.substring(5));
      TVXInteractionPlugin.executeAction("reload:content");
      return;
    }
    if (action === "reset") {
      settings.clearAll();
      notify("Настройки сброшены");
      TVXInteractionPlugin.executeAction("menu:request:interaction:init");
    }
  }

  function isDemoMovieId(id) {
    return String(id).indexOf("demo-") === 0;
  }

  function pluginBaseUrl() {
    var href = "";
    try {
      href = window.location.href || "";
    } catch (e) {
      href = "";
    }
    return href.replace(/[^\/]*$/, "");
  }

  function absAsset(path) {
    if (!path) {
      return "";
    }
    if (/^https?:\/\//i.test(path)) {
      return path;
    }
    return pluginBaseUrl() + path.replace(/^\//, "");
  }

  function loadDemoCatalog(callback) {
    var items = [];
    var list = MSXApp.DEMO_MOVIES || [];
    var i;
    var m;
    for (i = 0; i < list.length; i++) {
      m = list[i];
      items.push({
        title: u.truncate(m.title, 40),
        titleFooter: (m.year ? m.year + " · " : "") + m.rating,
        image: absAsset(m.poster),
        imageFiller: "height-center",
        action: "content:request:interaction:movie:" + m.id
      });
    }
    callback({
      cache: false,
      reuse: false,
      type: "list",
      important: true,
      headline: "Демо-каталог",
      extension: "без ключа TMDB",
      template: {
        type: "separate",
        layout: "0,0,2,4",
        color: "msx-glass",
        imageFiller: "height-center"
      },
      items: items
    });
  }

  function loadDemoMovie(id, callback) {
    var i;
    var raw = null;
    var list = MSXApp.DEMO_MOVIES || [];
    for (i = 0; i < list.length; i++) {
      if (String(list[i].id) === String(id)) {
        raw = list[i];
        break;
      }
    }
    if (!raw) {
      callback(ui.errorContent("Демо", "Фильм не найден в демо-наборе"));
      return;
    }
    callback(ui.movieDetail({
      id: raw.id,
      title: raw.title,
      originalTitle: raw.original_title,
      year: raw.year,
      rating: raw.rating,
      votes: 0,
      overview: raw.overview,
      genres: raw.genres,
      runtime: raw.runtime,
      poster: absAsset(raw.poster),
      backdrop: absAsset(raw.backdrop) || undefined,
      imdb: raw.imdb
    }));
  }

  function loadCatalog(kind, page, callback) {
    var cfg = settings.getAll();
    if (kind === "demo") {
      loadDemoCatalog(callback);
      return;
    }
    if (!cfg.tmdbKey) {
      callback(ui.welcomeContent());
      return;
    }
    var url = tmdb.buildListUrl(cfg, kind, page);
    net.get(url, function (raw) {
      try {
        var data = tmdb.parseJson(typeof raw === "string" ? raw : net.asText(raw));
        if (data.status_code === 7 || data.status_code === 401 ||
            (data.status_message && String(data.status_message).toLowerCase().indexOf("invalid api key") >= 0)) {
          callback(ui.errorContent("TMDB", "Неверный ключ TMDB"));
          return;
        }
        if (data.status_code || data.success === false) {
          callback(ui.errorContent("TMDB", data.status_message || "Ошибка API TMDB"));
          return;
        }
        callback(ui.catalogContent(kind, page, data, cfg));
      } catch (e) {
        callback(ui.errorContent("TMDB", "Не удалось разобрать ответ: " + u.str(e && e.message)));
      }
    }, function (hint, raw) {
      var msg = hint;
      if (raw && String(raw).indexOf("401") >= 0) {
        msg = "Неверный ключ TMDB";
      }
      callback(ui.errorContent("TMDB недоступен", msg +
        " Если API заблокирован, укажите прокси в Настройках (TMDB API base)."));
    }, 12000);
  }

  function loadMovie(id, callback) {
    var cfg = settings.getAll();
    if (!cfg.tmdbKey) {
      callback(ui.welcomeContent());
      return;
    }
    net.get(tmdb.buildDetailUrl(cfg, id), function (raw) {
      try {
        var data = tmdb.parseJson(typeof raw === "string" ? raw : net.asText(raw));
        if (data.status_code === 7 || data.status_code === 401) {
          callback(ui.errorContent("Фильм", "Неверный ключ TMDB"));
          return;
        }
        if (data.status_code || data.success === false) {
          callback(ui.errorContent("Фильм", data.status_message || "Ошибка TMDB"));
          return;
        }
        callback(ui.movieDetail(tmdb.mapDetail(cfg, data)));
      } catch (e) {
        callback(ui.errorContent("Фильм", u.str(e && e.message)));
      }
    }, function (hint, raw) {
      callback(ui.errorContent("Фильм",
        (raw && String(raw).indexOf("401") >= 0) ? "Неверный ключ TMDB" : hint));
    }, 12000);
  }

  function serviceChecklist(kind) {
    if (kind === "ts") {
      return [
        "1. TorrServer запущен на ПК?",
        "2. IP верный, порт 8090?",
        "3. MSX открыт по http:// (не https)?",
        "4. Брандмауэр Windows разрешил доступ в частной сети?"
      ];
    }
    return [
      "1. Jackett запущен (:9117)?",
      "2. Включён Allow CORS?",
      "3. API key верный?",
      "4. Jackett не шлёт Private-Network заголовок — браузер может блокировать."
    ];
  }

  function runSettingsCheck(callback) {
    var cfg = settings.getAll();
    var lines = ["Проверка настроек (таймаут ~9 с на сервис)", ""];
    var pending = 0;
    var done = function () {
      pending -= 1;
      if (pending <= 0) {
        callback(ui.diagResult("Проверка настроек", lines, [{
          label: "Настройки",
          icon: "settings",
          action: "content:request:interaction:settings"
        }]));
      }
    };

    pending = 3;

    if (!cfg.tmdbKey) {
      lines.push("TMDB: ключ не задан");
      done();
    } else {
      net.get(tmdb.buildValidateUrl(cfg), function () {
        lines.push("TMDB: OK");
        done();
      }, function (hint, raw) {
        lines.push("TMDB: " + u.truncate(
          (raw && String(raw).indexOf("401") >= 0) ? "Неверный ключ TMDB" : hint, 120));
        done();
      }, 9000);
    }

    ts.checkEcho(cfg.tsUrl, function (ver) {
      lines.push("TorrServer: " + ver);
      done();
    }, function (hint) {
      lines.push("TorrServer: " + u.truncate(hint, 120));
      done();
    });

    jackett.checkCaps(cfg.jackettUrl, cfg.jackettKey, function (msg) {
      lines.push("Jackett: " + msg);
      done();
    }, function (hint) {
      lines.push("Jackett: " + u.truncate(hint, 120));
      done();
    });
  }

  function diagTs(callback) {
    var cfg = settings.getAll();
    var lines = [
      "Проверка TorrServer",
      "URL: " + cfg.tsUrl,
      "Secure context: " + (net.isSecure() ? "да" : "нет"),
      "Таймаут: ~9 с",
      ""
    ];
    ts.checkEcho(cfg.tsUrl, function (ver) {
      lines.push("УСПЕХ");
      lines.push("Версия: " + ver);
      lines.push("CORS у TorrServer включён по умолчанию.");
      callback(ui.diagResult("TorrServer", lines, [{
        label: "Sintel через TS",
        icon: "cloud-download",
        action: "content:request:interaction:diag:sintel"
      }]));
    }, function (hint) {
      lines.push("ОШИБКА");
      lines.push(hint);
      lines.push("");
      lines = lines.concat(serviceChecklist("ts"));
      callback(ui.diagResult("TorrServer", lines));
    });
  }

  function diagJackett(callback) {
    var cfg = settings.getAll();
    var lines = [
      "Проверка Jackett",
      "URL: " + cfg.jackettUrl,
      "Ключ: " + u.maskSecret(cfg.jackettKey),
      "Secure context: " + (net.isSecure() ? "да" : "нет"),
      "Таймаут: ~9 с",
      ""
    ];
    jackett.checkCaps(cfg.jackettUrl, cfg.jackettKey, function (msg) {
      lines.push("УСПЕХ");
      lines.push(msg);
      lines.push("Поиск раздач — веха M2.");
      callback(ui.diagResult("Jackett", lines));
    }, function (hint) {
      lines.push("ОШИБКА");
      lines.push(hint);
      lines.push("");
      lines = lines.concat(serviceChecklist("jackett"));
      callback(ui.diagResult("Jackett", lines));
    });
  }

  function diagSintel(callback) {
    var cfg = settings.getAll();
    var lines = [
      "Sintel через TorrServer",
      "Добавляем магнет свободного фильма Blender…",
      "Общий лимит ~30 с.",
      ""
    ];
    var started = new Date().getTime();
    var finished = false;
    var overallTimer;
    var failAll = function (hint) {
      if (finished) {
        return;
      }
      finished = true;
      clearTimeout(overallTimer);
      showContent(ui.diagResult("Sintel", [
        "ОШИБКА",
        hint,
        "",
        "Сначала проверьте TorrServer кнопкой в диагностике."
      ].concat(serviceChecklist("ts"))));
    };

    callback(ui.diagResult("Sintel", [
      "Подготовка…",
      "Запрос к TorrServer, лимит ~30 с."
    ]));

    overallTimer = setTimeout(function () {
      failAll("Таймаут 30 с: TorrServer недоступен или не отдал файлы торрента.");
    }, 30000);

    ts.addMagnet(cfg.tsUrl, MSXApp.SINTEL_MAGNET, MSXApp.SINTEL_TITLE, "", false, function (st) {
      var hash = st && st.hash;
      var remain;
      if (finished) {
        return;
      }
      if (!hash) {
        failAll("Нет hash в ответе add: " + u.truncate(JSON.stringify(st), 160));
        return;
      }
      lines.push("hash: " + hash);
      remain = Math.max(3000, 30000 - (new Date().getTime() - started));
      ts.waitFiles(cfg.tsUrl, hash, remain, function (ready) {
        var play;
        if (finished) {
          return;
        }
        finished = true;
        clearTimeout(overallTimer);
        play = ts.buildSintelPlay(cfg.tsUrl, ready);
        if (!play) {
          showContent(ui.diagResult("Sintel", lines.concat(["В раздаче нет видеофайла"])));
          return;
        }
        lines.push("Файлы получены");
        lines.push("Файл: " + u.truncate(play.file.path || "", 80));
        lines.push("Размер: " + u.formatBytes(play.file.length));
        lines.push("Нажмите «Смотреть» — встроенный плеер MSX.");
        showContent(ui.diagResult("Sintel", lines, [{
          label: "Смотреть",
          icon: "play-arrow",
          action: "video:" + play.url
        }]));
      }, function (hint) {
        failAll(hint);
      });
    }, function (hint) {
      failAll("Не удалось добавить магнет: " + hint);
    }, 9000);
  }

  function loadCodecs(callback) {
    var samples = MSXApp.TEST_VIDEOS || [];
    var probeMap = {};
    var pending = samples.length;
    var i;

    callback(ui.codecList(probeMap));

    if (!pending) {
      return;
    }

    function maybeRefresh() {
      pending -= 1;
      if (pending <= 0) {
        showContent(ui.codecList(probeMap));
      }
    }

    for (i = 0; i < samples.length; i++) {
      (function (sample) {
        net.probeUrl(sample.url, 10000, function (result) {
          probeMap[sample.id] = result;
          maybeRefresh();
        });
      })(samples[i]);
    }
  }

  function buildDiag(callback) {
    var cfg = settings.getAll();
    var secure = net.isSecure();
    if (cachedInfo) {
      callback(ui.diagHome(cachedInfo, cfg, secure));
      return;
    }
    fetchInfo(function (info) {
      callback(ui.diagHome(info, cfg, secure));
    });
  }

  function findSample(id) {
    var list = MSXApp.TEST_VIDEOS || [];
    var i;
    for (i = 0; i < list.length; i++) {
      if (list[i].id === id) {
        return list[i];
      }
    }
    return null;
  }

  function canPlaySample(sample) {
    var video;
    var types;
    var i;
    var res;
    if (typeof document === "undefined" || !document.createElement) {
      return { ok: true, reason: "" };
    }
    try {
      video = document.createElement("video");
    } catch (e0) {
      return { ok: true, reason: "" };
    }
    if (sample.id === "bbb-h265" || /h265|hevc/i.test(sample.url + sample.label)) {
      types = [
        "video/mp4; codecs=\"hvc1.1.6.L93.B0\"",
        "video/mp4; codecs=\"hev1.1.6.L93.B0\""
      ];
    } else if (/\.webm(\?|$)/i.test(sample.url)) {
      types = ["video/webm; codecs=\"vp9\"", "video/webm; codecs=\"vp8\"", "video/webm"];
    } else if (/\.mkv(\?|$)/i.test(sample.url)) {
      types = ["video/x-matroska", "video/mp4"];
    } else {
      types = ["video/mp4; codecs=\"avc1.42E01E, mp4a.40.2\"", "video/mp4"];
    }
    for (i = 0; i < types.length; i++) {
      res = video.canPlayType(types[i]);
      if (res === "probably" || res === "maybe") {
        return { ok: true, reason: res };
      }
    }
    return { ok: false, reason: "canPlayType-empty" };
  }

  function playCodecSample(id) {
    var sample = findSample(id);
    if (!sample) {
      warn("Тестовый ролик не найден");
      return;
    }
    notify("Проверяю доступность файла…");
    /*
     * Chrome often reports MEDIA_ERR_SRC_NOT_SUPPORTED (4) for 404/network
     * failures too. Reachability first; only then blame the codec.
     */
    net.probeUrl(sample.url, 8000, function (probe) {
      var support = canPlaySample(sample);
      var reachable = !!(probe && probe.ok && probe.error !== "cors-unknown");
      var corsBlocked = !!(probe && probe.error === "cors-unknown");
      var unreachable = !!(probe && !probe.ok);

      if (unreachable) {
        warn("Файл недоступен / сетевая ошибка (" +
          (probe.error || probe.status || "?") +
          "). Сообщение о кодеке сейчас ненадёжно — сначала проверьте URL.");
        return;
      }

      if (!support.ok) {
        if (reachable) {
          warn("Кодек/контейнер не поддерживается (canPlayType пустой). " +
            "Источник отвечает (" + (probe.status || "OK") + "). " +
            sample.title + " · " + sample.label);
        } else if (corsBlocked) {
          warn("canPlayType пустой — вероятно, кодек не поддерживается. " +
            "Доступность файла не проверена (CORS). Нельзя уверенно сказать, что это не сеть.");
        } else {
          warn("canPlayType пустой. Доступность источника неясна — возможны и кодек, и сеть.");
        }
        return;
      }

      if (typeof document === "undefined" || !document.createElement) {
        TVXInteractionPlugin.executeAction("video:" + sample.url);
        return;
      }

      (function () {
        var video;
        var finished = false;
        var timer;
        try {
          video = document.createElement("video");
          video.preload = "metadata";
          video.muted = true;
          timer = setTimeout(function () {
            if (finished) {
              return;
            }
            finished = true;
            warn("Таймаут загрузки метаданных. Файл недоступен / сетевая ошибка (или медленный ответ).");
          }, 8000);
          video.onloadedmetadata = function () {
            if (finished) {
              return;
            }
            finished = true;
            clearTimeout(timer);
            TVXInteractionPlugin.executeAction("video:" + sample.url);
          };
          video.onerror = function () {
            var code;
            if (finished) {
              return;
            }
            finished = true;
            clearTimeout(timer);
            code = video.error ? video.error.code : 0;
            /* MEDIA_ERR_SRC_NOT_SUPPORTED = 4, MEDIA_ERR_NETWORK = 2 */
            if (code === 2) {
              warn("Файл недоступен / сетевая ошибка (MEDIA_ERR_NETWORK).");
              return;
            }
            if (code === 4) {
              if (reachable) {
                warn("Декодирование не удалось при доступном источнике " +
                  "(MEDIA_ERR_SRC_NOT_SUPPORTED, canPlayType=" + (support.reason || "?") +
                  "). Вероятно, кодек/контейнер. " + sample.label);
              } else if (corsBlocked) {
                warn("MEDIA_ERR_SRC_NOT_SUPPORTED: браузер отклонил источник. " +
                  "Доступность не проверена (CORS) — возможны и сеть/404, и кодек. " +
                  "Не утверждаем, что «это не сеть».");
              } else {
                warn("MEDIA_ERR_SRC_NOT_SUPPORTED при неясной доступности. " +
                  "Проверьте сеть/URL; если файл открывается — тогда кодек.");
              }
              return;
            }
            warn("Не удалось открыть ролик (код " + code + "). Возможны сеть или кодек.");
          };
          video.src = sample.url;
        } catch (e1) {
          TVXInteractionPlugin.executeAction("video:" + sample.url);
        }
      })();
    });
  }

  function MoviesHandler() {
    this.init = function () {
      TVXInteractionPlugin.debug("MSX Movies init " + MSXApp.VERSION);
    };

    this.ready = function () {
      fetchInfo(null);
      if (net.isSecure()) {
        warn("MSX по HTTPS: TorrServer/Jackett в LAN могут быть недоступны. Откройте http://msx.benzac.de");
      }
    };

    this.handleEvent = function (data) {
      /* optional */
    };

    this.handleData = function (data) {
      if (!data || !data.data || !u.isFullStr(data.data.action)) {
        return;
      }
      var action = data.data.action;
      var key;
      var result;
      if (action.indexOf("kbd:key:") === 0) {
        key = action.substring(8);
        result = kbd.applyKey(key);
        if (result === "ok" || result === "cancel") {
          finishKeyboard(result);
        } else {
          finishKeyboard("edit");
        }
        return;
      }
      if (action.indexOf("diag:play:") === 0) {
        playCodecSample(action.substring(10));
        return;
      }
      if (action.indexOf("settings:") === 0) {
        handleSettingsAction(action.substring(9));
      }
    };

    this.handleRequest = function (dataId, data, callback) {
      var parsed = u.parseDataId(dataId);
      var name = parsed.name;
      var parts = parsed.parts;

      if (name === "init" || name === "menu") {
        if (!settings.hasTmdbKey()) {
          /* Keep the left menu visible; execute welcome item on start. */
          var menu = ui.mainMenu(net.isSecure());
          menu.menu.unshift({
            id: "home",
            icon: "home",
            label: "Начало",
            focus: true,
            execute: true,
            data: "request:interaction:welcome"
          });
          callback(menu);
          return;
        }
        callback(ui.mainMenu(net.isSecure()));
        return;
      }

      if (name === "welcome") {
        callback(ui.welcomeContent());
        return;
      }

      if (name === "catalog") {
        loadCatalog(parts[1] || "popular", parseInt(parts[2], 10) || 1, callback);
        return;
      }

      if (name === "movie") {
        if (parts[1] && isDemoMovieId(parts[1])) {
          loadDemoMovie(parts[1], callback);
          return;
        }
        loadMovie(parts[1], callback);
        return;
      }

      if (name === "settings") {
        if (parts[1] === "check") {
          runSettingsCheck(callback);
          return;
        }
        callback(ui.settingsContent(settings.getAll()));
        return;
      }

      if (name === "kbd") {
        callback(kbd.buildContent());
        return;
      }

      if (name === "diag") {
        if (parts[1] === "ts") {
          diagTs(callback);
          return;
        }
        if (parts[1] === "jackett") {
          diagJackett(callback);
          return;
        }
        if (parts[1] === "codecs") {
          if (parts[2] === "summary") {
            callback(ui.codecSummary());
          } else {
            loadCodecs(callback);
          }
          return;
        }
        if (parts[1] === "sintel") {
          diagSintel(callback);
          return;
        }
        buildDiag(callback);
        return;
      }

      warn("Неизвестный запрос: " + dataId);
      callback(ui.errorContent("Запрос", "Неизвестный dataId: " + dataId));
    };
  }

  TVXPluginTools.onReady(function () {
    TVXInteractionPlugin.setupHandler(new MoviesHandler());
    TVXInteractionPlugin.init();
  });
})();
