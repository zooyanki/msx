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

test("ensureHttpUrl adds scheme", function () {
  assert.strictEqual(util.ensureHttpUrl("192.168.1.5:8090"), "http://192.168.1.5:8090");
  assert.strictEqual(util.ensureHttpUrl("https://x:1/"), "https://x:1");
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

test("keyboard typing", function () {
  keyboard.begin({ field: "tmdbKey", title: "Key", value: "", secret: true });
  assert.strictEqual(keyboard.applyKey("a"), "edit");
  assert.strictEqual(keyboard.applyKey("b"), "edit");
  assert.strictEqual(keyboard.getState().value, "ab");
  assert.strictEqual(keyboard.applyKey("bs"), "edit");
  assert.strictEqual(keyboard.getState().value, "a");
  assert.strictEqual(keyboard.applyKey("ru"), "layout");
  assert.strictEqual(keyboard.getState().layout, "ru");
  assert.strictEqual(keyboard.applyKey("ok"), "ok");
});

test("jackett caps url", function () {
  var url = jackett.capsUrl("http://192.168.1.10:9117", "ABC");
  assert.ok(url.indexOf("/api/v2.0/indexers/all/results/torznab/api?") >= 0);
  assert.ok(url.indexOf("apikey=ABC") >= 0);
  assert.ok(url.indexOf("t=caps") >= 0);
});

test("no tracker URLs hardcoded in js", function () {
  var dir = path.join(root, "js");
  var banned = ["rutracker", "rutor", "kinozal", "nnm-club", "lostfilm", "torrents.ru"];
  fs.readdirSync(dir).forEach(function (f) {
    if (!/\.js$/.test(f)) return;
    var text = fs.readFileSync(path.join(dir, f), "utf8").toLowerCase();
    banned.forEach(function (b) {
      assert.ok(text.indexOf(b) < 0, f + " contains " + b);
    });
  });
});

test("ui builders produce menu and settings", function () {
  loadScript("js/ui.js");
  var ui = sandbox.MSXApp.ui;
  var menu = ui.mainMenu(false);
  assert.ok(menu.menu.length >= 5);
  assert.strictEqual(menu.menu[0].label, "Популярные");
  var settings = ui.settingsContent({
    tmdbKey: "abcd1234",
    tmdbApi: "https://api.themoviedb.org/3",
    tmdbImg: "https://image.tmdb.org/t/p",
    tsUrl: "http://192.168.1.10:8090",
    jackettUrl: "http://192.168.1.10:9117",
    jackettKey: ""
  });
  assert.ok(settings.pages[0].items.length >= 6);
  var kbd = keyboard.buildContent();
  assert.ok(kbd.pages && kbd.pages[0].items.length > 10);
  assert.ok(settings.pages.length >= 2);
});

if (!process.exitCode) {
  console.log("All " + passed + " tests passed");
}
