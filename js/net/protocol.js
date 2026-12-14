// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// What two online players' games may say to each other, and the strict check
// every incoming message goes through. Only these messages exist:
//   hello  { v }                          - which version of the game (both must match)
//   sel    { group, cursor, step, base, extra, skin } - the sender's select-screen state
//   go     { s, delay, picks, stage }     - host: start fight number s with these picks
//                                           (each with its colour skin) on this stage
//   in     { s, f, b }                    - the sender's buttons for frame f of fight s
//   sum    { s, f, h }                    - a fingerprint of the fight at frame f (sync check)
//   ping / pong { n }                     - measuring the connection's delay
//   bye    {}                             - leaving the room
//   full   {}                             - host: the room already has two players
// Anything else, anything too big, or any value out of range is dropped.
(function (AR) {
  'use strict';

  // 2: animal groups on the select screen. 3: the Wolf, the Flamingo moved, and
  // online fights share the stage and both players' colour skins.
  // 4: rooms with short codes through PeerJS (and the "full" message).
  // 5: floating platforms (the fight rules changed, so older games can't join).
  // 6: the platforms moved, so every animal can reach them, and six animals were
  //    rebalanced (older games can't join).
  // 7: up or down with punch or kick makes an uppercut, high kick, crouch jab or
  //    sweep, hits cause injuries, and four animals were rebalanced (older games cannot join).
  // 8: jump and block are buttons of their own (up and down only aim).
  // 9: the ultimate meter fills more slowly, and ten animals were rebalanced
  //    (older games cannot join).
  // 10: presses are remembered a moment, punches chain into kicks and specials
  //    (combos do less damage the longer they go), throws, knockdowns, and
  //    fourteen animals were rebalanced (older games cannot join).
  // 11: a throw grabs and holds the foe up, then throws them (behind, holding
  //    back), and nine animals were rebalanced (older games cannot join).
  // 12: counter hits, juggles that end after three hits in the air, getting
  //    up quickly or rolling away, and finishers (older games cannot join).
  const VERSION = 12;
  const MAX_LENGTH = 300; // characters; real messages are far smaller
  const MAX_FRAME = 60 * 60 * 60; // an hour of frames
  const MAX_DELAY = 15;

  const int = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
  const animal = (v) => AR.ROSTER.some((a) => a.id === v);
  const skin = (v) => AR.SKIN_IDS.includes(v);
  const STEPS = ['base', 'extra', 'ready'];

  // Each field's check. A message keeps only these fields (nothing else gets through).
  const FIELDS = {
    hello: { v: (v) => v === VERSION },
    sel: {
      group: (v) => int(v, 0, AR.ANIMAL_GROUPS.length - 1),
      cursor: (v) => int(v, 0, AR.MAX_PICKER_TILES - 1),
      step: (v) => STEPS.includes(v),
      base: (v) => v === null || v === 'random' || animal(v),
      extra: (v) => v === null || v === 'random' || animal(v),
      skin,
    },
    go: {
      s: (v) => int(v, 1, 1e6),
      delay: (v) => int(v, 1, MAX_DELAY),
      picks: (v) => Array.isArray(v) && v.length === 2
        && v.every((p) => p && typeof p === 'object' && animal(p.base) && (p.extra === null || animal(p.extra)) && skin(p.skin)),
      stage: (v) => AR.STAGE_IDS.includes(v),
    },
    in: { s: (v) => int(v, 1, 1e6), f: (v) => int(v, 0, MAX_FRAME), b: (v) => int(v, 0, 2 ** AR.BUTTONS.length - 1) },
    sum: { s: (v) => int(v, 1, 1e6), f: (v) => int(v, 0, MAX_FRAME), h: (v) => int(v, 0, 2 ** 32 - 1) },
    ping: { n: (v) => int(v, 0, 1e9) },
    pong: { n: (v) => int(v, 0, 1e9) },
    bye: {},
    full: {},
  };

  // Checks across fields, after each field passed its own.
  const TOGETHER = {
    sel: (m) => m.cursor < AR.groupTiles(m.group), // the cursor is on a tile of that group
  };

  // A plain copy holding only the checked fields (no prototype tricks).
  function clean(t, data) {
    const out = { t };
    for (const [name, ok] of Object.entries(FIELDS[t])) {
      if (!Object.prototype.hasOwnProperty.call(data, name) || !ok(data[name])) return null;
      out[name] = name === 'picks' ? data.picks.map((p) => ({ base: p.base, extra: p.extra, skin: p.skin })) : data[name];
    }
    return !TOGETHER[t] || TOGETHER[t](out) ? out : null;
  }

  AR.net = AR.net || {};
  AR.net.VERSION = VERSION;

  // Text from the other player -> a safe message, or null to ignore it.
  AR.net.parse = function (text) {
    if (typeof text !== 'string' || text.length > MAX_LENGTH) return null;
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      return null;
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
    if (!Object.prototype.hasOwnProperty.call(FIELDS, data.t)) return null;
    return clean(data.t, data);
  };

  AR.net.format = (t, data = {}) => JSON.stringify({ t, ...data });

  // Held buttons <-> one small number (one bit per button), for sending every frame.
  AR.net.toBits = (held) => AR.BUTTONS.reduce((bits, b, i) => (held[b] ? bits | (1 << i) : bits), 0);
  AR.net.fromBits = (bits) => Object.fromEntries(AR.BUTTONS.map((b, i) => [b, Boolean(bits & (1 << i))]));
})(window.AR = window.AR || {});
