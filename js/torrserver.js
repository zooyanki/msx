/******************************************************************************/
/* MSX Movies — TorrServer MatriX helpers (ES5)                             */
/******************************************************************************/
var MSXApp = MSXApp || {};

MSXApp.torrserver = (function () {
  "use strict";

  var u = MSXApp.util;
  var LAN_TIMEOUT_MS = 9000;

  function api() {
    return MSXApp.net;
  }

  function echoUrl(base) {
    return u.joinUrl(base, "/echo");
  }

  function torrentsUrl(base) {
    return u.joinUrl(base, "/torrents");
  }

  function checkEcho(base, ok, fail) {
    api().get(echoUrl(base), function (data) {
      ok(u.trim(api().asText(data)));
    }, fail, LAN_TIMEOUT_MS);
  }

  function addMagnet(base, magnet, title, poster, save, ok, fail, timeoutMs) {
    api().postJson(torrentsUrl(base), {
      action: "add",
      link: magnet,
      title: title || "Sintel",
      poster: poster || "",
      save_to_db: !!save
    }, function (data) {
      try {
        ok(api().asJson(data));
      } catch (e) {
        fail("Не удалось разобрать ответ TorrServer: " + u.str(e && e.message), u.str(e && e.message));
      }
    }, fail, timeoutMs || LAN_TIMEOUT_MS);
  }

  function getTorrent(base, hash, ok, fail, timeoutMs) {
    api().postJson(torrentsUrl(base), {
      action: "get",
      hash: hash
    }, function (data) {
      try {
        ok(api().asJson(data));
      } catch (e) {
        fail("Не удалось разобрать статус торрента", u.str(e && e.message));
      }
    }, fail, timeoutMs || LAN_TIMEOUT_MS);
  }

  function waitFiles(base, hash, deadlineMs, ok, fail) {
    var started = new Date().getTime();
    var delayMs = 1500;
    var step = function () {
      if (new Date().getTime() - started > deadlineMs) {
        fail("Таймаут: TorrServer не отдал список файлов за " +
          Math.round(deadlineMs / 1000) + " с. Проверьте пиры и магнет.", "timeout");
        return;
      }
      getTorrent(base, hash, function (st) {
        if (st && st.file_stats && st.file_stats.length) {
          ok(st);
          return;
        }
        setTimeout(step, delayMs);
      }, function (hint, raw) {
        if (raw === "timeout" && new Date().getTime() - started < deadlineMs) {
          setTimeout(step, delayMs);
          return;
        }
        fail(hint, raw);
      }, Math.min(LAN_TIMEOUT_MS, Math.max(2000, deadlineMs - (new Date().getTime() - started))));
    };
    step();
  }

  function buildSintelPlay(base, status) {
    var file = u.pickLargestVideo(status.file_stats);
    if (!file) {
      return null;
    }
    return {
      file: file,
      url: u.streamUrl(base, status.hash, file),
      hash: status.hash
    };
  }

  return {
    LAN_TIMEOUT_MS: LAN_TIMEOUT_MS,
    echoUrl: echoUrl,
    checkEcho: checkEcho,
    addMagnet: addMagnet,
    getTorrent: getTorrent,
    waitFiles: waitFiles,
    buildSintelPlay: buildSintelPlay
  };
})();
