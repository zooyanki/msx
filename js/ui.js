/******************************************************************************/
/* MSX Movies — content/menu JSON builders (ES5)                            */
/******************************************************************************/
var MSXApp = MSXApp || {};

MSXApp.ui = (function () {
  "use strict";

  var u = MSXApp.util;

  function errorContent(headline, message) {
    return {
      cache: false,
      reuse: false,
      important: true,
      type: "pages",
      headline: headline || "Ошибка",
      pages: [{
        items: [{
          type: "default",
          layout: "0,0,12,6",
          color: "msx-glass",
          headline: headline || "Ошибка",
          text: u.truncate(u.str(message), 400) + "{br}{br}Назад — кнопка Back на пульте",
          action: "back"
        }]
      }]
    };
  }

  function messageContent(headline, lines) {
    var text = [];
    var i;
    for (i = 0; i < lines.length; i++) {
      text.push(u.str(lines[i]));
    }
    return {
      cache: false,
      reuse: false,
      important: true,
      type: "pages",
      headline: headline,
      pages: [{
        items: [{
          type: "default",
          layout: "0,0,12,6",
          color: "msx-glass",
          headline: headline,
          text: text.join("{br}"),
          action: "back"
        }]
      }]
    };
  }

  function welcomeContent() {
    return {
      cache: false,
      reuse: false,
      important: true,
      type: "pages",
      headline: "Добро пожаловать",
      pages: [{
        items: [{
          type: "default",
          layout: "0,0,8,3",
          color: "msx-glass",
          headline: "Нужен ключ TMDB",
          text: [
            "Для каталога фильмов введите API Key (v3) с themoviedb.org.",
            "Ключ хранится только на этом устройстве.",
            "Базовый URL API можно сменить в настройках (прокси)."
          ].join("{br}")
        }, {
          type: "button",
          layout: "0,3,4,1",
          label: "{ico:vpn-key} Ввести ключ TMDB",
          focus: true,
          action: "interaction:commit",
          data: { action: "settings:edit:tmdbKey" }
        }, {
          type: "button",
          layout: "4,3,4,1",
          label: "{ico:apps} Демо-каталог",
          action: "content:request:interaction:catalog:demo:1"
        }, {
          type: "button",
          layout: "0,4,4,1",
          label: "{ico:settings} Настройки",
          action: "content:request:interaction:settings"
        }, {
          type: "button",
          layout: "4,4,4,1",
          label: "{ico:healing} Диагностика",
          action: "content:request:interaction:diag"
        }]
      }]
    };
  }

  function mainMenu(secure) {
    var ext = secure ? "{txt:msx-red:HTTPS!}" : "v" + MSXApp.VERSION;
    return {
      cache: false,
      reuse: false,
      headline: MSXApp.NAME,
      extension: ext,
      menu: [
        {
          id: "popular",
          icon: "local-movies",
          label: "Популярные",
          data: "request:interaction:catalog:popular:1"
        },
        {
          id: "now_playing",
          icon: "theaters",
          label: "Сейчас в кино",
          data: "request:interaction:catalog:now_playing:1"
        },
        {
          id: "top_rated",
          icon: "star",
          label: "Топ рейтинга",
          data: "request:interaction:catalog:top_rated:1"
        },
        {
          type: "separator",
          label: "Сервис"
        },
        {
          id: "settings",
          icon: "settings",
          label: "Настройки",
          data: "request:interaction:settings"
        },
        {
          id: "diag",
          icon: "healing",
          label: "Диагностика",
          data: "request:interaction:diag"
        }
      ]
    };
  }

  function catalogContent(kind, page, payload, cfg) {
    var meta = MSXApp.tmdb.listMeta(kind);
    var items = [];
    var i;
    var m;
    var movies = (payload && payload.results) || [];
    var totalPages = (payload && payload.total_pages) || 1;

    for (i = 0; i < movies.length; i++) {
      m = MSXApp.tmdb.mapListItem(cfg, movies[i]);
      items.push({
        title: u.truncate(m.title, 40),
        titleFooter: (m.year ? m.year + " · " : "") + m.rating,
        image: m.poster,
        imageFiller: "height-center",
        imageLabel: m.poster ? null : "{ico:msx-white:local-movies}",
        action: "content:request:interaction:movie:" + m.id
      });
    }

    if (!items.length) {
      return errorContent(meta.title, "Пустой список. Проверьте ключ TMDB и доступ к API.");
    }

    if (page < totalPages) {
      items.push({
        title: "Дальше",
        titleFooter: "стр. " + (page + 1),
        icon: "arrow-forward",
        action: "content:request:interaction:catalog:" + kind + ":" + (page + 1)
      });
    }
    if (page > 1) {
      items.push({
        title: "Назад",
        titleFooter: "стр. " + (page - 1),
        icon: "arrow-back",
        action: "content:request:interaction:catalog:" + kind + ":" + (page - 1)
      });
    }

    return {
      cache: false,
      reuse: false,
      type: "list",
      important: true,
      headline: meta.title,
      extension: "стр. " + page + "/" + totalPages,
      template: {
        type: "separate",
        layout: "0,0,2,4",
        color: "msx-glass",
        imageFiller: "height-center"
      },
      items: items
    };
  }

  function movieDetail(detail) {
    var meta = [];
    if (detail.year) {
      meta.push(detail.year);
    }
    meta.push("★ " + detail.rating);
    if (detail.runtime) {
      meta.push(detail.runtime + " мин.");
    }
    if (detail.imdb) {
      meta.push("IMDb " + detail.imdb);
    }
    var text = meta.join("  ·  ");
    if (detail.genres) {
      text += "{br}{br}" + detail.genres;
    }
    text += "{br}{br}" + u.truncate(detail.overview, 520);

    return {
      cache: false,
      reuse: false,
      important: true,
      type: "pages",
      headline: detail.title,
      background: detail.backdrop || undefined,
      pages: [{
        items: [{
          type: "default",
          layout: "0,0,8,5",
          color: "msx-glass",
          headline: detail.title,
          text: text,
          image: detail.poster,
          imageFiller: "height-center",
          imageWidth: 3,
          action: "back"
        }, {
          type: "button",
          layout: "8,0,4,1",
          label: "{ico:search} Раздачи (M2)",
          enable: false,
          action: "info:Поиск раздач появится в M2 (Jackett)."
        }, {
          type: "button",
          layout: "8,1,4,1",
          label: "{ico:arrow-back} Назад",
          action: "back"
        }]
      }]
    };
  }

  function langLabel(code) {
    var map = {
      "ru-RU": "ru-RU · русский",
      "en-US": "en-US · English",
      "uk-UA": "uk-UA · українська",
      "de-DE": "de-DE · Deutsch"
    };
    return map[code] || code;
  }

  function languagePanel(current) {
    var langs = ["ru-RU", "en-US", "uk-UA", "de-DE"];
    var items = [];
    var i;
    for (i = 0; i < langs.length; i++) {
      items.push({
        label: langLabel(langs[i]),
        extensionIcon: langs[i] === current ? "check" : "blank",
        focus: langs[i] === current,
        action: "[back|interaction:commit]",
        data: { action: "settings:lang:" + langs[i] }
      });
    }
    return {
      headline: "Язык TMDB",
      template: {
        type: "control",
        layout: "0,0,8,1",
        enumerate: false
      },
      items: items
    };
  }

  function settingsContent(cfg) {
    function row(y, icon, label, value, editAction) {
      return {
        type: "control",
        layout: "0," + y + ",8,1",
        icon: icon,
        label: label,
        extensionLabel: u.truncate(value, 36),
        action: "interaction:commit",
        data: { action: editAction }
      };
    }

    return {
      cache: false,
      reuse: false,
      important: true,
      type: "pages",
      headline: "Настройки",
      pages: [{
        items: [
          row(0, "vpn-key", "Ключ TMDB (v3)", u.maskSecret(cfg.tmdbKey), "settings:edit:tmdbKey"),
          row(1, "link", "TMDB API base", cfg.tmdbApi, "settings:edit:tmdbApi"),
          row(2, "image", "TMDB image base", cfg.tmdbImg, "settings:edit:tmdbImg"),
          {
            type: "control",
            layout: "0,3,8,1",
            icon: "translate",
            label: "Язык TMDB",
            extensionLabel: langLabel(cfg.tmdbLang || "ru-RU"),
            action: "panel:data",
            data: languagePanel(cfg.tmdbLang || "ru-RU")
          },
          row(4, "dns", "TorrServer", cfg.tsUrl, "settings:edit:tsUrl"),
          row(5, "router", "Jackett URL", cfg.jackettUrl, "settings:edit:jackettUrl")
        ]
      }, {
        headline: "Ключи и действия",
        items: [
          row(0, "vpn-key", "Jackett API key", u.maskSecret(cfg.jackettKey), "settings:edit:jackettKey"),
          {
            type: "button",
            layout: "0,2,4,1",
            label: "{ico:fact-check} Проверить",
            action: "content:request:interaction:settings:check"
          },
          {
            type: "button",
            layout: "4,2,4,1",
            label: "{ico:delete} Сбросить",
            action: "interaction:commit",
            data: { action: "settings:reset" }
          },
          {
            type: "button",
            layout: "0,3,8,1",
            label: "{ico:healing} Диагностика",
            action: "content:request:interaction:diag"
          }
        ]
      }]
    };
  }

  function diagHome(info, cfg, secure) {
    var lines = [];
    lines.push("{txt:msx-white:Сводка для фото / отчёта}");
    lines.push("");
    lines.push("{txt:msx-white-soft:Приложение:} " + MSXApp.NAME + " " + MSXApp.VERSION);
    if (info) {
      lines.push("{txt:msx-white-soft:Платформа:} " + u.str(info.platform || "—"));
      lines.push("{txt:msx-white-soft:Клиент:} " + u.truncate(u.str(info.client || "—"), 60));
      if (info.application) {
        lines.push("{txt:msx-white-soft:MSX:} " +
          u.str(info.application.name || "MSX") + " " +
          u.str(info.application.version || ""));
      }
      if (info.system) {
        lines.push("{txt:msx-white-soft:Устройство:} " +
          u.truncate([info.system.manufacturer, info.system.model, info.system.version].join(" "), 80));
      }
      lines.push("{txt:msx-white-soft:Secure:} " + (info.secure ? "да (HTTPS)" : "нет (HTTP)"));
      lines.push("{txt:msx-white-soft:Player:} " + u.str(info.player || "—"));
    } else {
      lines.push("{txt:msx-white-soft:Инфо MSX ещё не получено}");
    }
    lines.push("{txt:msx-white-soft:Контекст плагина HTTPS:} " + (secure ? "да" : "нет"));
    lines.push("{txt:msx-white-soft:TorrServer:} " + cfg.tsUrl);
    lines.push("{txt:msx-white-soft:Jackett:} " + cfg.jackettUrl);
    if (secure) {
      lines.push("");
      lines.push("{txt:msx-red:Внимание: откройте http://msx.benzac.de — иначе LAN HTTP будет заблокирован.}");
    }

    return {
      cache: false,
      reuse: false,
      important: true,
      type: "pages",
      headline: "Диагностика",
      pages: [{
        items: [{
          type: "default",
          layout: "0,0,8,6",
          color: "msx-glass",
          headline: "Состояние",
          text: lines.join("{br}")
        }, {
          type: "button",
          layout: "8,0,4,1",
          label: "{ico:dns} TorrServer",
          focus: true,
          action: "content:request:interaction:diag:ts"
        }, {
          type: "button",
          layout: "8,1,4,1",
          label: "{ico:router} Jackett",
          action: "content:request:interaction:diag:jackett"
        }, {
          type: "button",
          layout: "8,2,4,1",
          label: "{ico:play-circle-filled} Кодеки",
          action: "content:request:interaction:diag:codecs"
        }, {
          type: "button",
          layout: "8,3,4,1",
          label: "{ico:cloud-download} Sintel/TS",
          action: "content:request:interaction:diag:sintel"
        }, {
          type: "button",
          layout: "8,4,4,1",
          label: "{ico:refresh} Обновить",
          action: "content:request:interaction:diag"
        }, {
          type: "button",
          layout: "8,5,4,1",
          label: "{ico:settings} Настройки",
          action: "content:request:interaction:settings"
        }]
      }]
    };
  }

  function diagResult(title, lines, actions) {
    var text = [];
    var i;
    var a;
    var x = 0;
    for (i = 0; i < lines.length; i++) {
      text.push(u.str(lines[i]));
    }
    var items = [{
      type: "default",
      layout: "0,0,12,4",
      color: "msx-glass",
      headline: title,
      text: text.join("{br}")
    }];
    if (actions && actions.length) {
      for (i = 0; i < actions.length; i++) {
        a = actions[i];
        items.push({
          type: "button",
          layout: (x) + ",4,4,1",
          label: "{ico:" + (a.icon || "play-arrow") + "} " + a.label,
          action: a.action,
          data: a.data
        });
        x += 4;
        if (x >= 12) {
          x = 0;
        }
      }
    }
    items.push({
      type: "button",
      layout: "0,5,4,1",
      label: "{ico:arrow-back} К диагностике",
      action: "content:request:interaction:diag"
    });
    return {
      cache: false,
      reuse: false,
      important: true,
      type: "pages",
      headline: title,
      pages: [{ items: items }]
    };
  }

  function codecList(probeMap) {
    var items = [];
    var i;
    var v;
    var probe;
    var samples = MSXApp.TEST_VIDEOS;
    var status;
    probeMap = probeMap || {};
    for (i = 0; i < samples.length && i < 5; i++) {
      v = samples[i];
      probe = probeMap[v.id];
      if (!probe) {
        status = "проверка…";
      } else if (probe.ok && probe.error === "cors-unknown") {
        status = "источник не проверен (можно пробовать)";
      } else if (probe.ok) {
        status = "источник OK";
      } else {
        status = "источник недоступен";
      }
      items.push({
        type: "control",
        layout: "0," + i + ",12,1",
        icon: (!probe) ? "hourglass-empty" : (probe.ok ? "play-arrow" : "error"),
        label: v.title,
        extensionLabel: v.label + " · " + status,
        enable: !(probe && !probe.ok),
        action: (probe && !probe.ok)
          ? ("info:Источник недоступен (" + (probe.error || probe.status || "?") +
            "). Это не ошибка кодека — ролик не скачался.")
          : "interaction:commit",
        data: (probe && !probe.ok) ? undefined : { action: "diag:play:" + v.id },
        playerLabel: v.title + " · " + v.label
      });
    }
    return {
      cache: false,
      reuse: false,
      important: true,
      type: "pages",
      headline: "Тест кодеков (прямые URL)",
      extension: "с проверкой источника",
      pages: [{
        items: items.concat([{
          type: "button",
          layout: "0,5,6,1",
          label: "{ico:arrow-back} К диагностике",
          action: "content:request:interaction:diag"
        }, {
          type: "button",
          layout: "6,5,6,1",
          label: "{ico:assignment} Сводка",
          action: "content:request:interaction:diag:codecs:summary"
        }])
      }]
    };
  }

  function codecSummary() {
    var parts = ["Отметьте на ТВ, что реально играет:", ""];
    var i;
    var v;
    for (i = 0; i < MSXApp.TEST_VIDEOS.length; i++) {
      v = MSXApp.TEST_VIDEOS[i];
      parts.push((i + 1) + ". " + v.title + " — " + v.label);
      parts.push(v.note);
      parts.push("результат: играет / нет звука / чёрный экран");
      parts.push("");
    }
    parts.push("Сфотографируйте этот экран после проверки.");
    return messageContent("Сводка кодеков", parts);
  }

  return {
    errorContent: errorContent,
    messageContent: messageContent,
    welcomeContent: welcomeContent,
    mainMenu: mainMenu,
    catalogContent: catalogContent,
    movieDetail: movieDetail,
    settingsContent: settingsContent,
    diagHome: diagHome,
    diagResult: diagResult,
    codecList: codecList,
    codecSummary: codecSummary
  };
})();
