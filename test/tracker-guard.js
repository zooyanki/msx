#!/usr/bin/env node
"use strict";

/**
 * Scan source text for BitTorrent tracker references.
 * Percent-encoding is decoded before matching so `udp%3A%2F%2F…` is caught.
 * Only hosts listed in allowedHosts are tolerated, and only when the match
 * falls inside magnetBlob (the Sintel magnet string, also decoded).
 */

function decodePercentLoose(s) {
  return String(s).replace(/%([0-9A-Fa-f]{2})/g, function (_m, hex) {
    return String.fromCharCode(parseInt(hex, 16));
  });
}

function fullyDecode(s) {
  var prev = String(s);
  var next = decodePercentLoose(prev);
  var i = 0;
  while (next !== prev && i < 4) {
    prev = next;
    next = decodePercentLoose(prev);
    i += 1;
  }
  return next;
}

function hostFromTrackerUrl(raw) {
  var s = fullyDecode(raw).trim();
  var m = s.match(/^(?:udp|http|https|wss):\/\/([^\/:?#\s&"']+)/i);
  if (!m) {
    return "";
  }
  return m[1].toLowerCase().replace(/\.$/, "");
}

/** Host/path heuristics for BitTorrent tracker endpoints (beyond /announce). */
function looksLikeTracker(host, pathAndQuery) {
  var h = String(host || "").toLowerCase();
  var p = String(pathAndQuery || "").toLowerCase();
  if (!h) {
    return false;
  }
  if (/tracker|retracker|openwebtorrent|opentrackr|explodie|coppersurfer|leechers|publictracker|demonii|openbittorrent/i.test(h)) {
    return true;
  }
  if (/^bt\./.test(h) || /(^|\.)t-ru\.org$/.test(h) || /(^|\.)rutracker\./.test(h)) {
    return true;
  }
  if (/\/announce(?:[\/?#]|$)/.test(p)) {
    return true;
  }
  /* Short /ann used by some public trackers (not /annual, /annotation). */
  if (/\/ann(?:[\/?#]|$)/.test(p)) {
    return true;
  }
  return false;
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
  var pathPart;
  var magnetStart;
  var inMagnet;
  var scanText;
  var magnetScan;

  for (i = 0; i < allowedHosts.length; i++) {
    allowed[String(allowedHosts[i]).toLowerCase()] = true;
  }

  /* Decode %XX so encoded udp/http tracker URLs become plain scheme:// forms. */
  scanText = fullyDecode(text);
  magnetScan = magnetBlob ? fullyDecode(magnetBlob) : "";
  magnetStart = magnetScan ? scanText.indexOf(magnetScan) : -1;

  function addHit(h, via, index) {
    h = String(h || "").toLowerCase().replace(/\.$/, "");
    if (!h) {
      return;
    }
    inMagnet = magnetStart >= 0 &&
      index >= magnetStart &&
      index < magnetStart + magnetScan.length;
    if (inMagnet && allowed[h]) {
      return;
    }
    hits.push({ host: h, via: via, index: index, inMagnet: !!inMagnet });
  }

  /* Any udp:// or wss:// URL (typical tracker schemes), plain after decode. */
  re = /(?:udp|wss):\/\/([^\/:?#\s"'<>&]+)/gi;
  while ((m = re.exec(scanText))) {
    addHit(m[1].toLowerCase(), "udp-or-wss", m.index);
  }

  /* http(s):// whose host or path looks like a tracker. */
  re = /https?:\/\/([^\/:?#\s"'<>&]+)([^\s"'<>]*)/gi;
  while ((m = re.exec(scanText))) {
    host = m[1].toLowerCase();
    pathPart = m[2] || "";
    if (looksLikeTracker(host, pathPart)) {
      addHit(host, "http-tracker-like", m.index);
    }
  }

  /* Plain magnet tr= (after decode, values are often already udp://…). */
  re = /[?&]tr=([^&"'<\s]+)/gi;
  while ((m = re.exec(scanText))) {
    host = hostFromTrackerUrl(m[1]);
    if (!host && /^(?:udp|http|https|wss):\/\//i.test(m[1])) {
      host = hostFromTrackerUrl(m[1]);
    }
    if (host) {
      addHit(host, "tr=", m.index);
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
        return;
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
  looksLikeTracker: looksLikeTracker,
  listSourceFiles: listSourceFiles
};
