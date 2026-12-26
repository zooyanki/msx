/******************************************************************************/
/* MSX Movies — TorrServer MatriX helpers (ES5)                             */
/******************************************************************************/
var MSXApp = MSXApp || {};

MSXApp.torrserver = (function () {
  "use strict";

  var u = MSXApp.util;
  var net = null;

  function api() {
    if (!net) {
      net = MSXApp.net;
    }
    return net;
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
    }, fail);
  }

  function addMagnet(base, magnet, title, poster, save, ok, fail) {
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
    }, fail);
  }

  function getTorrent(base, hash, ok, fail) {
    api().postJson(torrentsUrl(base), {
      action: "get",
      hash: hash
    }, function (data) {
      try {
        ok(api().asJson(data));
      } catch (e) {
        fail("Не удалось разобрать статус торрента", u.str(e && e.message));
      }
    }, fail);
  }

  function waitFiles(base, hash, attempts, delayMs, ok, fail) {
    var left = attempts || 20;
    var step = function () {
      getTorrent(base, hash, function (st) {
        if (st && st.file_stats && st.file_stats.length) {
          ok(st);
          return;
        }
        left -= 1;
        if (left <= 0) {
          fail("Таймаут: TorrServer не отдал список файлов. Проверьте пиры и магнет.", "timeout");
          return;
        }
        setTimeout(step, delayMs || 1500);
      }, fail);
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
    echoUrl: echoUrl,
    checkEcho: checkEcho,
    addMagnet: addMagnet,
    getTorrent: getTorrent,
    waitFiles: waitFiles,
    buildSintelPlay: buildSintelPlay
  };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    echoUrl: MSXApp.torrserver.echoUrl,
    utilPick: true
  };
}
