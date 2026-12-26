#!/usr/bin/env node
"use strict";

/**
 * Scan source text for BitTorrent tracker references.
 * Only hosts listed in allowedHosts are tolerated, and only when the match
 * falls inside magnetBlob (the Sintel magnet string).
 */

function decodeOnce(s) {
  try {
    return decodeURIComponent(String(s));
  } catch (e) {
    return String(s);
  }
}

function fullyDecode(s) {
  var prev = String(s);
  var next = decodeOnce(prev);
  var i = 0;
  while (next !== prev && i < 3) {
    prev = next;
    next = decodeOnce(prev);
    i += 1;
  }
  return next;
}

function hostFromTrackerUrl(raw) {
  var s = fullyDecode(raw).trim();
  var m = s.match(/^(?:udp|http|https|wss):\/\/([^\/:?#\s]+)/i);
  if (!m) {
    return "";
  }
  return m[1].toLowerCase().replace(/\.$/, "");
}

/**
 * @param {string} text
 * @param {{allowedHosts?: string[], magnetBlob?: string}} opts
 * @returns {{ok: boolean, hits: Array<{host:string,via:string,index:number}>}}
 */
function scanSource(text, opts) {
  var options = opts || {};
  var allowedHosts = options.allowedHosts || [];
  var magnetBlob = options.magnetBlob || "";
  var allowed = {};
  var hits = [];
  var i;
  var re;
  var m;
  var host;
  var magnetStart;
  var inMagnet;

  for (i = 0; i < allowedHosts.length; i++) {
    allowed[String(allowedHosts[i]).toLowerCase()] = true;
  }

  magnetStart = magnetBlob ? text.indexOf(magnetBlob) : -1;

  function addHit(h, via, index) {
    h = String(h || "").toLowerCase().replace(/\.$/, "");
    if (!h) {
      return;
    }
    inMagnet = magnetStart >= 0 &&
      index >= magnetStart &&
      index < magnetStart + magnetBlob.length;
    if (inMagnet && allowed[h]) {
      return;
    }
    hits.push({ host: h, via: via, index: index, inMagnet: !!inMagnet });
  }

  /* Any udp:// or wss:// URL (typical tracker schemes). */
  re = /(?:udp|wss):\/\/([^\/:?#\s"'<>]+)/gi;
  while ((m = re.exec(text))) {
    addHit(m[1].toLowerCase(), "udp-or-wss", m.index);
  }

  /* http(s)://…tracker… or …/announce */
  re = /https?:\/\/([^\/:?#\s"'<>]+)([^\s"'<>]*)/gi;
  while ((m = re.exec(text))) {
    host = m[1].toLowerCase();
    if (/tracker/i.test(host) || /\/announce(?:[\/?#]|$)/i.test(m[2] || "")) {
      addHit(host, "http-tracker-or-announce", m.index);
    }
  }

  /* Plain magnet tr= */
  re = /[?&]tr=([^&"'<\s]+)/gi;
  while ((m = re.exec(text))) {
    host = hostFromTrackerUrl(m[1]);
    if (host) {
      addHit(host, "tr=", m.index);
    }
  }

  /* Encoded magnet tr%3D (and tr%3d) */
  re = /tr%3[Dd]([^&"'<\s]+)/gi;
  while ((m = re.exec(text))) {
    host = hostFromTrackerUrl(m[1]);
    if (!host) {
      host = hostFromTrackerUrl(fullyDecode(m[1]));
    }
    if (host) {
      addHit(host, "tr%3D", m.index);
    }
  }

  return { ok: hits.length === 0, hits: hits };
}

function listSourceFiles(root, fs, path) {
  var out = [];
  var skipDirs = {
    ".git": true,
    "node_modules": true,
    ".cursor": true,
    "img": true
  };
  var skipFiles = {
    "package-lock.json": true
  };

  function walk(dir) {
    fs.readdirSync(dir).forEach(function (name) {
      if (name.charAt(0) === "." && name !== ".github") {
        if (name !== ".github") {
          return;
        }
      }
      if (skipDirs[name]) {
        return;
      }
      var full = path.join(dir, name);
      var st = fs.statSync(full);
      if (st.isDirectory()) {
        walk(full);
        return;
      }
      if (skipFiles[name]) {
        return;
      }
      if (/\.(js|json|html|md|yml|yaml|txt)$/i.test(name)) {
        out.push(full);
      }
    });
  }

  walk(root);
  return out;
}

module.exports = {
  scanSource: scanSource,
  hostFromTrackerUrl: hostFromTrackerUrl,
  fullyDecode: fullyDecode,
  listSourceFiles: listSourceFiles
};
