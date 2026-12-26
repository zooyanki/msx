#!/usr/bin/env node
"use strict";

var fs = require("fs");
var path = require("path");
var vm = require("vm");
var assert = require("assert");

var root = path.join(__dirname, "..");
var sandbox = {
  console: console,
  setTimeout: setTimeout,
  clearTimeout: clearTimeout,
  module: undefined,
  exports: undefined,
  require: undefined
};
sandbox.global = sandbox;
sandbox.globalThis = sandbox;
sandbox.MSXApp = {};

function loadScript(rel) {
  var full = path.join(root, rel);
  var code = fs.readFileSync(full, "utf8");
  vm.runInNewContext(code, sandbox, { filename: rel });
}

loadScript("js/config.js");
loadScript("js/util.js");
loadScript("js/tmdb.js");
loadScript("js/keyboard.js");
loadScript("js/jackett.js");

var util = sandbox.MSXApp.util;
var tmdb = sandbox.MSXApp.tmdb;
var keyboard = sandbox.MSXApp.keyboard;
var jackett = sandbox.MSXApp.jackett;

var passed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log("OK  " + name);
  } catch (e) {
    console.error("FAIL " + name + ": " + e.message);
    process.exitCode = 1;
  }
}

test("joinUrl strips slashes", function () {
  assert.strictEqual(util.joinUrl("http://a/b/", "/c"), "http://a/b/c");
  assert.strictEqual(util.joinUrl("http://a/b", "c"), "http://a/b/c");
});

test("validateHttpUrl rejects garbage", function () {
  assert.strictEqual(util.validateHttpUrl("192.168.1.5:8090").ok, true);
  assert.strictEqual(util.validateHttpUrl("192.168.1.5:8090").url, "http://192.168.1.5:8090");
  assert.strictEqual(util.validateHttpUrl("https://example.com/").ok, true);
  assert.strictEqual(util.validateHttpUrl("http://").ok, false);
  assert.strictEqual(util.validateHttpUrl("http:").ok, false);
  assert.strictEqual(util.validateHttpUrl("not a url").ok, false);
  assert.strictEqual(util.validateHttpUrl("ftp://x").ok, false);
  assert.strictEqual(util.ensureHttpUrl("http://"), "");
  assert.strictEqual(util.ensureHttpUrl("https://nas:1/"), "https://nas:1");
});

test("classifyNetworkError maps 401 to TMDB key", function () {
  var hint = util.classifyNetworkError("HTTP 401", false, "https://api.themoviedb.org/3");
  assert.ok(hint.indexOf("Неверный ключ TMDB") === 0);
});

test("maskSecret", function () {
  assert.strictEqual(util.maskSecret(""), "не задан");
  assert.ok(util.maskSecret("abcdefgh").indexOf("efgh") >= 0);
});

test("yearFromDate / rating", function () {
  assert.strictEqual(util.yearFromDate("2010-09-30"), "2010");
  assert.strictEqual(util.formatRating(7.456), "7.5");
  assert.strictEqual(util.formatRating(0), "—");
});

test("classifyNetworkError hints mixed content", function () {
  var hint = util.classifyNetworkError("failed", true, "http://192.168.0.2:8090/echo");
  assert.ok(hint.indexOf("Mixed content") >= 0);
});

test("pickLargestVideo", function () {
  var best = util.pickLargestVideo([
    { id: 1, path: "a.nfo", length: 999999 },
    { id: 2, path: "movie.mkv", length: 100 },
    { id: 3, path: "movie.mp4", length: 500 }
  ]);
  assert.strictEqual(best.id, 3);
});

test("streamUrl", function () {
  var url = util.streamUrl("http://ts:8090", "HASH", { id: 2, path: "folder/film.mp4" });
  assert.ok(url.indexOf("/stream/film.mp4?") >= 0);
  assert.ok(url.indexOf("link=HASH") >= 0);
  assert.ok(url.indexOf("index=2") >= 0);
  assert.ok(url.indexOf("play") >= 0);
});

test("tmdb list url", function () {
  var url = tmdb.buildListUrl({
    tmdbKey: "KEY",
    tmdbApi: "https://api.themoviedb.org/3",
    tmdbLang: "ru-RU"
  }, "popular", 2);
  assert.ok(url.indexOf("/movie/popular?") >= 0);
  assert.ok(url.indexOf("api_key=KEY") >= 0);
  assert.ok(url.indexOf("page=2") >= 0);
  assert.ok(url.indexOf("language=ru-RU") >= 0);
});

test("tmdb map detail", function () {
  var d = tmdb.mapDetail({ tmdbImg: "https://image.tmdb.org/t/p" }, {
    id: 42,
    title: "Синтел",
    original_title: "Sintel",
    release_date: "2010-09-30",
    vote_average: 7.5,
    overview: "desc",
    genres: [{ name: "Анимация" }],
    poster_path: "/p.jpg",
    backdrop_path: "/b.jpg",
    external_ids: { imdb_id: "tt1636826" },
    runtime: 14
  });
  assert.strictEqual(d.id, 42);
  assert.strictEqual(d.year, "2010");
  assert.strictEqual(d.imdb, "tt1636826");
  assert.ok(d.poster.indexOf("/w500/p.jpg") >= 0);
});

