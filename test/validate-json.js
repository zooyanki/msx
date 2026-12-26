#!/usr/bin/env node
"use strict";

var fs = require("fs");
var path = require("path");

var root = path.join(__dirname, "..");
var files = ["start.json"];
var failed = 0;

files.forEach(function (rel) {
  var full = path.join(root, rel);
  try {
    var raw = fs.readFileSync(full, "utf8");
    var data = JSON.parse(raw);
    if (rel === "start.json") {
      if (!data.name || !data.version || !data.parameter) {
        throw new Error("start.json missing name/version/parameter");
      }
      if (data.parameter.indexOf("interaction:") < 0) {
        throw new Error("start.json parameter should reference interaction plugin");
      }
    }
    console.log("OK  " + rel);
  } catch (e) {
    failed += 1;
    console.error("FAIL " + rel + ": " + e.message);
  }
});

process.exit(failed ? 1 : 0);
