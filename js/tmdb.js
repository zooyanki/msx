/******************************************************************************/
/* MSX Movies — TMDB URL builders and response mappers (ES5)                */
/******************************************************************************/
var MSXApp = MSXApp || {};

MSXApp.tmdb = (function () {
  "use strict";

  var u = MSXApp.util;

  var LISTS = {
    popular: { path: "/movie/popular", title: "Популярные" },
    now_playing: { path: "/movie/now_playing", title: "Сейчас в кино" },
    top_rated: { path: "/movie/top_rated", title: "Топ рейтинга" }
  };

  function listMeta(kind) {
    return LISTS[kind] || LISTS.popular;
  }

  function buildListUrl(cfg, kind, page) {
    var meta = listMeta(kind);
    var q = u.encodeQuery({
      api_key: cfg.tmdbKey,
      language: cfg.tmdbLang || "ru-RU",
      page: page || 1
    });
    return u.joinUrl(cfg.tmdbApi, meta.path) + "?" + q;
  }

  function buildDetailUrl(cfg, id) {
    var q = u.encodeQuery({
      api_key: cfg.tmdbKey,
      language: cfg.tmdbLang || "ru-RU",
      append_to_response: "external_ids"
    });
    return u.joinUrl(cfg.tmdbApi, "/movie/" + encodeURIComponent(String(id))) + "?" + q;
  }

  function buildValidateUrl(cfg) {
    var q = u.encodeQuery({
      api_key: cfg.tmdbKey,
      language: cfg.tmdbLang || "ru-RU",
      page: 1
    });
    return u.joinUrl(cfg.tmdbApi, "/movie/popular") + "?" + q;
  }

  function mapListItem(cfg, movie) {
    var year = u.yearFromDate(movie.release_date);
    var title = movie.title || movie.original_title || "Без названия";
    return {
      id: movie.id,
      title: title,
      year: year,
      rating: u.formatRating(movie.vote_average),
      overview: movie.overview || "",
      poster: u.posterUrl(cfg.tmdbImg, movie.poster_path, "w342"),
      backdrop: u.backdropUrl(cfg.tmdbImg, movie.backdrop_path, "w780")
    };
  }

  function mapDetail(cfg, movie) {
    var year = u.yearFromDate(movie.release_date);
    var imdb = "";
    if (movie.external_ids && movie.external_ids.imdb_id) {
      imdb = movie.external_ids.imdb_id;
    } else if (movie.imdb_id) {
      imdb = movie.imdb_id;
    }
    return {
      id: movie.id,
      title: movie.title || movie.original_title || "Без названия",
      originalTitle: movie.original_title || "",
      year: year,
      rating: u.formatRating(movie.vote_average),
      votes: movie.vote_count || 0,
      overview: movie.overview || "Описание отсутствует.",
      genres: u.genresLabel(movie.genres),
      runtime: movie.runtime || 0,
      poster: u.posterUrl(cfg.tmdbImg, movie.poster_path, "w500"),
      backdrop: u.backdropUrl(cfg.tmdbImg, movie.backdrop_path, "w1280"),
      imdb: imdb
    };
  }

  function parseJson(raw) {
    if (raw && typeof raw === "object") {
      return raw;
    }
    if (typeof raw === "string") {
      return JSON.parse(raw);
    }
    throw new Error("Пустой ответ TMDB");
  }

  function listKinds() {
    return [
      { id: "popular", title: LISTS.popular.title },
      { id: "now_playing", title: LISTS.now_playing.title },
      { id: "top_rated", title: LISTS.top_rated.title }
    ];
  }

  return {
    LISTS: LISTS,
    listMeta: listMeta,
    listKinds: listKinds,
    buildListUrl: buildListUrl,
    buildDetailUrl: buildDetailUrl,
    buildValidateUrl: buildValidateUrl,
    mapListItem: mapListItem,
    mapDetail: mapDetail,
    parseJson: parseJson
  };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = MSXApp.tmdb;
}
