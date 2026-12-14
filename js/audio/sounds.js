// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// What each game event sounds like (recipes for the synth), and the sound
// player. The browser only allows sound after the player presses something,
// so audio starts on the first key press or touch (unlock).
(function (AR) {
  'use strict';

  AR.SOUNDS = Object.freeze({
    swing: (s, e) => s.noise({ dur: e.heavy ? 0.09 : 0.06, vol: 0.07, freq: e.heavy ? 1600 : 2600 }),
    hit(s, e) {
      if (e.result === 'break') { // glass-like shatter
        s.noise({ dur: 0.3, vol: 0.3, freq: 5000 });
        s.tone({ freq: 1200, to: 150, dur: 0.35, type: 'square', vol: 0.12 });
        if (e.ko) s.tone({ freq: 320, to: 40, dur: 0.7, type: 'sawtooth', vol: 0.2, delay: 0.05 });
        return;
      }
      if (e.result === 'counter') { // a clang as the pincers catch it
        s.tone({ freq: 1500, to: 900, dur: 0.12, type: 'square', vol: 0.12 });
        s.noise({ dur: 0.05, vol: 0.12, freq: 5000 });
        return;
      }
      if (e.result === 'block') {
        s.tone({ freq: 900, to: 600, dur: 0.07, type: 'triangle', vol: 0.15 });
        s.noise({ dur: 0.04, vol: 0.1, freq: 4000 });
        return;
      }
      s.noise({ dur: e.heavy ? 0.16 : 0.09, vol: 0.35, freq: e.heavy ? 700 : 1400 });
      if (e.counterHit) s.tone({ freq: 1400, to: 1900, dur: 0.12, type: 'square', vol: 0.08 }); // a bright ping
      s.tone({ freq: e.heavy ? 150 : 230, to: 50, dur: e.heavy ? 0.18 : 0.1, vol: 0.2 });
      if (e.ko) s.tone({ freq: 320, to: 40, dur: 0.7, type: 'sawtooth', vol: 0.2, delay: 0.05 });
    },
    jump: (s) => s.tone({ freq: 260, to: 520, dur: 0.09, type: 'sine', vol: 0.1 }),
    dash: (s) => s.noise({ dur: 0.08, vol: 0.06, freq: 900 }),
    special: (s) => s.tone({ freq: 300, to: 900, dur: 0.16, type: 'sawtooth', vol: 0.1 }),
    throw: (s) => s.noise({ dur: 0.12, vol: 0.1, freq: 1800 }),
    // "FINISH IT!": a low drum roll; the finisher: a rising fanfare, then a big boom as it lands.
    finishIt: (s) => [0, 0.12, 0.24, 0.36].forEach((delay) => s.tone({ freq: 90, to: 60, dur: 0.1, type: 'triangle', vol: 0.18, delay })),
    finisher: (s) => [262, 330, 392, 523].forEach((freq, i) => s.tone({ freq, to: freq * 1.5, dur: 0.3, type: 'sawtooth', vol: 0.07, delay: i * 0.05 })),
    finisherHit: (s) => {
      s.noise({ dur: 0.5, vol: 0.35, freq: 600 });
      s.tone({ freq: 220, to: 30, dur: 0.9, type: 'sawtooth', vol: 0.22 });
    },
    // A grab: a short scuffle as the foe is caught and lifted.
    grab: (s) => {
      s.noise({ dur: 0.1, vol: 0.12, freq: 500 });
      s.tone({ freq: 200, to: 320, dur: 0.14, type: 'triangle', vol: 0.1 });
    },
    ultimate(s) {
      [330, 440, 660].forEach((freq, i) => s.tone({ freq, to: freq * 2, dur: 0.5, type: 'sawtooth', vol: 0.08, delay: i * 0.06 }));
    },
    round: (s) => s.tone({ freq: 440, dur: 0.15, type: 'triangle', vol: 0.15 }),
    fight(s) {
      s.tone({ freq: 660, dur: 0.1, type: 'square', vol: 0.12 });
      s.tone({ freq: 990, dur: 0.25, type: 'square', vol: 0.12, delay: 0.1 });
    },
    roundEnd(s, e) {
      s.tone({ freq: 520, to: 260, dur: 0.4, type: 'triangle', vol: 0.15 });
      if (e.perfect) [784, 988, 1175, 1568].forEach((freq, i) => s.tone({ freq, dur: 0.14, type: 'square', vol: 0.08, delay: 0.45 + i * 0.09 }));
    },
    // An injury: a dull crunch.
    injury: (s) => {
      s.tone({ freq: 180, to: 60, dur: 0.22, type: 'sawtooth', vol: 0.14 });
      s.tone({ freq: 700, to: 300, dur: 0.08, type: 'square', vol: 0.06, delay: 0.03 });
    },
    // Each hit of a combo a little higher.
    combo: (s, e) => s.tone({ freq: 380 + Math.min(e.hits, 12) * 70, dur: 0.08, type: 'square', vol: 0.07 }),
    matchOver(s) {
      [523, 659, 784, 1047].forEach((freq, i) => s.tone({ freq, dur: 0.18, type: 'triangle', vol: 0.13, delay: i * 0.12 }));
    },
    menuMove: (s) => s.tone({ freq: 520, dur: 0.04, vol: 0.06 }),
    menuPick: (s) => s.tone({ freq: 660, to: 1320, dur: 0.1, vol: 0.09 }),
    menuBack: (s) => s.tone({ freq: 500, to: 250, dur: 0.08, vol: 0.08 }),
    pause: (s) => s.tone({ freq: 400, to: 300, dur: 0.1, type: 'triangle', vol: 0.12 }),
  });

  // settings.sound turns it on and off. createContext is swappable for tests.
  AR.createSoundPlayer = function ({ settings, createContext = () => new window.AudioContext() }) {
    let synth = null;
    let ac = null;

    return {
      get ready() { return Boolean(synth); },

      // Call from a key press or touch: browsers block sound before that.
      unlock() {
        if (!ac) {
          try {
            ac = createContext();
            synth = AR.createSynth(ac);
          } catch {
            ac = null; // no Web Audio (very old browser): play silently
            return;
          }
        }
        if (ac.state === 'suspended') ac.resume();
      },

      play(events) {
        if (!synth || !settings.sound) return;
        for (const e of events) AR.SOUNDS[e.type]?.(synth, e);
      },
    };
  };
})(window.AR = window.AR || {});
