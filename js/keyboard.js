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
    maxLen: 256
  };

  function begin(opts) {
    state.field = opts.field || "";
    state.title = opts.title || "Ввод";
    state.value = u.str(opts.value || "");
    state.layout = opts.layout || "en";
    state.secret = !!opts.secret;
    state.maxLen = opts.maxLen || 256;
  }

  function getState() {
    return {
      field: state.field,
      title: state.title,
      value: state.value,
      layout: state.layout,
      secret: state.secret,
      maxLen: state.maxLen
    };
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

  function applyKey(key) {
    if (key === "bs") {
      state.value = state.value.substring(0, Math.max(0, state.value.length - 1));
      return "edit";
    }
    if (key === "clear") {
      state.value = "";
      return "edit";
    }
    if (key === "space") {
      if (state.value.length < state.maxLen) {
        state.value += " ";
      }
      return "edit";
    }
    if (key === "en" || key === "ru" || key === "num") {
      state.layout = key;
      return "layout";
    }
    if (key === "ok") {
      return "ok";
    }
    if (key === "cancel") {
      return "cancel";
    }
    if (key && key.length <= 2 && state.value.length < state.maxLen) {
      state.value += key;
      return "edit";
    }
    return "edit";
  }

  function buildPanel() {
    var keys = LAYOUTS[state.layout] || LAYOUTS.en;
    var items = [];
    var i;
    var shown = displayValue();
    var layoutLabel = state.layout === "ru" ? "RU" : (state.layout === "num" ? "123" : "EN");

    items.push({
      type: "space",
      layout: "0,0,8,1",
      color: "msx-black-soft",
      label: "{txt:msx-white:" + u.truncate(shown || "…", 48) + "}"
    });

    for (i = 0; i < keys.length; i++) {
      items.push({
        type: "button",
        layout: (i % 8) + "," + (1 + Math.floor(i / 8)) + ",1,1",
        label: keys[i],
        action: "interaction:commit",
        data: { action: "kbd:key:" + keys[i] }
      });
    }

    /* Control row under the grid (row ~6). */
    items.push({
      type: "button",
      layout: "0,5,2,1",
      label: "{ico:backspace}",
      key: "red|delete",
      action: "interaction:commit",
      data: { action: "kbd:key:bs" }
    });
    items.push({
      type: "button",
      layout: "2,5,2,1",
      label: "{ico:space-bar}",
      key: "yellow|space",
      action: "interaction:commit",
      data: { action: "kbd:key:space" }
    });
    items.push({
      type: "button",
      layout: "4,5,1,1",
      label: "EN",
      action: "interaction:commit",
      data: { action: "kbd:key:en" }
    });
    items.push({
      type: "button",
      layout: "5,5,1,1",
      label: "RU",
      action: "interaction:commit",
      data: { action: "kbd:key:ru" }
    });
    items.push({
      type: "button",
      layout: "6,5,1,1",
      label: "123",
      action: "interaction:commit",
      data: { action: "kbd:key:num" }
    });
    items.push({
      type: "button",
      layout: "7,5,1,1",
      label: "{ico:clear}",
      action: "interaction:commit",
      data: { action: "kbd:key:clear" }
    });

    items.push({
      type: "button",
      layout: "0,6,4,1",
      label: "Отмена",
      key: "escape",
      action: "interaction:commit",
      data: { action: "kbd:key:cancel" }
    });
    items.push({
      type: "button",
      layout: "4,6,4,1",
      label: "Готово",
      key: "green|insert",
      focus: true,
      action: "interaction:commit",
      data: { action: "kbd:key:ok" }
    });

    return {
      cache: false,
      reuse: false,
      headline: state.title + " · " + layoutLabel,
      pages: [{ items: items }]
    };
  }

  /**
   * Full-screen keyboard as positioned pages (readable labels on TV).
   */
  function buildContent() {
    var keys = LAYOUTS[state.layout] || LAYOUTS.en;
    var items = [];
    var i;
    var col;
    var row;
    var shown = displayValue();
    var layoutLabel = state.layout === "ru" ? "RU" : (state.layout === "num" ? "123" : "EN");

    items.push({
      type: "space",
      layout: "0,0,12,1",
      color: "msx-black-soft",
      label: "{txt:msx-white:" + u.truncate(shown || "(пусто)", 60) + "}"
    });

    for (i = 0; i < keys.length; i++) {
      col = i % 12;
      row = 1 + Math.floor(i / 12);
      if (row > 4) {
        break;
      }
      items.push({
        type: "button",
        layout: col + "," + row + ",1,1",
        label: keys[i],
        action: "interaction:commit",
        data: { action: "kbd:key:" + keys[i] }
      });
    }

    items.push({
      type: "button",
      layout: "0,5,2,1",
      label: "{ico:backspace}",
      key: "red|delete",
      action: "interaction:commit",
      data: { action: "kbd:key:bs" }
    });
    items.push({
      type: "button",
      layout: "2,5,2,1",
      label: "{ico:space-bar}",
      key: "yellow|space",
      action: "interaction:commit",
      data: { action: "kbd:key:space" }
    });
    items.push({
      type: "button",
      layout: "4,5,1,1",
      label: "EN",
      action: "interaction:commit",
      data: { action: "kbd:key:en" }
    });
    items.push({
      type: "button",
      layout: "5,5,1,1",
      label: "RU",
      action: "interaction:commit",
      data: { action: "kbd:key:ru" }
    });
    items.push({
      type: "button",
      layout: "6,5,1,1",
      label: "123",
      action: "interaction:commit",
      data: { action: "kbd:key:num" }
    });
    items.push({
      type: "button",
      layout: "7,5,1,1",
      label: "{ico:clear}",
      action: "interaction:commit",
      data: { action: "kbd:key:clear" }
    });
    items.push({
      type: "button",
      layout: "8,5,2,1",
      label: "Отмена",
      action: "interaction:commit",
      data: { action: "kbd:key:cancel" }
    });
    items.push({
      type: "button",
      layout: "10,5,2,1",
      label: "Готово",
      focus: true,
      key: "green|insert",
      action: "interaction:commit",
      data: { action: "kbd:key:ok" }
    });

    return {
      cache: false,
      reuse: false,
      important: true,
      type: "pages",
      headline: state.title,
      extension: layoutLabel,
      pages: [{ items: items }]
    };
  }

  return {
    LAYOUTS: LAYOUTS,
    begin: begin,
    getState: getState,
    applyKey: applyKey,
    buildPanel: buildPanel,
    buildContent: buildContent,
    displayValue: displayValue
  };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = MSXApp.keyboard;
}
