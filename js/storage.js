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

  function getAll() {
    return {
      tmdbKey: get(KEYS.TMDB_KEY, ""),
      tmdbApi: get(KEYS.TMDB_API, DEFAULTS.tmdbApi) || DEFAULTS.tmdbApi,
      tmdbImg: get(KEYS.TMDB_IMG, DEFAULTS.tmdbImg) || DEFAULTS.tmdbImg,
      tmdbLang: get(KEYS.TMDB_LANG, DEFAULTS.tmdbLang) || DEFAULTS.tmdbLang,
      tsUrl: u.ensureHttpUrl(get(KEYS.TS_URL, DEFAULTS.tsUrl) || DEFAULTS.tsUrl),
      jackettUrl: u.ensureHttpUrl(get(KEYS.JACKETT_URL, DEFAULTS.jackettUrl) || DEFAULTS.jackettUrl),
      jackettKey: get(KEYS.JACKETT_KEY, ""),
      tsSave: get(KEYS.TS_SAVE, "false") === "true"
    };
  }

  function setField(field, value) {
    value = u.trim(u.str(value));
    switch (field) {
      case "tmdbKey":
        set(KEYS.TMDB_KEY, value);
        break;
      case "tmdbApi":
        set(KEYS.TMDB_API, u.ensureHttpUrl(value) || DEFAULTS.tmdbApi);
        break;
      case "tmdbImg":
        set(KEYS.TMDB_IMG, u.ensureHttpUrl(value) || DEFAULTS.tmdbImg);
        break;
      case "tmdbLang":
        set(KEYS.TMDB_LANG, value || DEFAULTS.tmdbLang);
        break;
      case "tsUrl":
        set(KEYS.TS_URL, u.ensureHttpUrl(value));
        break;
      case "jackettUrl":
        set(KEYS.JACKETT_URL, u.ensureHttpUrl(value));
        break;
      case "jackettKey":
        set(KEYS.JACKETT_KEY, value);
        break;
      default:
        return false;
    }
    return true;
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
