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

  function ensureHttpUrl(raw, defaultPort) {
    var u = trim(str(raw));
    if (!u) {
      return "";
    }
    if (!/^https?:\/\//i.test(u)) {
      u = "http://" + u;
    }
    /* Strip trailing slash for consistency. */
    u = u.replace(/\/+$/, "");
    /* If only host without port and default given, keep as-is (user may omit). */
    return u;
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
