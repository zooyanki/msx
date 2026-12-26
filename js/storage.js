/******************************************************************************/
/* MSX Movies — settings persistence via TVXServices.storage                */
/******************************************************************************/
var MSXApp = MSXApp || {};

MSXApp.settings = (function () {
  "use strict";

  var u = MSXApp.util;
  var KEYS = MSXApp.KEYS;
  var DEFAULTS = MSXApp.DEFAULTS;

  function store() {
    if (typeof TVXServices !== "undefined" && TVXServices.storage) {
      return TVXServices.storage;
    }
    /* Fallback for local unit-like checks without MSX. */
    if (!MSXApp._memStore) {
      MSXApp._memStore = {};
    }
    return {
      get: function (k, d) {
        return MSXApp._memStore.hasOwnProperty(k) ? MSXApp._memStore[k] : d;
      },
      getFullStr: function (k, d) {
        return this.get(k, d);
      },
      set: function (k, v) {
        MSXApp._memStore[k] = String(v);
      },
      remove: function (k) {
        delete MSXApp._memStore[k];
      },
      clear: function () {
        MSXApp._memStore = {};
      }
    };
  }

  function get(key, fallback) {
    return u.trim(store().getFullStr(key, fallback !== undefined ? fallback : ""));
  }

  function set(key, value) {
    store().set(key, u.str(value));
  }

  function remove(key) {
    store().remove(key);
  }

  function readUrl(key, fallback) {
    var raw = get(key, fallback) || fallback;
    var validated = u.validateHttpUrl(raw);
    return validated.ok ? validated.url : fallback;
  }

  function getAll() {
    return {
      tmdbKey: get(KEYS.TMDB_KEY, ""),
      tmdbApi: readUrl(KEYS.TMDB_API, DEFAULTS.tmdbApi),
      tmdbImg: readUrl(KEYS.TMDB_IMG, DEFAULTS.tmdbImg),
      tmdbLang: get(KEYS.TMDB_LANG, DEFAULTS.tmdbLang) || DEFAULTS.tmdbLang,
      tsUrl: readUrl(KEYS.TS_URL, DEFAULTS.tsUrl),
      jackettUrl: readUrl(KEYS.JACKETT_URL, DEFAULTS.jackettUrl),
      jackettKey: get(KEYS.JACKETT_KEY, ""),
      tsSave: get(KEYS.TS_SAVE, "false") === "true"
    };
  }

  function setField(field, value) {
    var validated;
    value = u.trim(u.str(value));
    switch (field) {
      case "tmdbKey":
        set(KEYS.TMDB_KEY, value);
        return { ok: true };
      case "tmdbApi":
        validated = u.validateHttpUrl(value);
        if (!validated.ok) {
          return validated;
        }
        set(KEYS.TMDB_API, validated.url || DEFAULTS.tmdbApi);
        return { ok: true, url: validated.url };
      case "tmdbImg":
        validated = u.validateHttpUrl(value);
        if (!validated.ok) {
          return validated;
        }
        set(KEYS.TMDB_IMG, validated.url || DEFAULTS.tmdbImg);
        return { ok: true, url: validated.url };
      case "tmdbLang":
        set(KEYS.TMDB_LANG, value || DEFAULTS.tmdbLang);
        return { ok: true };
      case "tsUrl":
        validated = u.validateHttpUrl(value);
        if (!validated.ok) {
          return validated;
        }
        set(KEYS.TS_URL, validated.url);
        return { ok: true, url: validated.url };
      case "jackettUrl":
        validated = u.validateHttpUrl(value);
        if (!validated.ok) {
          return validated;
        }
        set(KEYS.JACKETT_URL, validated.url);
        return { ok: true, url: validated.url };
      case "jackettKey":
        set(KEYS.JACKETT_KEY, value);
        return { ok: true };
      default:
        return { ok: false, error: "Неизвестное поле настроек" };
    }
  }

  function clearAll() {
    remove(KEYS.TMDB_KEY);
    remove(KEYS.TMDB_API);
    remove(KEYS.TMDB_IMG);
    remove(KEYS.TMDB_LANG);
    remove(KEYS.TS_URL);
    remove(KEYS.JACKETT_URL);
    remove(KEYS.JACKETT_KEY);
    remove(KEYS.TS_SAVE);
  }

  function hasTmdbKey() {
    return u.isFullStr(get(KEYS.TMDB_KEY, ""));
  }

  return {
    get: get,
    set: set,
    getAll: getAll,
    setField: setField,
    clearAll: clearAll,
    hasTmdbKey: hasTmdbKey
  };
})();
