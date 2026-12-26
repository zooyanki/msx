/******************************************************************************/
/* MSX Movies — network helpers wrapping TVXServices.ajax                   */
/******************************************************************************/
var MSXApp = MSXApp || {};

MSXApp.net = (function () {
  "use strict";

  var u = MSXApp.util;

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

  function get(url, ok, fail) {
    if (typeof TVXServices !== "undefined" && TVXServices.ajax) {
      TVXServices.ajax.get(url, {
        success: function (data) {
          ok(data);
        },
        error: function (message) {
          fail(u.classifyNetworkError(message, isSecure(), url), message);
        }
      }, { dataType: "text" });
      return;
    }
    /* Fallback XHR (tests / rare). */
    try {
      var xhr = new XMLHttpRequest();
      xhr.open("GET", url, true);
      xhr.onreadystatechange = function () {
        if (xhr.readyState !== 4) {
          return;
        }
        if (xhr.status >= 200 && xhr.status < 300) {
          ok(xhr.responseText);
        } else {
          fail(u.classifyNetworkError("HTTP " + xhr.status, isSecure(), url), "HTTP " + xhr.status);
        }
      };
      xhr.onerror = function () {
        fail(u.classifyNetworkError("network error", isSecure(), url), "network error");
      };
      xhr.send();
    } catch (e) {
      fail(u.str(e && e.message), u.str(e && e.message));
    }
  }

  function postJson(url, bodyObj, ok, fail) {
    var body = JSON.stringify(bodyObj || {});
    if (typeof TVXServices !== "undefined" && TVXServices.ajax) {
      TVXServices.ajax.post(url, body, {
        success: function (data) {
          ok(data);
        },
        error: function (message) {
          fail(u.classifyNetworkError(message, isSecure(), url), message);
        }
      }, {
        dataType: "text",
        headers: { "Content-Type": "application/json" }
      });
      return;
    }
    try {
      var xhr = new XMLHttpRequest();
      xhr.open("POST", url, true);
      xhr.setRequestHeader("Content-Type", "application/json");
      xhr.onreadystatechange = function () {
        if (xhr.readyState !== 4) {
          return;
        }
        if (xhr.status >= 200 && xhr.status < 300) {
          ok(xhr.responseText);
        } else {
          fail(u.classifyNetworkError("HTTP " + xhr.status, isSecure(), url), "HTTP " + xhr.status);
        }
      };
      xhr.onerror = function () {
        fail(u.classifyNetworkError("network error", isSecure(), url), "network error");
      };
      xhr.send(body);
    } catch (e) {
      fail(u.str(e && e.message), u.str(e && e.message));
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
    isSecure: isSecure,
    get: get,
    postJson: postJson,
    asText: asText,
    asJson: asJson
  };
})();
