// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Feeds an online fight: turns this player's buttons and the other player's
// (from the network) into both players' inputs, one frame at a time (lockstep).
// Every second both games compare a fingerprint of the fight; if they ever
// differ, the games have drifted apart and the fight is stopped ("out of sync").
(function (AR) {
  'use strict';

  const CHECK_EVERY = 60; // frames between fingerprint checks
  const WAIT_NOTICE = 20; // frames of waiting before telling the player

  // FNV-1a: a quick 32-bit fingerprint of some text.
  function hash(text) {
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
    return h;
  }

  // What both games must agree on: health, positions, states, meters, and
  // which platform each stands on (and whether it is dropping through one).
  AR.fightFingerprint = (fighters) =>
    hash(fighters.map((f) => [f.hp, f.x, f.y, f.vx, f.vy, f.state, f.meter, f.guard, f.platform ?? -1, f.drop ?? 0, f.injury?.has.join('+') ?? ''].join(',')).join('|'));

  // fight: this fight's number (both games count fights the same way).
  AR.createOnlineFeed = function ({ session, fight, delay, fingerprint }) {
    const lock = AR.createLockstep({ me: session.me, delay, send: (f, b) => session.send('in', { s: fight, f, b }) });
    const controllers = [0, 1].map(() => {
      let held = {};
      const c = AR.createController(() => held);
      return (h) => { held = h; return c.poll(); };
    });
    const ours = new Map();
    const theirs = new Map();
    let outOfSync = false;

    function compare(f) {
      if (!ours.has(f) || !theirs.has(f)) return;
      if (ours.get(f) !== theirs.get(f)) outOfSync = true;
      ours.delete(f);
      theirs.delete(f);
    }

    return {
      get waiting() { return lock.waited > WAIT_NOTICE; },
      get outOfSync() { return outOfSync; },

      // localHeld: this player's buttons right now. Returns both players'
      // inputs for the next frame, or null while waiting for the other player.
      next(localHeld) {
        // Takes this fight's messages, and throws away leftovers from earlier fights.
        for (const m of session.take((msg) => (msg.t === 'in' || msg.t === 'sum') && msg.s <= fight)) {
          if (m.s !== fight) continue;
          if (m.t === 'in') lock.remote(m.f, m.b);
          else { theirs.set(m.f, m.h); compare(m.f); }
        }
        lock.local(AR.net.toBits(localHeld));
        const bits = lock.next();
        if (!bits) return null;
        return bits.map((b, i) => controllers[i](AR.net.fromBits(b)));
      },

      // Call after playing a frame: sends and checks the fingerprint now and then.
      played() {
        const f = lock.frame;
        if (f % CHECK_EVERY) return;
        const h = fingerprint();
        ours.set(f, h);
        session.send('sum', { s: fight, f, h });
        compare(f);
      },
    };
  };
})(window.AR = window.AR || {});