test("keyboard typing keeps focus id and supports shift", function () {
  keyboard.begin({ field: "tmdbKey", title: "Key", value: "", secret: true });
  assert.strictEqual(keyboard.applyKey("char:a"), "edit");
  assert.strictEqual(keyboard.getState().value, "a");
  assert.ok(keyboard.getState().focusId.indexOf("kbd-char-") === 0);
  assert.strictEqual(keyboard.applyKey("shift"), "layout");
  assert.strictEqual(keyboard.applyKey("char:b"), "edit");
  assert.strictEqual(keyboard.getState().value, "aB");
  assert.strictEqual(keyboard.getState().shift, false);
  assert.strictEqual(keyboard.applyKey("caps"), "layout");
  assert.strictEqual(keyboard.applyKey("char:c"), "edit");
  assert.strictEqual(keyboard.getState().value, "aBC");
  var content = keyboard.buildContent();
  var focused = content.pages[0].items.filter(function (it) { return it.focus; });
  assert.strictEqual(focused.length, 1);
  assert.strictEqual(focused[0].id, keyboard.getState().focusId);
  assert.strictEqual(keyboard.applyKey("ok"), "ok");
});

test("jackett caps url", function () {
  var url = jackett.capsUrl("http://192.168.1.10:9117", "ABC");
  assert.ok(url.indexOf("/api/v2.0/indexers/all/results/torznab/api?") >= 0);
  assert.ok(url.indexOf("apikey=ABC") >= 0);
  assert.ok(url.indexOf("t=caps") >= 0);
});

test("no tracker URLs hardcoded except Sintel test magnet", function () {
  var dir = path.join(root, "js");
  var banned = ["rutracker", "rutor", "kinozal", "nnm-club", "lostfilm", "torrents.ru"];
  var allowed = sandbox.MSXApp.SINTEL_MAGNET_ALLOWED_TRACKERS || [];
  var announceRe = /(?:udp|http|https|wss):\/\/([a-z0-9._-]+)(?::\d+)?\/announce/gi;
  var trRe = /[?&]tr=([^&]+)/gi;
  fs.readdirSync(dir).forEach(function (f) {
    if (!/\.js$/.test(f)) return;
    var text = fs.readFileSync(path.join(dir, f), "utf8");
    var lower = text.toLowerCase();
    banned.forEach(function (b) {
      assert.ok(lower.indexOf(b) < 0, f + " contains " + b);
    });
    if (f === "config.js") {
      allowed.forEach(function (host) {
        assert.ok(lower.indexOf(host.toLowerCase()) >= 0, "Sintel magnet missing " + host);
      });
      return;
    }
    var m;
    announceRe.lastIndex = 0;
    while ((m = announceRe.exec(text))) {
      assert.fail(f + " has tracker announce host " + m[1]);
    }
    trRe.lastIndex = 0;
    while ((m = trRe.exec(text))) {
      assert.fail(f + " has magnet tr= tracker param");
    }
  });
});

test("welcome text uses explicit line breaks", function () {
  loadScript("js/ui.js");
  var welcome = sandbox.MSXApp.ui.welcomeContent();
  var text = welcome.pages[0].items[0].text;
  assert.ok(typeof text === "string");
  assert.ok(text.indexOf("{br}") >= 0);
  assert.ok(text.indexOf("themoviedb.org.{br}") >= 0);
  assert.ok(text.indexOf("themoviedb.org.Ключ") < 0);
});

test("ui builders produce menu and settings with language", function () {
  if (!sandbox.MSXApp.ui) {
    loadScript("js/ui.js");
  }
  var ui = sandbox.MSXApp.ui;
  var menu = ui.mainMenu(false);
  assert.ok(menu.menu.length >= 5);
  assert.strictEqual(menu.menu[0].label, "Популярные");
  var settings = ui.settingsContent({
    tmdbKey: "abcd1234",
    tmdbApi: "https://api.themoviedb.org/3",
    tmdbImg: "https://image.tmdb.org/t/p",
    tmdbLang: "ru-RU",
    tsUrl: "http://192.168.1.10:8090",
    jackettUrl: "http://192.168.1.10:9117",
    jackettKey: ""
  });
  assert.ok(settings.pages[0].items.length >= 6);
  var langRow = settings.pages[0].items.filter(function (it) {
    return it.label === "Язык TMDB";
  });
  assert.strictEqual(langRow.length, 1);
  var kbd = keyboard.buildContent();
  assert.ok(kbd.pages && kbd.pages[0].items.length > 10);
  assert.ok(settings.pages.length >= 2);
});

if (!process.exitCode) {
  console.log("All " + passed + " tests passed");
}
