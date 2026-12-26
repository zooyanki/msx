#!/usr/bin/env node
"use strict";

/**
 * Parse plugin JS with acorn at ecmaVersion 5 so old TV browsers stay safe.
 */
var fs = require("fs");
var path = require("path");
var acorn;

try {
  acorn = require("acorn");
} catch (e) {
  console.error("FAIL acorn is required. Run: npm install");
  process.exit(1);
}

var dir = path.join(__dirname, "..", "js");
var files = fs.readdirSync(dir).filter(function (f) {
  return /\.js$/.test(f);
}).sort();

var failed = 0;

files.forEach(function (file) {
  var full = path.join(dir, file);
  var code = fs.readFileSync(full, "utf8");
  try {
    acorn.parse(code, {
      ecmaVersion: 5,
      sourceType: "script",
      locations: true
    });
    console.log("OK  " + file);
  } catch (err) {
    failed += 1;
    console.error("FAIL " + file + ": " + err.message);
  }
});

if (!failed) {
  console.log("OK  acorn ecmaVersion 5 passed for " + files.length + " files");
}
process.exit(failed ? 1 : 0);
