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
    if (action === "cancel") {
      TVXInteractionPlugin.executeAction("content:request:interaction:" + editReturn);
      return;
    }
    if (action === "ok") {
      settings.setField(st.field, st.value);
      notify("Сохранено");
      if (st.field === "tmdbKey" && st.value) {
        /* After first-run key entry, go to menu. */
        TVXInteractionPlugin.executeAction("menu:request:interaction:init");
        return;
      }
      TVXInteractionPlugin.executeAction("content:request:interaction:" + editReturn);
      return;
    }
    /* layout / edit — refresh keyboard screen */
    showContent(kbd.buildContent());
  }

  function handleSettingsAction(action) {
    if (action.indexOf("edit:") === 0) {
      var field = action.substring(5);
      var titles = {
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
        if (data.status_code || data.success === false) {
          callback(ui.errorContent("TMDB", data.status_message || "Ошибка API TMDB"));
          return;
        }
        callback(ui.catalogContent(kind, page, data, cfg));
      } catch (e) {
        callback(ui.errorContent("TMDB", "Не удалось разобрать ответ: " + u.str(e && e.message)));
      }
    }, function (hint) {
      callback(ui.errorContent("TMDB недоступен", hint +
        " Если API заблокирован, укажите прокси в Настройках (TMDB API base)."));
    });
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
        if (data.status_code || data.success === false) {
          callback(ui.errorContent("Фильм", data.status_message || "Ошибка TMDB"));
          return;
        }
        callback(ui.movieDetail(tmdb.mapDetail(cfg, data)));
      } catch (e) {
        callback(ui.errorContent("Фильм", u.str(e && e.message)));
      }
    }, function (hint) {
      callback(ui.errorContent("Фильм", hint));
    });
  }

  function runSettingsCheck(callback) {
    var cfg = settings.getAll();
    var lines = ["{txt:msx-white:Проверка настроек}", ""];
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
      lines.push("{txt:msx-red:TMDB:} ключ не задан");
      done();
    } else {
      net.get(tmdb.buildValidateUrl(cfg), function () {
        lines.push("{txt:msx-green:TMDB:} OK");
        done();
      }, function (hint) {
        lines.push("{txt:msx-red:TMDB:} " + u.truncate(hint, 120));
        done();
      });
    }

    ts.checkEcho(cfg.tsUrl, function (ver) {
      lines.push("{txt:msx-green:TorrServer:} " + ver);
      done();
    }, function (hint) {
      lines.push("{txt:msx-red:TorrServer:} " + u.truncate(hint, 120));
      done();
    });

    jackett.checkCaps(cfg.jackettUrl, cfg.jackettKey, function (msg) {
      lines.push("{txt:msx-green:Jackett:} " + msg);
      done();
    }, function (hint) {
      lines.push("{txt:msx-red:Jackett:} " + u.truncate(hint, 120));
      done();
    });
  }

  function diagTs(callback) {
    var cfg = settings.getAll();
    var lines = [
      "{txt:msx-white:Проверка TorrServer}",
      "{txt:msx-white-soft:URL:} " + cfg.tsUrl,
      "{txt:msx-white-soft:Secure context:} " + (net.isSecure() ? "да" : "нет"),
      ""
    ];
    ts.checkEcho(cfg.tsUrl, function (ver) {
      lines.push("{txt:msx-green:УСПЕХ}");
      lines.push("{txt:msx-white:Версия:} " + ver);
      lines.push("{txt:msx-white-soft:CORS у TorrServer включён по умолчанию.}");
      callback(ui.diagResult("TorrServer", lines, [{
        label: "Sintel через TS",
        icon: "cloud-download",
        action: "content:request:interaction:diag:sintel"
      }]));
    }, function (hint) {
      lines.push("{txt:msx-red:ОШИБКА}");
      lines.push("{txt:msx-white:" + hint + "}");
      lines.push("");
      lines.push("{txt:msx-white-soft:1. TorrServer запущен на ПК?}");
      lines.push("{txt:msx-white-soft:2. IP верный, порт 8090?}");
      lines.push("{txt:msx-white-soft:3. MSX по http:// (не https)?}");
      lines.push("{txt:msx-white-soft:4. Брандмауэр Windows разрешил доступ?}");
      callback(ui.diagResult("TorrServer", lines));
    });
  }

  function diagJackett(callback) {
    var cfg = settings.getAll();
    var lines = [
      "{txt:msx-white:Проверка Jackett}",
      "{txt:msx-white-soft:URL:} " + cfg.jackettUrl,
      "{txt:msx-white-soft:Ключ:} " + u.maskSecret(cfg.jackettKey),
      "{txt:msx-white-soft:Secure context:} " + (net.isSecure() ? "да" : "нет"),
      ""
    ];
    jackett.checkCaps(cfg.jackettUrl, cfg.jackettKey, function (msg) {
      lines.push("{txt:msx-green:УСПЕХ}");
      lines.push("{txt:msx-white:" + msg + "}");
      lines.push("{txt:msx-white-soft:Поиск раздач — веха M2.}");
      callback(ui.diagResult("Jackett", lines));
    }, function (hint) {
      lines.push("{txt:msx-red:ОШИБКА}");
      lines.push("{txt:msx-white:" + hint + "}");
      lines.push("");
      lines.push("{txt:msx-white-soft:1. Jackett запущен (:9117)?}");
      lines.push("{txt:msx-white-soft:2. Включён Allow CORS?}");
      lines.push("{txt:msx-white-soft:3. API key верный?}");
      lines.push("{txt:msx-white-soft:4. Jackett не шлёт Private-Network заголовок — браузер может блокировать.}");
      callback(ui.diagResult("Jackett", lines));
    });
  }

  function diagSintel(callback) {
    var cfg = settings.getAll();
    var lines = [
      "{txt:msx-white:Sintel через TorrServer}",
      "{txt:msx-white-soft:Добавляем магнет свободного фильма Blender…}",
      ""
    ];
    callback(ui.diagResult("Sintel", [
      "{txt:msx-white:Подготовка…}",
      "{txt:msx-white-soft:Запрос к TorrServer, ждите до ~30 с.}"
    ]));

    ts.addMagnet(cfg.tsUrl, MSXApp.SINTEL_MAGNET, MSXApp.SINTEL_TITLE, "", false, function (st) {
      var hash = st && st.hash;
      if (!hash) {
        showContent(ui.diagResult("Sintel", [
          "{txt:msx-red:Нет hash в ответе add}",
          "{txt:msx-white-soft:" + u.truncate(JSON.stringify(st), 200) + "}"
        ]));
        return;
      }
      lines.push("{txt:msx-white:hash:} " + hash);
      ts.waitFiles(cfg.tsUrl, hash, 18, 1500, function (ready) {
        var play = ts.buildSintelPlay(cfg.tsUrl, ready);
        if (!play) {
          showContent(ui.diagResult("Sintel", lines.concat([
            "{txt:msx-red:В раздаче нет видеофайла}"
          ])));
          return;
        }
        lines.push("{txt:msx-green:Файлы получены}");
        lines.push("{txt:msx-white:Файл:} " + u.truncate(play.file.path || "", 80));
        lines.push("{txt:msx-white:Размер:} " + u.formatBytes(play.file.length));
        lines.push("{txt:msx-white-soft:Нажмите «Смотреть» — встроенный плеер MSX.}");
        showContent(ui.diagResult("Sintel", lines, [{
          label: "Смотреть",
          icon: "play-arrow",
          action: "video:" + play.url
        }]));
      }, function (hint) {
        showContent(ui.diagResult("Sintel", lines.concat([
          "{txt:msx-red:ОШИБКА}",
          "{txt:msx-white:" + hint + "}"
        ])));
      });
    }, function (hint) {
      showContent(ui.diagResult("Sintel", [
        "{txt:msx-red:Не удалось добавить магнет}",
        "{txt:msx-white:" + hint + "}",
        "{txt:msx-white-soft:Сначала проверьте TorrServer кнопкой в диагностике.}"
      ]));
    });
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
      if (action.indexOf("kbd:key:") === 0) {
        var key = action.substring(8);
        var result = kbd.applyKey(key);
        if (result === "ok" || result === "cancel") {
          finishKeyboard(result);
        } else {
          finishKeyboard("edit");
        }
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
            callback(ui.codecList());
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
