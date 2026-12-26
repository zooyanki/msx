/******************************************************************************/
/* MSX Movies — on-screen keyboard panels (static host, no Input Plugin)    */
/******************************************************************************/
var MSXApp = MSXApp || {};

MSXApp.keyboard = (function () {
  "use strict";

  var u = MSXApp.util;

  /*
   * MSX item `id` must be alphanumeric (hyphen/underscore ok). Do NOT use
   * encodeURIComponent / Cyrillic / punctuation in ids — MSX drops those items
   * and shows "ID is invalid".
   */
  function safeKeyId(ch) {
    return "kbdu" + String(ch.charCodeAt(0));
  }

  /* Letters + URL-friendly symbols on EN; RU is letters only (symbols via 123/EN). */
  var LAYOUTS = {
    en: [
      "a", "b", "c", "d", "e", "f", "g",
      "h", "i", "j", "k", "l", "m", "n",
      "o", "p", "q", "r", "s", "t", "u",
      "v", "w", "x", "y", "z", "-", "_",
      ".", ":", "/", "@", "?", "=", "&"
    ],
    ru: [
      "а", "б", "в", "г", "д", "е", "ё",
      "ж", "з", "и", "й", "к", "л", "м",
      "н", "о", "п", "р", "с", "т", "у",
      "ф", "х", "ц", "ч", "ш", "щ", "ъ",
      "ы", "ь", "э", "ю", "я"
    ],
    num: [
      "1", "2", "3", "4", "5", "6", "7",
      "8", "9", "0", ".", ":", "/", "-",
      "_", "@", "=", "&", "?", "#", "%",
      "+", "*", "(", ")", "[", "]", "{",
      "}", ",", ";", "!", "\"", "'", "\\"
    ]
  };

  var state = {
    field: "",
    title: "",
    value: "",
    layout: "en",
    secret: false,
    maxLen: 256,
    shift: false,
    caps: false,
    focusId: "kbdok"
  };

  function begin(opts) {
    var first;
    state.field = opts.field || "";
    state.title = opts.title || "Ввод";
    state.value = u.str(opts.value || "");
    state.layout = opts.layout || "en";
    state.secret = !!opts.secret;
    state.maxLen = opts.maxLen || 256;
    state.shift = false;
    state.caps = false;
    first = (LAYOUTS[state.layout] || LAYOUTS.en)[0];
    state.focusId = safeKeyId(first);
  }

  function getState() {
    return {
      field: state.field,
      title: state.title,
      value: state.value,
      layout: state.layout,
      secret: state.secret,
      maxLen: state.maxLen,
      shift: state.shift,
      caps: state.caps,
      focusId: state.focusId
    };
  }

  function setFocusId(id) {
    state.focusId = id || "kbdok";
  }

  function displayValue() {
    var i;
    var out;
    if (state.secret && state.value) {
      out = "";
      for (i = 0; i < Math.min(state.value.length, 32); i++) {
        out += "•";
      }
      return out;
    }
    return state.value || "";
  }

  function upperActive() {
    return !!(state.shift || state.caps);
  }

  function displayChar(ch) {
    if (state.layout === "num") {
      return ch;
    }
    if (upperActive() && ch.length === 1 && /[a-zа-яё]/i.test(ch)) {
      return ch.toUpperCase();
    }
    return ch;
  }

  function applyKey(key) {
    var ch;
    if (key === "bs") {
      state.value = state.value.substring(0, Math.max(0, state.value.length - 1));
      state.focusId = "kbdbs";
      return "edit";
    }
    if (key === "clear") {
      state.value = "";
      state.focusId = "kbdclear";
      return "edit";
    }
    if (key === "space") {
      if (state.value.length < state.maxLen) {
        state.value += " ";
      }
      state.focusId = "kbdspace";
      return "edit";
    }
    if (key === "en" || key === "ru" || key === "num") {
      state.layout = key;
      state.shift = false;
      state.focusId = "kbdlay" + key;
      return "layout";
    }
    if (key === "shift") {
      state.shift = !state.shift;
      state.focusId = "kbdshift";
      return "layout";
    }
    if (key === "caps") {
      state.caps = !state.caps;
      state.shift = false;
      state.focusId = "kbdcaps";
      return "layout";
    }
    if (key === "ok") {
      state.focusId = "kbdok";
      return "ok";
    }
    if (key === "cancel") {
      state.focusId = "kbdcancel";
      return "cancel";
    }
    if (key && key.indexOf("char:") === 0) {
      ch = key.substring(5);
      if (ch && state.value.length < state.maxLen) {
        state.value += displayChar(ch);
        if (state.shift && !state.caps) {
          state.shift = false;
        }
      }
      state.focusId = safeKeyId(ch);
      return "edit";
    }
    /* Physical / legacy single-char */
    if (key && key.length <= 2) {
      ch = key.length === 1 ? key : key.charAt(0);
      if (state.value.length < state.maxLen) {
        state.value += displayChar(ch);
        if (state.shift && !state.caps) {
          state.shift = false;
        }
      }
      state.focusId = safeKeyId(ch.toLowerCase ? ch.toLowerCase() : ch);
      return "edit";
    }
    return "edit";
  }

  function physicalKeyFor(ch) {
    if (!ch || ch.length !== 1) {
      return null;
    }
    if (/[a-z0-9]/i.test(ch)) {
      return ch.toLowerCase();
    }
    return null;
  }

  function buildContent() {
    var baseKeys = LAYOUTS[state.layout] || LAYOUTS.en;
    var items = [];
    var i;
    var col;
    var row;
    var ch;
    var id;
    var shown = displayValue();
    var layoutLabel = state.layout === "ru" ? "RU" : (state.layout === "num" ? "123" : "EN");
    var caseLabel = state.caps ? "CAPS" : (state.shift ? "SHIFT" : "abc");
    var focusId = state.focusId || "kbdok";

    items.push({
      id: "kbdvalue",
      type: "space",
      layout: "0,0,12,1",
      color: "msx-black-soft",
      label: "{txt:msx-white:" + u.truncate(shown || "(пусто)", 60) + "}"
    });

    for (i = 0; i < baseKeys.length; i++) {
      col = i % 12;
      row = 1 + Math.floor(i / 12);
      if (row > 3) {
        break;
      }
      ch = baseKeys[i];
      id = safeKeyId(ch);
      items.push({
        id: id,
        type: "button",
        layout: col + "," + row + ",1,1",
        label: displayChar(ch),
        key: physicalKeyFor(ch),
        focus: focusId === id,
        action: "interaction:commit",
        data: { action: "kbd:key:char:" + ch }
      });
    }

    if (state.layout !== "num") {
      items.push({
        id: "kbdshift",
        type: "button",
        layout: "0,4,2,1",
        label: state.shift ? "{txt:msx-yellow:Shift}" : "Shift",
        focus: focusId === "kbdshift",
        action: "interaction:commit",
        data: { action: "kbd:key:shift" }
      });
      items.push({
        id: "kbdcaps",
        type: "button",
        layout: "2,4,2,1",
        label: state.caps ? "{txt:msx-yellow:Caps}" : "Caps",
        focus: focusId === "kbdcaps",
        action: "interaction:commit",
        data: { action: "kbd:key:caps" }
      });
    } else {
      items.push({
        id: "kbdnumpad",
        type: "space",
        layout: "0,4,4,1"
      });
    }

    items.push({
      id: "kbdlayen",
      type: "button",
      layout: "4,4,1,1",
      label: "EN",
      focus: focusId === "kbdlayen",
      action: "interaction:commit",
      data: { action: "kbd:key:en" }
    });
    items.push({
      id: "kbdlayru",
      type: "button",
      layout: "5,4,1,1",
      label: "RU",
      focus: focusId === "kbdlayru",
      action: "interaction:commit",
      data: { action: "kbd:key:ru" }
    });
    items.push({
      id: "kbdlaynum",
      type: "button",
      layout: "6,4,1,1",
      label: "123",
      focus: focusId === "kbdlaynum",
      action: "interaction:commit",
      data: { action: "kbd:key:num" }
    });
    items.push({
      id: "kbdclear",
      type: "button",
      layout: "7,4,2,1",
      label: "{ico:clear} Очист.",
      focus: focusId === "kbdclear",
      action: "interaction:commit",
      data: { action: "kbd:key:clear" }
    });
    items.push({
      id: "kbdcasehint",
      type: "space",
      layout: "9,4,3,1",
      label: "{txt:msx-white-soft:" + caseLabel + "}"
    });

    items.push({
      id: "kbdbs",
      type: "button",
      layout: "0,5,2,1",
      label: "{ico:backspace}",
      key: "red|delete",
      focus: focusId === "kbdbs",
      action: "interaction:commit",
      data: { action: "kbd:key:bs" }
    });
    items.push({
      id: "kbdspace",
      type: "button",
      layout: "2,5,4,1",
      label: "{ico:space-bar} Пробел",
      key: "yellow|space",
      focus: focusId === "kbdspace",
      action: "interaction:commit",
      data: { action: "kbd:key:space" }
    });
    items.push({
      id: "kbdcancel",
      type: "button",
      layout: "6,5,3,1",
      label: "Отмена",
      focus: focusId === "kbdcancel",
      action: "interaction:commit",
      data: { action: "kbd:key:cancel" }
    });
    items.push({
      id: "kbdok",
      type: "button",
      layout: "9,5,3,1",
      label: "Готово",
      key: "green|insert",
      focus: focusId === "kbdok",
      action: "interaction:commit",
      data: { action: "kbd:key:ok" }
    });

    return {
      cache: false,
      reuse: false,
      important: true,
      type: "pages",
      flag: "msxkbd",
      refocus: 1,
      headline: state.title,
      extension: layoutLabel + " · " + caseLabel,
      pages: [{ items: items }]
    };
  }

  return {
    LAYOUTS: LAYOUTS,
    safeKeyId: safeKeyId,
    begin: begin,
    getState: getState,
    setFocusId: setFocusId,
    applyKey: applyKey,
    buildContent: buildContent,
    displayValue: displayValue
  };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = MSXApp.keyboard;
}
