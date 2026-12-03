// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Lockstep for online fights: both games run the same fight from the same
// buttons. Each game sends its player's buttons `delay` frames ahead; a frame
// is played only once both players' buttons for it have arrived, so both games
// always play exactly the same frames. (If the other player's buttons are late,
// the game waits a moment instead of guessing.)
(function (AR) {
  'use strict';

  const MAX_AHEAD = 600; // ignore buttons claimed for frames this far ahead (bad data)

  // me: this game's player (0 or 1). send(frame, bits): sends our buttons for a frame.
  AR.createLockstep = function ({ me, delay, send }) {
    const buttons = [new Map(), new Map()]; // per player: frame -> bits
    for (let f = 0; f < delay; f++) { buttons[0].set(f, 0); buttons[1].set(f, 0); } // nobody presses anything at first
    let frame = 0;      // the next frame to play
    let nextOwn = delay; // the next frame our buttons are for
    let waited = 0;     // frames spent waiting for the other player

    return {
      get frame() { return frame; },
      get waited() { return waited; },

      // Every tick: record and send our buttons (unless we are already far enough ahead).
      local(bits) {
        if (nextOwn > frame + delay) return;
        buttons[me].set(nextOwn, bits);
        send(nextOwn, bits);
        nextOwn++;
      },

      // The other player's buttons for a frame.
      remote(f, bits) {
        if (f >= frame && f < frame + MAX_AHEAD) buttons[1 - me].set(f, bits);
      },

      // Both players' buttons for the next frame, or null to wait. Moves on a frame.
      next() {
        if (!buttons[0].has(frame) || !buttons[1].has(frame)) {
          waited++;
          return null;
        }
        const both = [buttons[0].get(frame), buttons[1].get(frame)];
        buttons[0].delete(frame);
        buttons[1].delete(frame);
        frame++;
        waited = 0;
        return both;
      },
    };
  };

  // Delay (frames) that hides most of the connection's lag: half the round
  // trip, plus one frame of safety. rttMs: measured round trip in milliseconds.
  AR.lockstepDelay = (rttMs) => AR.math.clamp(Math.ceil(rttMs / 2 / (1000 / 60)) + 1, 2, 12);
})(window.AR = window.AR || {});
