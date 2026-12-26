/******************************************************************************/
/* MSX Movies — network helpers wrapping TVXServices.ajax                   */
/******************************************************************************/
var MSXApp = MSXApp || {};

MSXApp.net = (function () {
  "use strict";

  var u = MSXApp.util;
  var DEFAULT_TIMEOUT_MS = 9000;

  function isSecure() {
    try {
      if (typeof TVXTools !== "undefined" && TVXTools.isSecureContext) {
        return TVXTools.isSecureContext();
      }
    } catch (e1) { /* ignore */ }
    try {
      if (window.top && window.top.location && window.top.location.protocol === "https:") {
        return true;
      }
    } catch (e2) { /* cross-origin top */ }
    return window.location && window.location.protocol === "https:";
  }

  function onceCallbacks(ok, fail) {
    var done = false;
    return {
      ok: function (data) {
        if (done) {
          return;
        }
        done = true;
        ok(data);
      },
      fail: function (hint, raw) {
        if (done) {
          return;
        }
        done = true;
        fail(hint, raw);
      },
      isDone: function () {
        return done;
      }
    };
  }

  function withTimeout(timeoutMs, ok, fail) {
    var cb = onceCallbacks(ok, fail);
    var ms = timeoutMs || DEFAULT_TIMEOUT_MS;
    var timer = setTimeout(function () {
      cb.fail(
        "Таймаут " + Math.round(ms / 1000) + " с: сервис не ответил. Проверьте IP, что служба запущена, брандмауэр и что MSX открыт по http://.",
        "timeout"
      );
    }, ms);
    return {
      ok: function (data) {
        clearTimeout(timer);
        cb.ok(data);
      },
      fail: function (hint, raw) {
        clearTimeout(timer);
        cb.fail(hint, raw);
      }
    };
  }

  function xhrGet(url, timeoutMs, ok, fail) {
    var wrapped = withTimeout(timeoutMs, ok, fail);
    try {
      var xhr = new XMLHttpRequest();
      xhr.open("GET", url, true);
      xhr.timeout = timeoutMs || DEFAULT_TIMEOUT_MS;
      xhr.onreadystatechange = function () {
        if (xhr.readyState !== 4) {
          return;
        }
        if (xhr.status >= 200 && xhr.status < 300) {
          wrapped.ok(xhr.responseText);
        } else if (xhr.status === 0) {
          wrapped.fail(u.classifyNetworkError("status: 0", isSecure(), url), "status: 0");
        } else {
          wrapped.fail(u.classifyNetworkError("HTTP " + xhr.status, isSecure(), url), "HTTP " + xhr.status);
        }
      };
      xhr.ontimeout = function () {
        wrapped.fail(
          "Таймаут " + Math.round((timeoutMs || DEFAULT_TIMEOUT_MS) / 1000) + " с: сервис не ответил.",
          "timeout"
        );
      };
      xhr.onerror = function () {
        wrapped.fail(u.classifyNetworkError("network error", isSecure(), url), "network error");
      };
      xhr.send();
    } catch (e) {
      wrapped.fail(u.str(e && e.message), u.str(e && e.message));
    }
  }

  function get(url, ok, fail, timeoutMs) {
    var ms = timeoutMs === undefined ? DEFAULT_TIMEOUT_MS : timeoutMs;
    var wrapped;

    /* Prefer own XHR when we need a hard timeout (LAN checks). TVX ajax may hang until MSX 30s. */
    if (ms > 0 && ms < 25000) {
      xhrGet(url, ms, ok, fail);
      return;
    }

    wrapped = withTimeout(ms || DEFAULT_TIMEOUT_MS, ok, fail);
    if (typeof TVXServices !== "undefined" && TVXServices.ajax) {
      TVXServices.ajax.get(url, {
        success: function (data) {
          wrapped.ok(data);
        },
        error: function (message) {
          wrapped.fail(u.classifyNetworkError(message, isSecure(), url), message);
        }
      }, { dataType: "text" });
      return;
    }
    xhrGet(url, ms || DEFAULT_TIMEOUT_MS, ok, fail);
  }

  function postJson(url, bodyObj, ok, fail, timeoutMs) {
    var body = JSON.stringify(bodyObj || {});
    var ms = timeoutMs === undefined ? DEFAULT_TIMEOUT_MS : timeoutMs;
    var wrapped = withTimeout(ms, ok, fail);

    try {
      var xhr = new XMLHttpRequest();
      xhr.open("POST", url, true);
      xhr.timeout = ms;
      xhr.setRequestHeader("Content-Type", "application/json");
      xhr.onreadystatechange = function () {
        if (xhr.readyState !== 4) {
          return;
        }
        if (xhr.status >= 200 && xhr.status < 300) {
          wrapped.ok(xhr.responseText);
        } else if (xhr.status === 0) {
          wrapped.fail(u.classifyNetworkError("status: 0", isSecure(), url), "status: 0");
        } else {
          wrapped.fail(u.classifyNetworkError("HTTP " + xhr.status, isSecure(), url), "HTTP " + xhr.status);
        }
      };
      xhr.ontimeout = function () {
        wrapped.fail("Таймаут " + Math.round(ms / 1000) + " с: сервис не ответил.", "timeout");
      };
      xhr.onerror = function () {
        wrapped.fail(u.classifyNetworkError("network error", isSecure(), url), "network error");
      };
      xhr.send(body);
      return;
    } catch (e) {
      /* fall through to TVX */
    }

    if (typeof TVXServices !== "undefined" && TVXServices.ajax) {
      TVXServices.ajax.post(url, body, {
        success: function (data) {
          wrapped.ok(data);
        },
        error: function (message) {
          wrapped.fail(u.classifyNetworkError(message, isSecure(), url), message);
        }
      }, {
        dataType: "text",
        headers: { "Content-Type": "application/json" }
      });
      return;
    }
    wrapped.fail("Не удалось создать HTTP-запрос", "no-xhr");
  }

  /**
   * Reachability probe (Range GET). Cross-origin hosts without CORS return
   * status 0 — that is NOT treated as a dead source (playback may still work;
   * codec support is checked by actually playing). Explicit 4xx/5xx = dead.
   */
  function probeUrl(url, timeoutMs, done) {
    var ms = timeoutMs || 8000;
    var finished = false;
    var timer;

    function finish(result) {
      if (finished) {
        return;
      }
      finished = true;
      clearTimeout(timer);
      done(result);
    }

    try {
      var xhr = new XMLHttpRequest();
      xhr.open("GET", url, true);
      xhr.setRequestHeader("Range", "bytes=0-1");
      xhr.timeout = ms;
      timer = setTimeout(function () {
        try {
          xhr.abort();
        } catch (e1) { /* ignore */ }
        finish({ ok: false, status: 0, error: "timeout", contentType: "" });
      }, ms + 200);
      xhr.onreadystatechange = function () {
        if (xhr.readyState !== 4) {
          return;
        }
        var ct = "";
        try {
          ct = xhr.getResponseHeader("Content-Type") || "";
        } catch (e2) { /* ignore */ }
        if (xhr.status >= 200 && xhr.status < 400) {
          finish({ ok: true, status: xhr.status, contentType: ct, error: "" });
        } else if (xhr.status === 0) {
          finish({ ok: true, status: 0, contentType: "", error: "cors-unknown" });
        } else {
          finish({ ok: false, status: xhr.status, contentType: ct, error: "HTTP " + xhr.status });
        }
      };
      xhr.onerror = function () {
        finish({ ok: true, status: 0, contentType: "", error: "cors-unknown" });
      };
      xhr.ontimeout = function () {
        finish({ ok: false, status: 0, error: "timeout", contentType: "" });
      };
      xhr.send();
    } catch (e3) {
      finish({ ok: false, status: 0, error: u.str(e3 && e3.message), contentType: "" });
    }
  }

  function asText(data) {
    if (data === null || data === undefined) {
      return "";
    }
    if (typeof data === "string") {
      return data;
    }
    if (typeof data === "object") {
      try {
        return JSON.stringify(data);
      } catch (e) {
        return String(data);
      }
    }
    return String(data);
  }

  function asJson(data) {
    if (data && typeof data === "object") {
      return data;
    }
    return JSON.parse(asText(data));
  }

  return {
    DEFAULT_TIMEOUT_MS: DEFAULT_TIMEOUT_MS,
    isSecure: isSecure,
    get: get,
    postJson: postJson,
    probeUrl: probeUrl,
    asText: asText,
    asJson: asJson
  };
})();
