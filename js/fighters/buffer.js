// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Input buffer: a punch, kick, special, ultimate or jump pressed a moment too
// early (while the last move is still finishing, while reeling from a hit, or
// in the freeze as a hit lands) is remembered for a few frames and comes out
// as soon as the fighter can act, instead of being lost. Everything follows
// from the buttons alone, so both online games agree.
//   AR.inputBuffer.note(f, input)        every frame, freezes too: remember new presses
//   AR.inputBuffer.snapshot(f) -> before  just before the fighter's frame
//   AR.inputBuffer.with(f, input) -> input  the input with remembered presses added
//   AR.inputBuffer.tick(f, before)        after the fighter's frame: forget what was used, age the rest
//   AR.inputBuffer.clear(f)
(function (AR) {
  'use strict';

  const FRAMES = 8; // how long a press is remembered (frames the fighter moves, counting the one pressed in)
  const BUTTONS = Object.freeze(['light', 'heavy', 'special1', 'special2', 'ultimate', 'jump']);
  AR.BUFFER = Object.freeze({ FRAMES, BUTTONS });

  // How the fighter stood before its frame, to tell whether a remembered press was used.
  const snapshot = (f) => ({ attack: f.attack, action: f.action, state: f.state, airJumpsLeft: f.airJumpsLeft });

  // Something started this frame (an attack, a special, a jump): the buffer was spent.
  const started = (f, was) => (f.attack && f.attack !== was.attack) || (f.action && f.action !== was.action)
    || (f.state === 'takeoff' && was.state !== 'takeoff') || f.airJumpsLeft < was.airJumpsLeft;

  AR.inputBuffer = Object.freeze({
    snapshot,

    note(f, input) {
      for (const b of BUTTONS) if (input.pressed[b]) f.buffered[b] = FRAMES;
    },

    with(f, input) {
      const held = Object.keys(f.buffered);
      if (!held.length) return input;
      const pressed = { ...input.pressed };
      for (const b of held) pressed[b] = true;
      return { held: input.held, pressed };
    },

    tick(f, was) {
      if (started(f, was)) { f.buffered = {}; return; }
      for (const b of Object.keys(f.buffered)) if (--f.buffered[b] <= 0) delete f.buffered[b];
    },

    clear(f) { f.buffered = {}; },
  });
})(window.AR = window.AR || {});
