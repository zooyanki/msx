#!/usr/bin/env node
"use strict";

/**
 * Lightweight guardrails against accidental ES6+ syntax in plugin JS.
 * Not a full parser — catches common patterns that break old TV browsers.
 */
var fs = require("fs");
var path = require("path");

var dir = path.join(__dirname, "..", "js");
var files = fs.readdirSync(dir).filter(function (f) {
  return /\.js$/.test(f);
});

var patterns = [
  { name: "arrow function", re: /=>/ },
  { name: "let/const", re: /(^|[^A-Za-z0-9_])(let|const)\s/ },
  { name: "class ", re: /(^|[^A-Za-z0-9_])class\s+[A-Za-z]/ },
  { name: "template literal", re: /`/ },
  { name: "spread ...", re: /\.\.\.[A-Za-z_$]/ },
  { name: "for...of", re: /for\s*\(\s*(var|let|const)?\s*\w+\s+of\s+/ },
  { name: "async/await", re: /(^|[^A-Za-z0-9_])(async|await)\s/ },
  { name: "destructuring assign", re: /(^|[^A-Za-z0-9_])(const|let|var)\s*\{[^}]+\}\s*=/ }
];

var failed = 0;

files.forEach(function (file) {
  var full = path.join(dir, file);
  var lines = fs.readFileSync(full, "utf8").split(/\r?\n/);
  lines.forEach(function (line, idx) {
    var trimmed = line.replace(/\/\*.*?\*\//g, "").replace(/\/\/.*$/, "");
    patterns.forEach(function (p) {
      if (p.re.test(trimmed)) {
        failed += 1;
        console.error("FAIL " + file + ":" + (idx + 1) + " [" + p.name + "] " + line.trim());
      }
    });
  });
});

if (!failed) {
  console.log("OK  ES5 guardrails passed for " + files.length + " files");
}
process.exit(failed ? 1 : 0);
