/******************************************************************************/
/* MSX Movies — Jackett reachability helpers (M0; search in M2)             */
/******************************************************************************/
var MSXApp = MSXApp || {};

MSXApp.jackett = (function () {
  "use strict";

  var u = MSXApp.util;
  var LAN_TIMEOUT_MS = 9000;

  function capsUrl(base, apiKey) {
    return u.joinUrl(base, "/api/v2.0/indexers/all/results/torznab/api") +
      "?" + u.encodeQuery({ apikey: apiKey, t: "caps" });
  }

  function checkCaps(base, apiKey, ok, fail) {
    if (!u.isFullStr(apiKey)) {
      fail("Ключ API Jackett не задан. Введите его в Настройках.", "no-key");
      return;
    }
    MSXApp.net.get(capsUrl(base, apiKey), function (data) {
      var text = MSXApp.net.asText(data);
      if (text.indexOf("<error") >= 0 || text.indexOf("error code") >= 0) {
        fail("Jackett ответил ошибкой (проверьте API key).", text.substring(0, 200));
        return;
      }
      if (text.indexOf("caps") < 0 && text.indexOf("server") < 0 && text.indexOf("<?xml") < 0) {
        fail("Неожиданный ответ Jackett (ожидался XML caps).", text.substring(0, 200));
        return;
      }
      ok("Jackett доступен (caps OK). Не забудьте Allow CORS.");
    }, fail, LAN_TIMEOUT_MS);
  }

  return {
    LAN_TIMEOUT_MS: LAN_TIMEOUT_MS,
    capsUrl: capsUrl,
    checkCaps: checkCaps
  };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = MSXApp.jackett;
}
