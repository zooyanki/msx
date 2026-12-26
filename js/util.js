/******************************************************************************/
/* MSX Movies — pure helpers (ES5, testable in Node)                        */
/******************************************************************************/
var MSXApp = MSXApp || {};

MSXApp.util = (function () {
  "use strict";

  function isStr(v) {
    return typeof v === "string";
  }

  function isFullStr(v) {
    return isStr(v) && v.length > 0;
  }

  function trim(v) {
    return isStr(v) ? v.replace(/^\s+|\s+$/g, "") : "";
  }

  function str(v, fallback) {
    if (v === null || v === undefined) {
      return fallback !== undefined ? fallback : "";
    }
    return String(v);
  }

  function truncate(s, max) {
    s = str(s);
    if (s.length <= max) {
      return s;
    }
    return s.substring(0, max - 1) + "…";
  }

  function maskSecret(value, visible) {
    value = str(value);
    if (!value) {
      return "не задан";
    }
    visible = visible || 4;
    if (value.length <= visible) {
      return "••••";
    }
    return "••••" + value.substring(value.length - visible);
  }

  function joinUrl(base, path) {
    base = trim(str(base)).replace(/\/+$/, "");
    path = trim(str(path));
    if (!path) {
      return base;
    }
    if (path.charAt(0) !== "/") {
      path = "/" + path;
    }
    return base + path;
  }

  /**
   * Strict http(s) URL validation for settings.
   * Does NOT silently invent hosts from garbage input.
   */
  function validateHttpUrl(raw) {
    var u = trim(str(raw));
    var m;
    var host;
    var port;
    var scheme;

    if (!u) {
      return { ok: false, error: "Адрес пуст. Пример: http://192.168.1.10:8090" };
    }
    if (/\s/.test(u)) {
      return { ok: false, error: "В адресе не должно быть пробелов." };
    }
    if (/^ftp:\/\//i.test(u)) {
      return { ok: false, error: "Нужен http:// или https://, не ftp://" };
    }
    if (/^[a-z][a-z0-9+.-]*:/i.test(u) && !/^https?:\/\//i.test(u)) {
      return { ok: false, error: "Разрешены только схемы http:// и https://" };
    }
    if (/^https?:$/i.test(u) || /^https?:\/$/i.test(u) || /^https?:\/\/$/i.test(u)) {
      return { ok: false, error: "Укажите хост. Пример: http://192.168.1.10:8090" };
    }
    if (!/^https?:\/\//i.test(u)) {
      u = "http://" + u;
    }

    m = u.match(/^(https?):\/\/([^\/?#:]+)(?::(\d+))?(\/[^?#]*)?(?:\?[^#]*)?(?:#.*)?$/i);
    if (!m) {
      return { ok: false, error: "Некорректный URL. Пример: http://192.168.1.10:8090" };
    }

    scheme = m[1].toLowerCase();
    host = m[2];
    port = m[3];

    if (!host) {
      return { ok: false, error: "Не указан хост в URL." };
    }
    if (host.indexOf("@") >= 0) {
      return { ok: false, error: "URL с логином/паролем не поддерживается." };
    }
    if (port && (!/^\d{1,5}$/.test(port) || Number(port) < 1 || Number(port) > 65535)) {
      return { ok: false, error: "Некорректный порт (1–65535)." };
    }

    if (!isValidHost(host)) {
      return { ok: false, error: "Некорректный хост. Пример: 192.168.1.10 или example.com" };
    }

    u = scheme + "://" + host + (port ? (":" + port) : "");
    if (m[4] && m[4] !== "/") {
      u += m[4].replace(/\/+$/, "");
    }
    return { ok: true, url: u };
  }

  function isValidHost(host) {
    var parts;
    var i;
    var n;
    host = str(host).toLowerCase();
    if (host === "localhost") {
      return true;
    }
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
      parts = host.split(".");
      for (i = 0; i < parts.length; i++) {
        n = Number(parts[i]);
        if (n > 255) {
          return false;
        }
      }
      return true;
    }
    /* hostname: labels with letters/digits/hyphen, at least one dot OR single label */
    if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*$/i.test(host)) {
      return false;
    }
    /* reject single nonsense words without a TLD when they look like prose */
    if (host.indexOf(".") < 0 && !/^(localhost|torrserver|jackett)$/i.test(host)) {
      /* allow single-label LAN names like "nas" or "pc" */
      return /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/i.test(host) && host.length <= 63;
    }
    return true;
  }

  /** @deprecated use validateHttpUrl; kept for callers that only need a best-effort normalize */
  function ensureHttpUrl(raw) {
    var res = validateHttpUrl(raw);
    return res.ok ? res.url : "";
  }

  function encodeQuery(params) {
    var parts = [];
    var k;
    for (k in params) {
      if (params.hasOwnProperty(k) && params[k] !== undefined && params[k] !== null) {
        parts.push(encodeURIComponent(k) + "=" + encodeURIComponent(String(params[k])));
      }
    }
    return parts.join("&");
  }

  function yearFromDate(dateStr) {
    if (!isFullStr(dateStr) || dateStr.length < 4) {
      return "";
    }
    return dateStr.substring(0, 4);
  }

  function formatRating(v) {
    var n = Number(v);
    if (isNaN(n) || n <= 0) {
      return "—";
    }
    return n.toFixed(1);
  }

  function formatBytes(n) {
    n = Number(n);
    if (isNaN(n) || n < 0) {
      return "—";
    }
    if (n < 1024) {
      return n + " B";
    }
    if (n < 1048576) {
      return (n / 1024).toFixed(1) + " KB";
    }
    if (n < 1073741824) {
      return (n / 1048576).toFixed(1) + " MB";
    }
    return (n / 1073741824).toFixed(2) + " GB";
  }

  function classifyNetworkError(message, secureContext, targetUrl) {
    var msg = str(message).toLowerCase();
    var target = str(targetUrl).toLowerCase();
    var hints = [];

    if (msg.indexOf("401") >= 0 || msg.indexOf("unauthorized") >= 0 || msg.indexOf("invalid api key") >= 0) {
      return "Неверный ключ TMDB (или нет доступа к API).";
    }
    if (msg.indexOf("timeout") >= 0 || msg.indexOf("таймаут") >= 0) {
      hints.push(str(message));
      return hints.join(" ");
    }
    if (secureContext && /^http:\/\//.test(target) && target.indexOf("127.0.0.1") < 0 && target.indexOf("localhost") < 0) {
      hints.push("Mixed content: MSX открыт по HTTPS, а сервис по HTTP. Откройте http://msx.benzac.de (без s).");
    }
    if (msg.indexOf("cors") >= 0 || msg.indexOf("cross-origin") >= 0) {
      hints.push("CORS: для Jackett включите Allow CORS в настройках.");
    }
    if (msg.indexOf("failed") >= 0 || msg.indexOf("status: 0") >= 0 || msg.indexOf("network") >= 0 || msg === "") {
      hints.push("Сеть/CORS/Private Network: проверьте IP, брандмауэр и что ТВ и ПК в одной сети.");
    }
    if (hints.length === 0) {
      hints.push(str(message) || "Неизвестная ошибка сети");
    }
    return hints.join(" ");
  }

  function parseDataId(dataId) {
    var parts = str(dataId).split(":");
    return {
      raw: str(dataId),
      name: parts[0] || "",
      parts: parts
    };
  }

  function posterUrl(imgBase, path, size) {
    if (!isFullStr(path)) {
      return null;
    }
    size = size || "w342";
    return joinUrl(imgBase, "/" + size + path);
  }

  function backdropUrl(imgBase, path, size) {
    if (!isFullStr(path)) {
      return null;
    }
    size = size || "w1280";
    return joinUrl(imgBase, "/" + size + path);
  }

  function genresLabel(genres) {
    var i;
    var names = [];
    if (!genres || !genres.length) {
      return "";
    }
    for (i = 0; i < genres.length && i < 4; i++) {
      if (genres[i] && genres[i].name) {
        names.push(genres[i].name);
      }
    }
    return names.join(", ");
  }

  function isVideoFileName(name) {
    name = str(name).toLowerCase();
    return /\.(mp4|mkv|avi|mov|m4v|webm|ts|m2ts|wmv)$/.test(name);
  }

  function pickLargestVideo(fileStats) {
    var i;
    var best = null;
    var f;
    var name;
    if (!fileStats || !fileStats.length) {
      return null;
    }
    for (i = 0; i < fileStats.length; i++) {
      f = fileStats[i];
      name = f.path || f.name || "";
      if (!isVideoFileName(name)) {
        continue;
      }
      if (!best || Number(f.length) > Number(best.length)) {
        best = f;
      }
    }
    return best;
  }

  function streamUrl(tsBase, hash, file) {
    var name = encodeURIComponent((file.path || file.name || "video.mp4").split("/").pop());
    return joinUrl(tsBase, "/stream/" + name) +
      "?link=" + encodeURIComponent(hash) +
      "&index=" + encodeURIComponent(String(file.id)) +
      "&play";
  }

  return {
    isStr: isStr,
    isFullStr: isFullStr,
    trim: trim,
    str: str,
    truncate: truncate,
    maskSecret: maskSecret,
    joinUrl: joinUrl,
    validateHttpUrl: validateHttpUrl,
    ensureHttpUrl: ensureHttpUrl,
    encodeQuery: encodeQuery,
    yearFromDate: yearFromDate,
    formatRating: formatRating,
    formatBytes: formatBytes,
    classifyNetworkError: classifyNetworkError,
    parseDataId: parseDataId,
    posterUrl: posterUrl,
    backdropUrl: backdropUrl,
    genresLabel: genresLabel,
    isVideoFileName: isVideoFileName,
    pickLargestVideo: pickLargestVideo,
    streamUrl: streamUrl
  };
})();

/* Node export for unit tests */
if (typeof module !== "undefined" && module.exports) {
  module.exports = MSXApp.util;
}
