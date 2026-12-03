// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The player's progress, for the Fusion Dex: which fusions they have won a
// match with (and how often), and which have cleared Arcade mode. Kept in the
// browser's own storage on this device only: nothing is sent anywhere. Saved
// data is checked before use: unknown fusions or bad numbers are dropped.
(function (AR) {
  'use strict';

  const KEY = 'anirumble.progress';
  const MAX_COUNT = 999999;

  // A fusion's name in the Dex: "body+fusion" (a Purebred is "pig+pig").
  AR.fusionKey = ({ base, extra = null }) => `${base}+${extra || base}`;

  // The fusion of a body animal and a fusion animal: { key, base, extra } (extra null = Purebred).
  AR.fusionOf = (body, fusion) => ({ key: `${body}+${fusion}`, base: body, extra: body === fusion ? null : fusion });

  // Every fusion, body by body.
  AR.allFusions = () => AR.ROSTER.flatMap((a) => AR.ROSTER.map((b) => AR.fusionOf(a.id, b.id)));

  // A saved { key: count } list, keeping only real fusions with sensible counts.
  function cleanCounts(saved) {
    const out = {};
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return out;
    const keys = new Set(AR.allFusions().map((f) => f.key));
    for (const [key, n] of Object.entries(saved)) {
      if (keys.has(key) && Number.isInteger(n) && n >= 1 && n <= MAX_COUNT) out[key] = n;
    }
    return out;
  }

  // storage: window.localStorage, or null when the browser blocks it (then
  // progress still works for this visit, it just isn't remembered).
  AR.createProgress = function (storage) {
    let data = { wins: {}, clears: {} };
    try {
      const saved = JSON.parse(storage?.getItem(KEY) || '{}');
      data = { wins: cleanCounts(saved?.wins), clears: cleanCounts(saved?.clears) };
    } catch { /* damaged or blocked storage: start fresh */ }

    function save() {
      try {
        storage?.setItem(KEY, JSON.stringify(data));
      } catch { /* storage full or blocked: progress still counts for this visit */ }
    }

    // Adds one to a fusion's count. True when it is the first time.
    function add(list, pick) {
      const key = AR.fusionKey(pick);
      if (!AR.allFusions().some((f) => f.key === key)) return false;
      const first = !list[key];
      list[key] = Math.min(MAX_COUNT, (list[key] || 0) + 1);
      save();
      return first;
    }

    return {
      // A match won with this fusion. True when it is new in the Dex.
      recordWin: (pick) => add(data.wins, pick),
      // Arcade mode cleared with this fusion. True the first time.
      recordClear: (pick) => add(data.clears, pick),
      wins: (key) => data.wins[key] || 0,
      clears: (key) => data.clears[key] || 0,
      // How many different fusions have won a match.
      found: () => Object.keys(data.wins).length,
      total: () => AR.ROSTER.length ** 2,
    };
  };

  // The progress screens share (director.env.progress), or one for this visit
  // only when none was set up (tests, blocked storage).
  AR.progressFor = (env) => (env.progress ||= AR.createProgress(null));
})(window.AR = window.AR || {});
