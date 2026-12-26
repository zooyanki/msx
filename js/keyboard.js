/******************************************************************************/
/* MSX Movies — on-screen keyboard panels (static host, no Input Plugin)    */
/******************************************************************************/
var MSXApp = MSXApp || {};

MSXApp.keyboard = (function () {
  "use strict";

  var u = MSXApp.util;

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
      "ы", "ь", "э", "ю", "я", "-", "_",
      ".", ":", "/", "@", "?", "=", "&"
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
    focusId: "kbd-ok"
  };

  function begin(opts) {
    state.field = opts.field || "";
    state.title = opts.title || "Ввод";
    state.value = u.str(opts.value || "");
    state.layout = opts.layout || "en";
    state.secret = !!opts.secret;
    state.maxLen = opts.maxLen || 256;
    state.shift = false;
    state.caps = false;
    /* Start on a letter key so the remote doesn't land on «Готово». */
    state.focusId = "kbd-char-" + encodeURIComponent(
      state.layout === "num" ? "1" : (state.layout === "ru" ? "а" : "a")
    );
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
    state.focusId = id || "kbd-ok";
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
      state.focusId = "kbd-bs";
      return "edit";
    }
    if (key === "clear") {
      state.value = "";
      state.focusId = "kbd-clear";
      return "edit";
    }
    if (key === "space") {
      if (state.value.length < state.maxLen) {
        state.value += " ";
      }
      state.focusId = "kbd-space";
      return "edit";
    }
    if (key === "en" || key === "ru" || key === "num") {
      state.layout = key;
      state.shift = false;
      state.focusId = "kbd-layout-" + key;
      return "layout";
    }
    if (key === "shift") {
      state.shift = !state.shift;
      state.focusId = "kbd-shift";
      return "layout";
    }
    if (key === "caps") {
      state.caps = !state.caps;
      state.shift = false;
      state.focusId = "kbd-caps";
      return "layout";
    }
    if (key === "ok") {
      state.focusId = "kbd-ok";
      return "ok";
    }
    if (key === "cancel") {
      state.focusId = "kbd-cancel";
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
      state.focusId = "kbd-char-" + encodeURIComponent(ch);
      return "edit";
    }
    /* Legacy single-char keys from physical mapping */
    if (key && key.length <= 2 && state.value.length < state.maxLen) {
      state.value += displayChar(key);
      if (state.shift && !state.caps) {
        state.shift = false;
      }
      state.focusId = "kbd-char-" + encodeURIComponent(key.toLowerCase());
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
    var shown = displayValue();
    var layoutLabel = state.layout === "ru" ? "RU" : (state.layout === "num" ? "123" : "EN");
    var caseLabel = state.caps ? "CAPS" : (state.shift ? "SHIFT" : "abc");
    var focusId = state.focusId || "kbd-ok";

    items.push({
      id: "kbd-value",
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
      items.push({
        id: "kbd-char-" + encodeURIComponent(ch),
        type: "button",
        layout: col + "," + row + ",1,1",
        label: displayChar(ch),
        key: physicalKeyFor(ch),
        focus: focusId === ("kbd-char-" + encodeURIComponent(ch)),
        action: "interaction:commit",
        data: { action: "kbd:key:char:" + ch }
      });
    }

    /* Row 4: case / layout helpers */
    if (state.layout !== "num") {
      items.push({
        id: "kbd-shift",
        type: "button",
        layout: "0,4,2,1",
        label: state.shift ? "{txt:msx-yellow:Shift}" : "Shift",
        focus: focusId === "kbd-shift",
        action: "interaction:commit",
        data: { action: "kbd:key:shift" }
      });
      items.push({
        id: "kbd-caps",
        type: "button",
        layout: "2,4,2,1",
        label: state.caps ? "{txt:msx-yellow:Caps}" : "Caps",
        focus: focusId === "kbd-caps",
        action: "interaction:commit",
        data: { action: "kbd:key:caps" }
      });
    } else {
      items.push({
        id: "kbd-shift",
        type: "space",
        layout: "0,4,4,1"
      });
    }

    items.push({
      id: "kbd-layout-en",
      type: "button",
      layout: "4,4,1,1",
      label: "EN",
      focus: focusId === "kbd-layout-en",
      action: "interaction:commit",
      data: { action: "kbd:key:en" }
    });
    items.push({
      id: "kbd-layout-ru",
      type: "button",
      layout: "5,4,1,1",
      label: "RU",
      focus: focusId === "kbd-layout-ru",
      action: "interaction:commit",
      data: { action: "kbd:key:ru" }
    });
    items.push({
      id: "kbd-layout-num",
      type: "button",
      layout: "6,4,1,1",
      label: "123",
      focus: focusId === "kbd-layout-num",
      action: "interaction:commit",
      data: { action: "kbd:key:num" }
    });
    items.push({
      id: "kbd-clear",
      type: "button",
      layout: "7,4,2,1",
      label: "{ico:clear} Очист.",
      focus: focusId === "kbd-clear",
      action: "interaction:commit",
      data: { action: "kbd:key:clear" }
    });
    items.push({
      id: "kbd-casehint",
      type: "space",
      layout: "9,4,3,1",
      label: "{txt:msx-white-soft:" + caseLabel + "}"
    });

    items.push({
      id: "kbd-bs",
      type: "button",
      layout: "0,5,2,1",
      label: "{ico:backspace}",
      key: "red|delete",
      focus: focusId === "kbd-bs",
      action: "interaction:commit",
      data: { action: "kbd:key:bs" }
    });
    items.push({
      id: "kbd-space",
      type: "button",
      layout: "2,5,4,1",
      label: "{ico:space-bar} Пробел",
      key: "yellow|space",
      focus: focusId === "kbd-space",
      action: "interaction:commit",
      data: { action: "kbd:key:space" }
    });
    items.push({
      id: "kbd-cancel",
      type: "button",
      layout: "6,5,3,1",
      label: "Отмена",
      focus: focusId === "kbd-cancel",
      action: "interaction:commit",
      data: { action: "kbd:key:cancel" }
    });
    items.push({
      id: "kbd-ok",
      type: "button",
      layout: "9,5,3,1",
      label: "Готово",
      key: "green|insert",
      focus: focusId === "kbd-ok",
      action: "interaction:commit",
      data: { action: "kbd:key:ok" }
    });

    return {
      cache: false,
      reuse: false,
      important: true,
      type: "pages",
      flag: "msx-kbd",
      refocus: 1,
      headline: state.title,
      extension: layoutLabel + " · " + caseLabel,
      pages: [{ items: items }]
    };
  }

  return {
    LAYOUTS: LAYOUTS,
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
