// ---- js/core/config.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Game-wide settings. Every file reads these instead of hard-coding numbers.
(function (AR) {
  'use strict';

  // Shown on the title screen. (The full terms are in LICENSE.)
  AR.COPYRIGHT = '© 2026 kenlising. All rights reserved.';

  AR.config = Object.freeze({
    WIDTH: 1280,
    HEIGHT: 720,
    GROUND_Y: 600,          // y position of the arena floor
    WALL_MARGIN: 20,        // gap between fighters and the screen edge
    GRAVITY: 0.9,           // pixels per frame, added to falling speed each frame
    STEP: 1 / 60,           // game logic runs at a fixed 60 updates per second
    MAX_STEPS_PER_FRAME: 5, // safety cap so a slow frame can't freeze the game
    METER_MAX: 100,         // ultimate meter size
    ULT_FREEZE: 45,         // frames the action pauses while an ultimate is announced
    PLAYER_COLORS: Object.freeze(['#ff6b5a', '#5ab4ff']), // player 1 red, player 2 blue
    // Floating platforms, the same on every stage (stages only change their look),
    // so every fight plays the same anywhere. Fighters jump up through them, land
    // on them, walk off their ends, and tap down twice to drop through.
    // y is the top surface. Every fighter, even the slowest, lowest jumper,
    // can jump onto a side one from the floor and hop across from there onto
    // the middle one (tests/platforms.test.js checks every fusion).
    PLATFORMS: Object.freeze([
      Object.freeze({ x1: 150, x2: 400, y: 512 }),
      Object.freeze({ x1: 460, x2: 820, y: 428 }),
      Object.freeze({ x1: 880, x2: 1130, y: 512 }),
    ]),
  });
})(window.AR = window.AR || {});

// ---- js/shared/math.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Small math helpers shared by every system.
(function (AR) {
  'use strict';

  AR.math = Object.freeze({
    clamp: (v, min, max) => Math.max(min, Math.min(max, v)),
    lerp: (a, b, t) => a + (b - a) * t,
    // Do two boxes {x, y, w, h} overlap? Used for hitboxes later.
    overlaps: (a, b) =>
      a.x < b.x + b.w && b.x < a.x + a.w &&
      a.y < b.y + b.h && b.y < a.y + a.h,
    // Is the point (x, y) inside the box {x, y, w, h}? (Taps and clicks.)
    inside: (x, y, r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h,
  });
})(window.AR = window.AR || {});

// ---- js/shared/draw.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Drawing helpers shared by the arena, fighters and UI.
(function (AR) {
  'use strict';

  const FONT = '"Arial Black", Impact, sans-serif';
  const OUTLINE = '#2b0f15';

  // Fill the path drawn by build(ctx), then give it the game's dark outline.
  function shape(ctx, fill, build, lineWidth = 4) {
    ctx.beginPath();
    build(ctx);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
  }

  // A thick outlined line (limbs, tails): dark stroke first, colour on top.
  function stroke(ctx, color, width, build) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const [c, w] of [[OUTLINE, width + 8], [color, width]]) {
      ctx.beginPath();
      build(ctx);
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      ctx.stroke();
    }
  }

  AR.draw = Object.freeze({
    OUTLINE,
    shape,
    stroke,

    circle(ctx, x, y, r, fill) {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    },

    ellipse: (ctx, x, y, rx, ry, fill, rot = 0) =>
      shape(ctx, fill, (c) => c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2)),

    poly: (ctx, points, fill) => shape(ctx, fill, (c) => {
      c.moveTo(points[0][0], points[0][1]);
      for (const [x, y] of points.slice(1)) c.lineTo(x, y);
      c.closePath();
    }),

    line: (ctx, x1, y1, x2, y2, color, width) => stroke(ctx, color, width, (c) => {
      c.moveTo(x1, y1);
      c.lineTo(x2, y2);
    }),

    // A thin line with no outline (whiskers, gill slits).
    hair: (ctx, x1, y1, x2, y2, color, width = 1.6) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    },

    // Dark see-through box with rounded corners, behind menu text.
    panel: (ctx, x, y, w, h, fill = 'rgba(43, 15, 21, 0.72)') =>
      shape(ctx, fill, (c) => c.roundRect(x, y, w, h, 16)),

    // Soft ground shadow that shrinks as the owner rises into the air.
    shadow(ctx, x, groundY, width, height) {
      const s = Math.max(0.4, 1 - height / 400);
      ctx.fillStyle = 'rgba(30, 10, 0, 0.35)';
      ctx.beginPath();
      ctx.ellipse(x, groundY + 4, (width / 2) * s, 10 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    },

    // A fill bar (health, meter, cooldowns). `trail` is a second, lagging
    // ratio drawn behind the fill to show recent damage. `fromRight` mirrors it.
    bar(ctx, x, y, w, h, ratio, { fill, trail = 0, fromRight = false }) {
      const part = (r, color) => {
        const pw = w * Math.max(0, Math.min(1, r));
        ctx.fillStyle = color;
        ctx.fillRect(fromRight ? x + w - pw : x, y, pw, h);
      };
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(x - 4, y - 4, w + 8, h + 8);
      part(1, '#4a2a35');
      part(trail, '#ff5a3c');
      part(ratio, fill);
    },

    // Split text into lines of at most `max` characters, breaking between words.
    wrap(str, max) {
      const lines = [];
      for (const word of str.split(' ')) {
        const last = lines.length - 1;
        if (last >= 0 && (lines[last] + ' ' + word).length <= max) lines[last] += ' ' + word;
        else lines.push(word);
      }
      return lines;
    },

    // A see-through colour over the whole visible screen (js/core/view.js),
    // e.g. to darken the game behind a menu.
    cover(ctx, fill) {
      const v = AR.view;
      ctx.fillStyle = fill;
      ctx.fillRect(-v.x, -v.y, v.w, v.h);
    },

    // Chunky outlined text, the game's lettering style.
    text(ctx, str, x, y, { size = 24, fill = '#ffe9a8', stroke = OUTLINE, align = 'center' } = {}) {
      ctx.font = `900 ${size}px ${FONT}`;
      ctx.textAlign = align;
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(3, size / 9);
      ctx.strokeStyle = stroke;
      ctx.strokeText(str, x, y);
      ctx.fillStyle = fill;
      ctx.fillText(str, x, y);
    },
  });
})(window.AR = window.AR || {});

// ---- js/shared/color.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Colour maths for recolouring (the animals' colour skins): "#rrggbb" to hue,
// saturation and lightness and back. Hue is in degrees (0-360), the others 0-1.
(function (AR) {
  'use strict';

  const clamp01 = (n) => Math.min(1, Math.max(0, n));

  function toHsl(hex) {
    const n = parseInt(hex.slice(1), 16);
    const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    if (max === min) return { h: 0, s: 0, l };
    const d = max - min;
    const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return { h: h * 60, s, l };
  }

  function toHex({ h, s, l }) {
    [s, l] = [clamp01(s), clamp01(l)];
    const k = (n) => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
    return `#${[f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('')}`;
  }

  // Turns hue `from` a share t of the way towards `to`, the short way round.
  function mixHue(from, to, t) {
    const diff = ((to - from + 540) % 360) - 180;
    return (from + diff * t + 360) % 360;
  }

  AR.color = Object.freeze({
    toHsl,
    toHex,
    mixHue,
    // A new "#rrggbb" from change({ h, s, l }) -> { h, s, l }.
    adjust: (hex, change) => toHex(change(toHsl(hex))),
    isHex: (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v),
  });
})(window.AR = window.AR || {});

// ---- js/core/comfort.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Calm effects (Settings): for players who find flashing or shaking
// uncomfortable. Big moments (a knockout, a finisher) then only lightly tint
// the screen instead of flashing it white, and the screen never shakes.
// Only the drawing changes, never the fight, so online games still agree.
// Starts on for devices set to "reduce motion".
//   AR.comfort.calm            set from the settings (js/main.js)
//   AR.comfort.flash(alpha) -> the screen-flash strength to draw
//   AR.comfort.shake(pixels) -> the screen shake to draw
(function (AR) {
  'use strict';

  const CALM_FLASH = 0.25; // a calm flash is a quarter as strong

  AR.comfort = {
    calm: false,
    flash(alpha) { return this.calm ? alpha * CALM_FLASH : alpha; },
    shake(pixels) { return this.calm ? 0 : pixels; },
  };

  // The device asks for less motion (a system setting).
  AR.prefersCalm = () => Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
})(window.AR = window.AR || {});

// ---- js/core/view.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The visible area. The game itself is always 1280x720, but screens come in
// other shapes (most phones are wider, tablets are taller). Instead of black
// bars, the view grows to the screen's shape and the extra room shows more
// background. In game coordinates the view runs from (-x, -y) to (W + x, H + y).
(function (AR) {
  'use strict';

  const { WIDTH: W, HEIGHT: H } = AR.config;
  const WIDEST = 2.4;   // wider screens than this get thin bars (beyond any phone)
  const TALLEST = 4 / 3; // taller screens than this (phones held upright) too

  AR.VIEW_LIMITS = Object.freeze({ WIDEST, TALLEST });

  // The current view, shared by drawing and touch. Starts as exactly the game.
  AR.view = { x: 0, y: 0, w: W, h: H };

  // Fit the view to a screen of width x height (any units). Changes AR.view in
  // place and returns it.
  AR.fitView = function (width, height, view = AR.view) {
    const shape = Math.min(WIDEST, Math.max(TALLEST, width / height || W / H));
    const even = (n) => Math.round(n / 2) * 2; // whole pixels on both sides
    const w = shape >= W / H ? even(H * shape) : W;
    const h = shape >= W / H ? H : even(W / shape);
    return Object.assign(view, { x: (w - W) / 2, y: (h - H) / 2, w, h });
  };
})(window.AR = window.AR || {});

// ---- js/core/loop.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Fixed-timestep game loop: logic always advances in exact 1/60 s steps,
// so moves take the same number of frames on fast and slow devices.
(function (AR) {
  'use strict';

  AR.createLoop = function ({
    update,
    render,
    step = AR.config.STEP,
    maxSteps = AR.config.MAX_STEPS_PER_FRAME,
    schedule = (fn) => window.requestAnimationFrame(fn),
  }) {
    let acc = 0;
    let last = null;
    let running = false;

    // Advance to time t (ms). Returns how many logic steps ran.
    function frame(t) {
      if (last === null) last = t;
      // Cap the catch-up time: after a lag spike or a hidden tab we skip ahead
      // instead of running hundreds of steps at once (which looks like a freeze).
      acc += AR.math.clamp((t - last) / 1000, 0, step * maxSteps);
      last = t;
      let steps = 0;
      while (acc >= step && steps < maxSteps) {
        update(step);
        acc -= step;
        steps++;
      }
      render();
      return steps;
    }

    function tick(t) {
      if (!running) return;
      frame(t);
      schedule(tick);
    }

    return {
      frame,
      start() {
        if (running) return;
        running = true;
        last = null;
        schedule(tick);
      },
      stop() { running = false; },
      get running() { return running; },
    };
  };
})(window.AR = window.AR || {});

// ---- js/core/events.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// A queue of things that just happened ("hit", "jump", "ko", "menuPick"...).
// Game code emits them; sound reads them once per frame. This keeps sound code
// out of the game rules: the rules only say what happened, not how it sounds.
// While `quiet` (online, replaying frames after a late button arrived:
// js/net/rollback.js) nothing is queued, so nothing sounds twice.
(function (AR) {
  'use strict';

  const MAX_QUEUED = 200; // if nobody is listening (tests), old events are dropped

  AR.createEvents = function () {
    const queue = [];
    let quiet = false;
    return {
      get quiet() { return quiet; },
      set quiet(on) { quiet = Boolean(on); },
      emit(type, data = {}) {
        if (quiet) return;
        queue.push({ ...data, type });
        if (queue.length > MAX_QUEUED) queue.shift();
      },
      drain: () => queue.splice(0), // take everything queued so far
    };
  };
})(window.AR = window.AR || {});

// ---- js/audio/synth.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// A tiny synthesizer: every sound in the game is made from beeps (tones) and
// hiss (noise) with the browser's Web Audio, so there are no sound files to
// download and nothing is fetched from anywhere.
(function (AR) {
  'use strict';

  const SILENT = 0.0001; // fades go to almost-zero (exponential ramps cannot reach 0)

  AR.createSynth = function (ac, volume = 0.5) {
    const master = ac.createGain();
    master.gain.value = volume;
    master.connect(ac.destination);

    // One second of white noise, made once and reused for every hiss.
    const noiseBuffer = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    // Fade `gain` from vol to silence over dur seconds, starting at t.
    function envelope(t, vol, dur) {
      const gain = ac.createGain();
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(SILENT, t + dur);
      gain.connect(master);
      return gain;
    }

    return {
      // How loud everything is (0 to 1).
      setVolume(v) { if (master.gain.value !== v) master.gain.value = v; },

      // A beep that slides from freq to `to` (Hz). type: sine, square, triangle, sawtooth.
      tone({ freq, to = freq, dur = 0.1, type = 'square', vol = 0.2, delay = 0 }) {
        const t = ac.currentTime + delay;
        const osc = ac.createOscillator();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t);
        osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + dur);
        osc.connect(envelope(t, vol, dur));
        osc.start(t);
        osc.stop(t + dur + 0.02);
      },

      // A burst of hiss, filtered around freq: low = thud, high = swish.
      noise({ dur = 0.1, vol = 0.2, freq = 1200, delay = 0 }) {
        const t = ac.currentTime + delay;
        const src = ac.createBufferSource();
        src.buffer = noiseBuffer;
        const filter = ac.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = freq;
        src.connect(filter);
        filter.connect(envelope(t, vol, dur));
        src.start(t);
        src.stop(t + dur + 0.02);
      },
    };
  };
})(window.AR = window.AR || {});

// ---- js/audio/music.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Music: short looping tunes played by the browser's Web Audio from the notes
// below (no music files to download, nothing fetched). A calm tune in the
// menus and a driving one in fights. Notes are scheduled a moment ahead each
// frame, so they stay in time even when a frame comes late.
//   AR.MUSIC[name] -> { bpm, chords, ... } the tunes
//   AR.createMusic(ac) -> { play(name or null), volume(v), tick() }
(function (AR) {
  'use strict';

  const AHEAD = 0.15;    // seconds of notes scheduled ahead
  const SILENT = 0.0001;
  const STEPS = 16;      // sixteenth notes in a bar

  // chords: one per bar, as note numbers (60 = middle C). The tune loops through them.
  AR.MUSIC = Object.freeze({
    menu: Object.freeze({
      bpm: 96,
      chords: [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]], // C, Am, F, G
      bass: { every: 8, type: 'triangle', vol: 0.16 },
      arp: { every: 2, type: 'triangle', vol: 0.05, up: 12 },
      pad: { type: 'sine', vol: 0.025 },
      drums: { kick: [0], snare: [], hat: [4, 12], vol: 0.5 },
    }),
    fight: Object.freeze({
      bpm: 138,
      chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], // Am, F, C, G
      bass: { every: 2, type: 'sawtooth', vol: 0.07 },
      arp: { every: 1, type: 'square', vol: 0.025, up: 12 },
      pad: null,
      drums: { kick: [0, 8, 10], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14], vol: 1 },
    }),
  });

  const hz = (note) => 440 * 2 ** ((note - 69) / 12);

  AR.createMusic = function (ac) {
    const out = ac.createGain();
    out.gain.value = 0;
    out.connect(ac.destination);
    const hiss = ac.createBuffer(1, ac.sampleRate / 4, ac.sampleRate);
    const data = hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    let tune = null;
    let step = 0;
    let next = 0; // when the next step plays (audio clock, seconds)

    function note(freq, t, dur, type, vol, to = freq) {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (to !== freq) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(SILENT, t + dur);
      osc.connect(gain).connect(out);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }

    function noise(t, dur, freq, vol) {
      const src = ac.createBufferSource();
      src.buffer = hiss;
      const filter = ac.createBiquadFilter();
      filter.type = freq > 4000 ? 'highpass' : 'bandpass';
      filter.frequency.value = freq;
      const gain = ac.createGain();
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(SILENT, t + dur);
      src.connect(filter).connect(gain).connect(out);
      src.start(t);
      src.stop(t + dur + 0.02);
    }

    // Everything that plays on this sixteenth note.
    function playStep(t, s, len) {
      const bar = Math.floor(s / STEPS) % tune.chords.length;
      const pos = s % STEPS;
      const chord = tune.chords[bar];
      const { bass, arp, pad, drums } = tune;
      if (pos % bass.every === 0) note(hz(chord[0] - 24), t, len * bass.every * 0.9, bass.type, bass.vol);
      if (pos % arp.every === 0) {
        const k = Math.floor(pos / arp.every);
        const order = bar % 2 ? [2, 1, 0, 1] : [0, 1, 2, 1]; // up, then down the next bar
        note(hz(chord[order[k % 4]] + arp.up), t, len * arp.every * 0.8, arp.type, arp.vol);
      }
      if (pad && pos === 0) for (const n of chord) note(hz(n), t, len * STEPS, pad.type, pad.vol);
      if (drums.kick.includes(pos)) note(110, t, 0.14, 'sine', 0.3 * drums.vol, 40);
      if (drums.snare.includes(pos)) noise(t, 0.12, 1800, 0.12 * drums.vol);
      if (drums.hat.includes(pos)) noise(t, 0.03, 7000, 0.05 * drums.vol);
    }

    return {
      get playing() { return tune ? Object.keys(AR.MUSIC).find((k) => AR.MUSIC[k] === tune) : null; },

      // Switches tune (null: stop). The same tune again carries on.
      play(name) {
        const wanted = name ? AR.MUSIC[name] : null;
        if (wanted === tune) return;
        tune = wanted;
        step = 0;
        next = ac.currentTime + 0.05;
      },

      // 0 (silent) to 1, eased so it never clicks.
      volume(v) { out.gain.setTargetAtTime(v, ac.currentTime, 0.08); },

      // Every frame: schedules the notes due soon.
      tick() {
        if (!tune) return;
        const len = 60 / tune.bpm / 4;
        if (next < ac.currentTime - AHEAD) next = ac.currentTime + 0.05; // back from a hidden tab: carry on from now
        while (next < ac.currentTime + AHEAD) {
          playStep(next, step++, len);
          next += len;
        }
      },
    };
  };
})(window.AR = window.AR || {});

// ---- js/audio/sounds.js ----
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

  // How loud sound effects and music are at full volume (Settings sets settings.volume, 0 to 1).
  const LEVELS = Object.freeze({ effects: 0.65, music: 0.3 });
  AR.SOUND_LEVELS = LEVELS;

  // settings.sound turns it on and off, settings.volume sets how loud, settings.music
  // turns the music on and off. createContext is swappable for tests.
  AR.createSoundPlayer = function ({ settings, createContext = () => new window.AudioContext() }) {
    let synth = null;
    let music = null;
    let ac = null;

    return {
      get ready() { return Boolean(synth); },

      // Call from a key press or touch: browsers block sound before that.
      unlock() {
        if (!ac) {
          try {
            ac = createContext();
            synth = AR.createSynth(ac);
            music = AR.createMusic(ac);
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

      // Every frame: sets how loud things are and keeps the tune going
      // (tune: a name from AR.MUSIC, or null for none).
      update(tune) {
        if (!synth) return;
        const v = settings.sound ? settings.volume ?? 1 : 0;
        synth.setVolume(LEVELS.effects * v);
        const on = settings.sound && settings.music !== false;
        music.volume(on ? LEVELS.music * v : 0);
        music.play(on ? tune : null);
        music.tick();
      },
    };
  };
})(window.AR = window.AR || {});

// ---- js/audio/announcer.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The announcer: a deep voice calling the fight ("Round one!", "Fight!",
// "K.O.!", "Finish it!", "Pig wins!"), spoken by the browser's own built-in
// speech (free, no sound files). Only a voice that runs on this device is
// used, never an online one, so nothing said leaves the device; with none
// (or sound off) it stays quiet.
//   AR.announcerLine(event) -> what to say for a game event, or null
//   AR.createAnnouncer({ settings, speech, Utterance }) -> { play(events) }
(function (AR) {
  'use strict';

  const VOICE = Object.freeze({ pitch: 0.55, rate: 0.95, volume: 1 });
  const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five'];

  AR.announcerLine = function (e) {
    switch (e.type) {
      case 'round': return e.final && e.round > 1 ? 'Final round!' : `Round ${NUMBERS[e.round] || e.round}!`;
      case 'fight': return 'Fight!';
      case 'roundEnd': return e.reason === 'KO' ? (e.perfect ? 'K.O.! Perfect!' : 'K.O.!') : 'Time!';
      case 'finishIt': return 'Finish it!';
      case 'finisher': return `${e.name}!`;
      case 'matchOver': return e.name ? `${e.name} wins!` : 'Draw!';
      default: return null;
    }
  };

  // speech / Utterance: the browser's speech (tests pass fakes).
  AR.createAnnouncer = function ({ settings, speech = globalThis.speechSynthesis, Utterance = globalThis.SpeechSynthesisUtterance }) {
    // An English voice that runs on this device (never one that sends the words online).
    const voice = () => {
      const local = (speech.getVoices?.() || []).filter((v) => v.localService);
      return local.find((v) => /^en/i.test(v.lang)) || null;
    };

    function say(text) {
      if (!speech || !Utterance) return;
      const v = voice();
      if (!v) return;
      const u = new Utterance(text);
      Object.assign(u, VOICE, { voice: v, lang: v.lang, volume: VOICE.volume * (settings.volume ?? 1) });
      speech.cancel(); // a new call cuts off the last one, so it never falls behind the fight
      speech.speak(u);
    }

    return {
      play(events) {
        if (!settings.sound) return;
        for (const e of events) {
          const line = AR.announcerLine(e);
          if (line) say(line);
        }
      },
    };
  };
})(window.AR = window.AR || {});

// ---- js/input/bindings.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Which keyboard keys control the player. Each action can have several keys:
// moving works with W A S D or the arrow keys. Two sets:
//   AR.BINDINGS       - side-on fights: W / up jumps and aims up, S / down blocks and aims low
//   AR.ROAM_BINDINGS  - first and third person: W / S walk forward and back, A / D step round the foe,
//                       so jumping and blocking get keys of their own (Space, V)
// Space jumps and V blocks in both, so one habit works everywhere.
// The attack, jump and block keys can be changed in Settings (AR.useKeys);
// moving stays on W A S D and the arrows.
(function (AR) {
  'use strict';

  // The last key of each action is the one shown on screen.
  AR.BINDINGS = Object.freeze({
    left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'],
    jump: ['ArrowUp', 'KeyW', 'Space'], block: ['KeyV', 'ArrowDown', 'KeyS'],
    light: ['KeyF'], heavy: ['KeyG'], special1: ['KeyR'], special2: ['KeyT'], ultimate: ['KeyH'],
  });
  AR.ROAM_BINDINGS = Object.freeze({
    ...AR.BINDINGS, jump: ['Space'], block: ['KeyV'],
  });

  // The keys that can be changed, and their usual key.
  AR.REMAPPABLE = Object.freeze({ light: 'KeyF', heavy: 'KeyG', special1: 'KeyR', special2: 'KeyT', ultimate: 'KeyH', jump: 'Space', block: 'KeyV' });
  // Keys that can't be given to an action: moving, and Esc (back), M (sound), ` (hitboxes), Tab.
  const RESERVED = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyW', 'KeyA', 'KeyS', 'KeyD',
    'Escape', 'KeyM', 'Backquote', 'Tab', 'MetaLeft', 'MetaRight', 'ContextMenu']);
  AR.keyAllowed = (code) => typeof code === 'string' && /^[A-Za-z0-9]{2,20}$/.test(code) && !RESERVED.has(code);

  let custom = {}; // action -> key, for the changed ones (from Settings)
  const built = new Map(); // scheme -> its key set with the changes made

  // The changed keys to use from now on ({} for the usual ones).
  AR.useKeys = (keys = {}) => {
    custom = Object.fromEntries(Object.entries(keys).filter(([a, code]) => AR.REMAPPABLE[a] && AR.keyAllowed(code)));
    built.clear();
  };
  AR.keyOf = (action) => custom[action] || AR.REMAPPABLE[action]; // an action's (changeable) key now

  // keys with every changed action's usual key swapped for its new one.
  function withChanges(keys) {
    const swap = new Map(Object.entries(custom).map(([a, code]) => [AR.REMAPPABLE[a], code]));
    if (!swap.size) return keys;
    return Object.freeze(Object.fromEntries(Object.entries(keys).map(([action, codes]) =>
      [action, codes.map((c) => (AR.REMAPPABLE[action] === c ? swap.get(c) || c : c))])));
  }

  // The key set for a control scheme ('roam': first or third person; anything else: side-on).
  AR.bindingsFor = (scheme) => {
    const id = scheme === 'roam' ? 'roam' : 'side';
    if (!built.has(id)) built.set(id, withChanges(id === 'roam' ? AR.ROAM_BINDINGS : AR.BINDINGS));
    return built.get(id);
  };

  // Gives an action a new key; an action that had that key gets this one's old key
  // (so nothing is left without a key). Returns the new changes (usual keys left out).
  AR.remapKey = (keys, action, code) => {
    const now = { ...AR.REMAPPABLE, ...keys };
    const other = Object.keys(now).find((a) => a !== action && now[a] === code);
    if (other) now[other] = now[action];
    now[action] = code;
    return Object.fromEntries(Object.entries(now).filter(([a, c]) => c !== AR.REMAPPABLE[a]));
  };

  const NAMES = Object.freeze({ Space: 'SPACE', ArrowUp: 'UP', ArrowDown: 'DOWN', ArrowLeft: 'LEFT', ArrowRight: 'RIGHT',
    ShiftLeft: 'L-SHIFT', ShiftRight: 'R-SHIFT', ControlLeft: 'L-CTRL', ControlRight: 'R-CTRL', AltLeft: 'L-ALT', AltRight: 'R-ALT',
    Enter: 'ENTER', Backspace: 'BKSP', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/',
    BracketLeft: '[', BracketRight: ']', Backslash: '\\', Minus: '-', Equal: '=' });
  // How a key is written on screen, e.g. 'KeyR' -> 'R', 'Digit4' -> '4', 'Numpad4' -> 'NUM 4'.
  AR.codeName = (code) => NAMES[code] || code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'NUM ').toUpperCase();
  // What the screen names buttons by: 'keys', or a game controller's buttons
  // ('pad' in fights, 'padMenu' in menus), whichever was used last (set by js/main.js).
  AR.labelStyle = 'keys';
  // The key (or controller button) shown on screen for an action.
  AR.keyLabel = (action, scheme) => {
    const pad = AR.labelStyle === 'pad' ? AR.PAD_LABELS : AR.labelStyle === 'padMenu' ? AR.PAD_MENU_LABELS : null;
    return pad?.[action] || AR.codeName(AR.bindingsFor(scheme)[action].at(-1));
  };

  // Every key the game uses now, so the page can stop arrows/space from scrolling.
  AR.allBoundKeys = () => new Set([...Object.values(AR.bindingsFor('side')), ...Object.values(AR.bindingsFor('roam'))].flat());
})(window.AR = window.AR || {});

// ---- js/input/keyboard.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Tracks which keys are down. Only key codes are kept, nothing is stored or sent.
(function (AR) {
  'use strict';

  // True while the player is typing in a text box (the online room codes):
  // then keys are text, not game buttons.
  AR.isTyping = (e) => /^(INPUT|TEXTAREA)$/.test(e.target?.tagName || '');

  // preventKeys: keys that must not scroll the page (a set, or a function giving the set now).
  AR.createKeyboard = function (target = window, preventKeys = new Set()) {
    const blocked = typeof preventKeys === 'function' ? preventKeys : () => preventKeys;
    const down = new Set();
    // Keys tapped since the last logic step: a very quick tap still counts.
    const tapped = new Set();

    target.addEventListener('keydown', (e) => {
      if (AR.isTyping(e)) return;
      if (blocked().has(e.code)) e.preventDefault();
      if (e.repeat) return;
      down.add(e.code);
      tapped.add(e.code);
    });
    target.addEventListener('keyup', (e) => down.delete(e.code));
    // Switching windows mid-press would otherwise leave a key "stuck" down.
    target.addEventListener('blur', () => { down.clear(); tapped.clear(); });

    return {
      isDown: (code) => down.has(code) || tapped.has(code),
      endStep: () => tapped.clear(),
    };
  };
})(window.AR = window.AR || {});

// ---- js/input/gamepad.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Game controllers (Xbox, PlayStation, Switch and most others), read with the
// browser's own Gamepad API: nothing to install, nothing sent anywhere.
// Buttons by place, in the browser's "standard" layout (names as on an Xbox pad):
//   X punch   Y kick   B special 1   RB special 2   RT ultimate   A jump   LB / LT block
//   D-pad or left stick: move (side-on, up also jumps and down also blocks, as W and S do)
//   Start or View/Select: pause and back (as Esc)
// In menus A chooses (as punch) and B goes back (as kick), as on a console, and LB is special 1.
//   AR.createGamepad({ getPads }) -> { read(how) -> held, takeMenu() -> bool, get active }
//   AR.PAD_LABELS[action], AR.PAD_MENU_LABELS[action] -> the button's name on screen
(function (AR) {
  'use strict';

  const B = Object.freeze({ a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, view: 8, start: 9, up: 12, down: 13, left: 14, right: 15 });
  const FIGHT = Object.freeze({ light: [B.x], heavy: [B.y], special1: [B.b], special2: [B.rb], ultimate: [B.rt], jump: [B.a], block: [B.lb, B.lt] });
  const MENU = Object.freeze({ ...FIGHT, light: [B.x, B.a], heavy: [B.y, B.b], jump: [], special1: [B.lb], block: [] });
  const DEAD = 0.5;      // how far the stick must lean to count
  const PRESSED = 0.5;   // how far a trigger must be squeezed
  AR.PAD_LABELS = Object.freeze({ light: 'X', heavy: 'Y', special1: 'B', special2: 'RB', ultimate: 'RT', jump: 'A', block: 'LB' });
  AR.PAD_MENU_LABELS = Object.freeze({ ...AR.PAD_LABELS, light: 'A', heavy: 'B', special1: 'LB' });

  const down = (pad, i) => {
    const b = pad.buttons[i];
    return Boolean(b && (b.pressed || b.value > PRESSED));
  };

  // getPads: the browser's list of connected pads (tests pass fakes).
  AR.createGamepad = function ({ getPads = () => globalThis.navigator?.getGamepads?.() || [] } = {}) {
    let active = false;  // a pad was used last (so the screen shows its buttons)
    let menuWas = false;

    const pads = () => Array.from(getPads() || []).filter((p) => p && p.connected !== false);

    return {
      get active() { return active; },
      // A key or touch was used: show those instead.
      set active(on) { active = on; },

      // how: { menus: true in menus, roam: true in first and third person }. -> { button: true } held now.
      read({ menus = false, roam = false } = {}) {
        const held = {};
        const map = menus ? MENU : FIGHT;
        for (const pad of pads()) {
          const [sx = 0, sy = 0] = pad.axes;
          const dirs = {
            left: down(pad, B.left) || sx < -DEAD, right: down(pad, B.right) || sx > DEAD,
            up: down(pad, B.up) || sy < -DEAD, down: down(pad, B.down) || sy > DEAD,
          };
          for (const [d, on] of Object.entries(dirs)) if (on) held[d] = true;
          for (const [action, list] of Object.entries(map)) if (list.some((i) => down(pad, i))) held[action] = true;
          if (!menus && !roam) { // side-on: up jumps and down blocks too, as on the keyboard
            if (dirs.up) held.jump = true;
            if (dirs.down) held.block = true;
          }
        }
        if (Object.keys(held).length) active = true;
        return held;
      },

      // Start or View/Select was just pressed (pause, or back a screen).
      takeMenu() {
        const now = pads().some((p) => down(p, B.start) || down(p, B.view));
        const pressed = now && !menuWas;
        menuWas = now;
        if (pressed) active = true;
        return pressed;
      },
    };
  };
})(window.AR = window.AR || {});

// ---- js/input/controller.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// One input format for every source (keyboard, CPU, touch):
//   held.X    - button X is down right now
//   pressed.X - button X went down this step (for jumps, attacks)
(function (AR) {
  'use strict';

  // up and down only aim (and steer menus); jump and block are buttons of their own.
  AR.BUTTONS = Object.freeze(['left', 'right', 'up', 'down', 'light', 'heavy', 'special1', 'special2', 'ultimate', 'jump', 'block']);

  // "Nobody is pressing anything", used while fighters are frozen (intros, KO).
  AR.NO_INPUT = Object.freeze({ held: Object.freeze({}), pressed: Object.freeze({}) });

  // readHeld() returns { button: true/false } for the current moment.
  AR.createController = function (readHeld) {
    let prev = {};
    return {
      poll() {
        const held = readHeld();
        const pressed = {};
        for (const b of AR.BUTTONS) pressed[b] = Boolean(held[b] && !prev[b]);
        prev = held;
        return { held, pressed };
      },
    };
  };

  // First and third person: the stick (or W / S) walks forward, towards the foe, and back;
  // left and right (A / D) step round the foe (js/render3d/roam-3d.js turns the
  // world for it: the fight itself stays on its line). Forward or back held as a
  // punch or kick starts aims it, high or low, as up and down do side-on.
  // Returns { input: what the fight rules get, strafe: -1 left, 1 right, 0 }.
  AR.roamInput = function (input, facing) {
    const { held, pressed } = input;
    const striking = pressed.light || pressed.heavy;
    const ahead = facing >= 0 ? 'right' : 'left';
    const behind = facing >= 0 ? 'left' : 'right';
    const move = (b) => ({ ...b, [ahead]: Boolean(b.up) && !striking, [behind]: Boolean(b.down) && !striking,
      up: striking && Boolean(b.up), down: striking && Boolean(b.down) });
    return {
      input: { held: move(held), pressed: move(pressed) },
      strafe: (held.right ? 1 : 0) - (held.left ? 1 : 0),
    };
  };

  // binding: a key set (js/input/bindings.js), or a function giving the one in use now.
  AR.keyboardSource = (keyboard, binding) => () => {
    const keys = typeof binding === 'function' ? binding() : binding;
    return Object.fromEntries(AR.BUTTONS.map((b) => [b, keys[b].some(keyboard.isDown)]));
  };

  // One player using several sources at once (keyboard and touch): a button
  // counts as held if any source holds it.
  AR.combineSources = (...sources) => () => {
    const held = {};
    for (const read of sources) for (const [b, on] of Object.entries(read())) if (on) held[b] = true;
    return held;
  };
})(window.AR = window.AR || {});

// ---- js/input/touch-layout.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Where the on-screen touch controls sit, in game coordinates (1280x720).
// Shared by the touch input (what a finger is on) and the touch view (drawing).
// On wider or taller screens (js/core/view.js) they move with the screen's
// edges: the stick stays in the bottom-left corner, the buttons bottom-right.
(function (AR) {
  'use strict';

  const HIT_SLACK = 1.2; // fingers are imprecise: accept touches a bit outside each circle

  AR.TOUCH_LAYOUT = Object.freeze({
    stick: Object.freeze({ x: 165, y: 560, r: 120, dead: 28 }),
    buttons: Object.freeze([
      Object.freeze({ id: 'light', label: 'PUNCH', x: 995, y: 630, r: 58 }),
      Object.freeze({ id: 'heavy', label: 'KICK', x: 1130, y: 630, r: 58 }),
      Object.freeze({ id: 'special1', label: 'SP 1', x: 995, y: 500, r: 48 }),
      Object.freeze({ id: 'special2', label: 'SP 2', x: 1130, y: 500, r: 48 }),
      Object.freeze({ id: 'ultimate', label: 'ULT', x: 1228, y: 565, r: 44 }),
      Object.freeze({ id: 'jump', label: 'JUMP', x: 866, y: 512, r: 50 }),
      Object.freeze({ id: 'block', label: 'BLOCK', x: 862, y: 640, r: 50 }),
    ]),
    back: Object.freeze({ id: 'back', label: 'BACK', x: 640, y: 676, r: 34 }),
  });

  // The layout for a view: every control keeps its distance from the bottom
  // edge, and from the left edge (stick) or right edge (buttons).
  let fitted = null;
  AR.touchLayout = function (v = AR.view) {
    const key = `${v.x},${v.y}`;
    if (fitted?.key === key) return fitted.layout;
    const L = AR.TOUCH_LAYOUT;
    const move = (c, dx) => Object.freeze({ ...c, x: c.x + dx, y: c.y + v.y });
    const layout = Object.freeze({
      stick: move(L.stick, -v.x),
      buttons: Object.freeze(L.buttons.map((b) => move(b, v.x))),
      back: move(L.back, 0),
    });
    fitted = { key, layout };
    return layout;
  };

  const within = (c, x, y, slack) => Math.hypot(x - c.x, y - c.y) <= c.r * slack;

  // What a touch at (x, y) lands on: 'stick', a button id, 'back' or null.
  // Without the fight pad (menus) nothing is a control: the screen handles
  // every tap itself (including its own BACK button).
  AR.touchTarget = function (x, y, { pad = true } = {}) {
    const L = AR.touchLayout();
    if (!pad) return null;
    if (within(L.stick, x, y, 1.5)) return 'stick';
    const button = L.buttons.find((b) => within(b, x, y, HIT_SLACK));
    if (button) return button.id;
    return within(L.back, x, y, HIT_SLACK) ? 'back' : null;
  };

  // The name of a control as the player sees it: 'R' on a keyboard, 'SP 1' on touch.
  AR.controlLabel = function (action, touch = false, scheme = null) {
    const button = touch && AR.TOUCH_LAYOUT.buttons.find((b) => b.id === action);
    return button ? button.label : AR.keyLabel(action, scheme);
  };

  // Directions from how far the thumb is pushed from the stick's centre.
  // Up/down (aiming high or low) need a firmer push, so walking doesn't aim by accident.
  AR.stickDirections = (dx, dy, dead = AR.TOUCH_LAYOUT.stick.dead) => ({
    left: dx < -dead, right: dx > dead, up: dy < -dead * 1.6, down: dy > dead * 1.6,
  });
})(window.AR = window.AR || {});

// ---- js/input/touch.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Touch input for phones and tablets: tracks each finger on the canvas and
// turns it into the same held-buttons format as the keyboard. Several fingers
// at once work (stick + button). Only positions are used; nothing is stored or sent.
// The controls appear once the screen is touched (or straight away on touch devices).
// In fights the full pad shows (t.pad = true); in menus, every touch is
// collected as a tap for the screen to handle (tap an animal to select it).
// A menu tap counts when the finger lifts; a finger that drags up or down
// scrolls the screen instead (as does the mouse wheel).
// Mouse clicks also count as menu taps, without showing the touch controls.
(function (AR) {
  'use strict';

  // Screen pixels -> game coordinates. The canvas shows the whole view
  // (js/core/view.js), scaled by CSS.
  AR.toGameCoords = (clientX, clientY, rect, v = AR.view) => ({
    x: ((clientX - rect.left) * v.w) / rect.width - v.x,
    y: ((clientY - rect.top) * v.h) / rect.height - v.y,
  });

  const DRAG = 12; // game pixels a menu touch must move before it counts as a drag, not a tap

  AR.createTouch = function (canvas, { onBack = () => {}, startActive = false } = {}) {
    const fingers = new Map(); // pointerId -> { control, x, y }
    const tapped = new Set();  // buttons touched since the last step: quick taps still count
    const taps = [];           // menu taps not yet handled, in game coordinates
    const menuPointers = new Map(); // pointerId -> { start, lastY, dragged }: menu touches still down
    let scrolled = 0;          // how far menus were dragged or wheeled since the last step
    const t = { active: startActive, pad: true };

    const where = (e) => AR.toGameCoords(e.clientX, e.clientY, canvas.getBoundingClientRect());
    const menuDown = (e, p) => menuPointers.set(e.pointerId, { start: p, lastY: p.y, dragged: false });

    function down(e) {
      if (e.pointerType === 'mouse' && !t.active) {
        // Desktop players fight with the keyboard, but can click menus.
        if (!t.pad) menuDown(e, where(e));
        return;
      }
      t.active = true;
      e.preventDefault();
      const p = where(e);
      const control = AR.touchTarget(p.x, p.y, { pad: t.pad });
      if (control === 'back') return onBack();
      if (!control) { if (!t.pad) menuDown(e, p); return; }
      fingers.set(e.pointerId, { control, ...p });
      try {
        canvas.setPointerCapture?.(e.pointerId); // keep tracking even if the finger slides off
      } catch { /* not capturable (rare): the control still works while on the canvas */ }
      if (control !== 'stick') tapped.add(control);
    }

    function move(e) {
      const menu = menuPointers.get(e.pointerId);
      if (menu) {
        const { y } = where(e);
        if (Math.abs(y - menu.start.y) > DRAG) menu.dragged = true;
        if (menu.dragged) scrolled += menu.lastY - y; // finger up = the list moves up = scroll down
        menu.lastY = y;
        return;
      }
      const finger = fingers.get(e.pointerId);
      if (!finger) return;
      Object.assign(finger, where(e));
      if (finger.control === 'stick') return;
      // Sliding a thumb from one button onto another presses the new one.
      const over = AR.touchTarget(finger.x, finger.y);
      if (over && over !== 'stick' && over !== 'back' && over !== finger.control) {
        finger.control = over;
        tapped.add(over);
      }
    }

    function up(e) {
      fingers.delete(e.pointerId);
      const menu = menuPointers.get(e.pointerId);
      menuPointers.delete(e.pointerId);
      if (menu && !menu.dragged && e.type === 'pointerup') taps.push(menu.start);
    }

    // The mouse wheel scrolls menus (fights leave it alone).
    function wheel(e) {
      if (t.pad) return;
      e.preventDefault();
      scrolled += Math.sign(e.deltaY) * Math.min(120, Math.abs(e.deltaY));
    }

    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', wheel, { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault()); // no long-press menu

    // How far the thumb pushes the stick, or null when it is not touched.
    t.stickPush = () => {
      const finger = [...fingers.values()].find((f) => f.control === 'stick');
      const { stick } = AR.touchLayout();
      return finger ? { dx: finger.x - stick.x, dy: finger.y - stick.y } : null;
    };

    t.held = () => {
      const held = {};
      for (const id of tapped) held[id] = true;
      for (const f of fingers.values()) if (f.control !== 'stick') held[f.control] = true;
      const push = t.stickPush();
      if (push) {
        for (const [dir, on] of Object.entries(AR.stickDirections(push.dx, push.dy))) if (on) held[dir] = true;
      }
      return held;
    };

    t.takeTaps = () => taps.splice(0);
    t.takeScroll = () => { const s = scrolled; scrolled = 0; return s; };
    t.endStep = () => tapped.clear();
    t.release = () => { // e.g. when the page loses focus
      fingers.clear(); tapped.clear(); menuPointers.clear(); taps.length = 0; scrolled = 0;
    };
    return t;
  };
})(window.AR = window.AR || {});

// ---- js/combat/moves.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Every attack is data, measured in frames (60 per second):
//   startup  - wind-up before it can hit
//   active   - frames the hitbox is live
//   recovery - cool-down where the attacker can't act
// box: hitbox relative to the attacker's feet, x measured forward from the centre.
// kind: punch, kick (which limb swings) or throw. aim: mid, up (held up) or low (held down).
// crouch: the attacker ducks, so high attacks pass over them.
// wear: how much a blocked one wears the guard (js/combat/guard.js).
(function (AR) {
  'use strict';

  const move = (m) => Object.freeze({ ...m, box: Object.freeze(m.box) });

  AR.MOVES = Object.freeze({
    light: move({
      name: 'light', kind: 'punch', aim: 'mid', startup: 5, active: 3, recovery: 9,
      damage: 5, knockback: 4, hitstun: 15, blockstun: 9, hitstop: 5,
      box: { x: 10, y: 125, w: 80, h: 30 },
    }),
    heavy: move({
      name: 'heavy', kind: 'kick', aim: 'mid', startup: 11, active: 4, recovery: 18,
      damage: 11, knockback: 8, hitstun: 22, blockstun: 14, hitstop: 8,
      box: { x: 10, y: 95, w: 100, h: 40 },
    }),
    // Up + punch: a rising uppercut. Short reach, but it knocks the foe up and catches jumpers.
    uppercut: move({
      name: 'uppercut', kind: 'punch', aim: 'up', startup: 7, active: 4, recovery: 15, wear: 5,
      damage: 6, knockback: 3, hitstun: 22, blockstun: 10, hitstop: 7, launch: 7,
      box: { x: 0, y: 200, w: 75, h: 85 },
    }),
    // Down + punch: a quick crouching jab at the legs. Punches and uppercuts pass over it.
    lowPunch: move({
      name: 'lowPunch', kind: 'punch', aim: 'low', crouch: true, startup: 4, active: 3, recovery: 9, wear: 5,
      damage: 4, knockback: 3, hitstun: 14, blockstun: 8, hitstop: 4,
      box: { x: 10, y: 55, w: 80, h: 30 },
    }),
    // Up + kick: a high kick at head height that also stops jump-ins.
    highKick: move({
      name: 'highKick', kind: 'kick', aim: 'up', startup: 10, active: 4, recovery: 19, wear: 7,
      damage: 10, knockback: 7, hitstun: 22, blockstun: 13, hitstop: 8,
      box: { x: 10, y: 175, w: 95, h: 55 },
    }),
    // Down + kick: a crouching sweep along the floor that trips the foe up.
    sweep: move({
      name: 'sweep', kind: 'kick', aim: 'low', crouch: true, startup: 9, active: 4, recovery: 22, wear: 7,
      damage: 8, knockback: 5, hitstun: 22, blockstun: 13, hitstop: 7, launch: 4,
      box: { x: 10, y: 32, w: 110, h: 32 },
    }),
    // Punch and kick together, up close: a throw. It can't be blocked (it tears the
    // foe out of their guard), but only catches a fighter on its feet, reaches
    // only a step, and leaves the thrower wide open if it misses.
    throw: move({
      name: 'throw', kind: 'throw', aim: 'mid', grab: true, breaker: true, startup: 6, active: 3, recovery: 26, wear: 0,
      damage: 10, knockback: 5, hitstun: 30, blockstun: 10, hitstop: 8, launch: 8,
      box: { x: 0, y: 140, w: 72, h: 110 },
    }),
  });

  // Which move a button press makes, by the direction held (up, down or neither).
  const PICK = Object.freeze({
    punch: Object.freeze({ mid: 'light', up: 'uppercut', low: 'lowPunch' }),
    kick: Object.freeze({ mid: 'heavy', up: 'highKick', low: 'sweep' }),
  });
  AR.pickMove = (kind, held) => PICK[kind][held.up && !held.down ? 'up' : held.down && !held.up ? 'low' : 'mid'];

  // A crouching fighter stands this tall, so high attacks pass over them.
  AR.CROUCH_HEIGHT = 90;

  AR.moveLength = (m) => m.startup + m.active + m.recovery;

  // Chains: a punch that connects (hit or blocked) can go straight into a kick,
  // a special or the ultimate; a kick into a special or the ultimate. A throw
  // goes into nothing. Higher ranks follow lower ones.
  AR.CHAIN_RANK = Object.freeze({ punch: 1, kick: 2, special: 3 });
  // Punch and kick pressed this close together (frames) make a throw.
  AR.THROW_WINDOW = 3;
})(window.AR = window.AR || {});

// ---- js/combat/hits.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Hitboxes, hurtboxes and what a hit does to its target.
// A hitbox is { box, hit, connected }: box is relative to the owner's feet
// (x measured forward), hit is the damage data, connected stops double hits.
(function (AR) {
  'use strict';

  // Blocked specials and projectiles still "chip" a little health (never the last point).
  const CHIP = 0.25;
  AR.CHIP = CHIP;
  const isSpecial = (hit) => !hit.name; // punches and kicks have a name (light, uppercut, sweep...)

  // Counter hit: a hit landing while the foe is still winding up or swinging
  // their own attack (not recovering from it) does more damage and stuns longer.
  const COUNTER = Object.freeze({ damage: 1.25, stun: 10, specialFrames: 10 });
  AR.COUNTER_HIT = COUNTER;
  // Juggles: a fighter knocked into the air can be hit this many times before
  // they fall out of reach (until they land).
  const JUGGLE_MAX = 3;
  AR.JUGGLE_MAX = JUGGLE_MAX;

  // A throw catches a fighter standing, walking, blocking or swinging, not one in the air or reeling.
  const GRABBABLE = new Set(['idle', 'walk', 'dash', 'block', 'blockstun', 'attack', 'takeoff']);

  const isActive = (atk) =>
    atk.frame >= atk.move.startup && atk.frame < atk.move.startup + atk.move.active;

  // Turn a relative box into a box in the arena, flipped for facing.
  function worldBox(f, box) {
    const { x, y, w, h } = box;
    return { x: f.facing > 0 ? f.x + x : f.x - x - w, y: f.y - y, w, h };
  }

  // The fighter's live hitbox this frame, from a punch/kick or a special.
  function currentHitbox(f) {
    if (f.state === 'attack') return isActive(f.attack) ? f.attack.hitbox : null;
    if (f.state === 'special') return f.action.hitbox;
    return null;
  }

  // A hit that gets through: damage, then flinch (or knockout).
  function land(def, hit) {
    def.hp = Math.max(def.keepAlive ? 1 : 0, def.hp - hit.damage); // keepAlive: the Training dummy and player
    def.flash = 6;
    // Armour (ultimates, Shell Spin): takes the damage but doesn't flinch.
    if (def.hp > 0 && def.state === 'special' && def.action.armor) return 'hit';

    def.attack = null;
    def.action = null;
    def.actionQueue = [];
    def.vx = hit.dir * hit.knockback;
    if (def.hp === 0) {
      def.state = 'ko';
      def.vx = hit.dir * 8;
      def.vy = -10;
      def.grounded = false;
      return 'hit';
    }
    def.state = 'hitstun';
    def.stun = hit.hitstun;
    def.launched = Boolean(hit.launch) || !def.grounded; // lands knocked down (js/fighters/fighter.js)
    if (!def.grounded) def.juggle++; // hit in the air: one more in the juggle
    if (hit.launch || !def.grounded) {
      def.vy = -(hit.launch || 6);
      def.grounded = false;
    }
    return 'hit';
  }

  AR.combat = Object.freeze({
    worldBox,
    currentHitbox,
    grabbable: (f) => f.grounded && GRABBABLE.has(f.state),

    // Caught mid-swing: winding up or swinging an attack, or just starting a special (not armoured).
    counterable(f) {
      if (f.state === 'attack') return f.attack.frame < f.attack.move.startup + f.attack.move.active;
      return f.state === 'special' && !f.action.armor && f.action.frame < COUNTER.specialFrames;
    },
    asCounter: (hit) => ({ ...hit, damage: hit.damage * COUNTER.damage, hitstun: (hit.hitstun || 0) + COUNTER.stun, counterHit: true }),

    // Juggled as much as allowed: out of reach until it lands.
    juggledOut: (f) => !f.grounded && f.state === 'hitstun' && f.juggle >= JUGGLE_MAX,

    // A fighter crouching for a low punch or sweep is shorter, so high attacks pass over them.
    hurtbox(f) {
      const h = f.state === 'attack' && f.attack.move.crouch && f.grounded ? Math.min(f.h, AR.CROUCH_HEIGHT) : f.h;
      return { x: f.x - f.w / 2, y: f.y - h, w: f.w, h };
    },

    activeHitbox(f) {
      const hb = currentHitbox(f);
      return hb ? worldBox(f, hb.box) : null;
    },

    // hit: { damage, knockback, hitstun, blockstun, dir, launch?, breaker? }.
    // Returns 'hit', 'block', 'break' (the block was broken) or null.
    applyHit(def, hit) {
      if (def.state === 'ko' || def.state === 'down') return null;
      const guarding = def.state === 'block' || def.state === 'blockstun';
      if (!guarding || def.facing !== -hit.dir) return land(def, hit);
      // A grab tears the blocker out of their guard and throws them up.
      if (hit.breaker) return land(def, { ...hit, launch: AR.GUARD.BREAK_LAUNCH }) && 'break';
      // Too many blocked hits in a row: the guard breaks, leaving them open.
      if (AR.guard.wear(def, hit)) return land(def, { ...hit, knockback: 2, hitstun: AR.GUARD.BREAK_STUN }) && 'break';
      if (isSpecial(hit)) def.hp = Math.max(1, def.hp - hit.damage * CHIP);
      def.state = 'blockstun';
      def.stun = hit.blockstun;
      def.vx = hit.dir * hit.knockback * 0.6;
      return 'block';
    },
  });
})(window.AR = window.AR || {});

// ---- js/combat/guard.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The guard meter: blocking can't last forever.
// Every blocked hit wears the guard down. 7 blocked punches or 5 blocked kicks
// in a row (or a mix) break it, leaving the blocker stunned and open.
// The wear wears off once the blocker steps out of their guard (walks, jumps,
// attacks) or goes a second without blocking a hit.
// Grab moves (hit.breaker) skip all this: they always break a block.
(function (AR) {
  'use strict';

  const MAX = 35;
  const WEAR = Object.freeze({ light: 5, heavy: 7 }); // 35/5 = 7 punches, 35/7 = 5 kicks
  const OTHER_WEAR = 5;    // blocked specials and projectiles count like a punch
  const RESET_FRAMES = 60; // a second without blocking a hit heals the guard
  const GUARD_STATES = new Set(['block', 'blockstun', 'idle']); // idle: the frame between blocks

  AR.GUARD = Object.freeze({ MAX, WEAR, BREAK_STUN: 50, BREAK_LAUNCH: 13 });

  AR.guard = Object.freeze({
    // How much a blocked hit wears the guard. Multi-hit moves set a smaller `wear` per hit.
    wearOf: (hit) => hit.wear ?? WEAR[hit.name] ?? OTHER_WEAR,

    // Wear the guard by one blocked hit. Returns true when it breaks.
    wear(def, hit) {
      def.guard += AR.guard.wearOf(hit) * (def.guardWear || 1); // cracked ribs wear it faster
      def.guardRest = 0;
      if (def.guard < MAX) return false;
      def.guard = 0;
      return true;
    },

    // Once per frame: let the wear fade when the fighter stops blocking.
    tick(f) {
      if (!f.guard) return;
      if (!GUARD_STATES.has(f.state) || ++f.guardRest > RESET_FRAMES) f.guard = 0;
    },
  });
})(window.AR = window.AR || {});

// ---- js/combat/injuries.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Injuries: every hit that gets through hurts the part of the body it lands on
// (the head, the body or the legs, by how high it lands) and leaves a mark
// there: a bruise from a punch, a scrape from a kick, a scratch from claws and
// bites. Too much damage to one part in a round injures it, and the injury
// changes how the fighter fights until the next round, when everything heals:
//   HURT LEG      (the legs)  walks and jumps slower
//   CRACKED RIBS  (the body)  blocking wears the guard down faster
//   DAZED         (the head)  specials recharge slower
// All of it follows from the hits alone (no dice), so both online games agree.
(function (AR) {
  'use strict';

  const HEAD_FROM = 0.66;  // a hit this high up the fighter (share of its height) is on the head
  const LEGS_BELOW = 0.3;  // and this low, on the legs
  const MAX_MARKS = 12;    // marks shown at once (the oldest fade out)

  AR.INJURIES = Object.freeze({
    legs: Object.freeze({ zone: 'legs', at: 22, name: 'HURT LEG', about: 'walks and jumps slower', speed: 0.85, jump: 0.92 }),
    ribs: Object.freeze({ zone: 'body', at: 32, name: 'CRACKED RIBS', about: 'blocking wears the guard faster', guardWear: 1.35 }),
    dazed: Object.freeze({ zone: 'head', at: 24, name: 'DAZED', about: 'specials recharge slower', cooldown: 1.2 }),
  });
  AR.INJURY_ZONES = Object.freeze(['head', 'body', 'legs']);

  const fresh = () => ({ wounds: { head: 0, body: 0, legs: 0 }, has: [], marks: [], count: 0 });

  // Which part a hit at height y (in the arena) lands on.
  function zoneOf(def, y) {
    const up = (def.y - y) / def.h;
    return up >= HEAD_FROM ? 'head' : up <= LEGS_BELOW ? 'legs' : 'body';
  }

  // The mark a hit leaves: punches bruise, kicks scrape, claws and bites
  // (close-up specials) scratch, and anything thrown bruises.
  function markKind(hit) {
    const move = hit.name && AR.MOVES[hit.name];
    if (move) return move.kind === 'kick' ? 'scrape' : 'bruise';
    return hit.melee ? 'scratch' : 'bruise';
  }

  function injure(f, id) {
    const injury = AR.INJURIES[id];
    f.healthy ||= { speed: f.stats.speed, jump: f.stats.jump, cooldownScale: f.cooldownScale };
    f.injury.has.push(id);
    if (injury.speed) f.stats.speed *= injury.speed;
    if (injury.jump) f.stats.jump *= injury.jump;
    if (injury.guardWear) f.guardWear = injury.guardWear;
    if (injury.cooldown) f.cooldownScale *= injury.cooldown;
  }

  AR.injuries = Object.freeze({
    zoneOf,
    markKind,

    // A hit got through and did `dealt` damage at height y. Adds a mark and
    // the wound; returns the injury it caused just now (an AR.INJURIES id), or null.
    hurt(def, hit, dealt, y) {
      if (!(dealt > 0)) return null;
      const zone = zoneOf(def, y);
      const inj = def.injury;
      const n = inj.count++;
      // Where on that part the mark goes (u, v from -1 to 1), spread out hit by hit.
      inj.marks.push({ zone, kind: markKind(hit), u: ((n * 7) % 11) / 5 - 1, v: ((n * 5) % 9) / 4 - 1,
        size: AR.math.clamp(dealt / 8, 0.7, 1.4) });
      if (inj.marks.length > MAX_MARKS) inj.marks.shift();
      inj.wounds[zone] += dealt;
      if (def.state === 'ko') return null;
      const id = Object.keys(AR.INJURIES).find((k) => AR.INJURIES[k].zone === zone);
      if (inj.has.includes(id) || inj.wounds[zone] < AR.INJURIES[id].at) return null;
      injure(def, id);
      return id;
    },

    // A new round: every injury and mark heals.
    heal(f) {
      if (f.healthy) {
        Object.assign(f.stats, { speed: f.healthy.speed, jump: f.healthy.jump });
        f.cooldownScale = f.healthy.cooldownScale;
        f.healthy = null;
      }
      f.guardWear = 1;
      f.injury = fresh();
    },
  });
})(window.AR = window.AR || {});

// ---- js/combat/status.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Effects that change health outside a normal hit: poison, healing, thorns.
// Poison and thorns never finish a fighter off (they stop at 1 health).
(function (AR) {
  'use strict';

  AR.status = Object.freeze({
    // Deal `total` damage spread over `frames`. A stronger poison replaces a weaker one.
    poison(f, total, frames) {
      const per = total / frames;
      if (!f.poison || per >= f.poison.per) f.poison = { per, left: frames };
      else f.poison.left = Math.max(f.poison.left, frames);
    },

    heal(f, amount) {
      if (f.state !== 'ko') f.hp = Math.min(f.maxHp, f.hp + amount);
    },

    hurt(f, amount) {
      if (f.state === 'ko') return;
      f.hp = Math.max(1, f.hp - amount);
      f.flash = 4;
    },

    tick(f) {
      const p = f.poison;
      if (!p) return;
      if (f.state !== 'ko') f.hp = Math.max(1, f.hp - p.per);
      if (--p.left <= 0) f.poison = null;
    },
  });
})(window.AR = window.AR || {});

// ---- js/combat/resolve.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The one place every hit is settled (punch, kick, special, projectile):
//   0. a counter move ready to catch it (the Crab's raised pincers) takes it instead
//   1. scale by the attacker's power, and down for a long combo   2. let both fighters' traits adjust it
//   3. apply it (hit, block, or a broken block)   4. run on-hit effects   5. fill both ultimate meters
(function (AR) {
  'use strict';

  // How much ultimate meter a hit gives, per point of damage: a little over
  // one ultimate each per round (not two), so it stays a big moment.
  const METER_GAIN = Object.freeze({ dealt: 0.9, taken: 0.6, blocked: 0.25 });
  AR.METER_GAIN = METER_GAIN;

  // Combos: the first two hits do full damage, each one after does a tenth
  // less, down to half, so a long combo can't take a whole health bar.
  const COMBO_SCALE = Object.freeze({ full: 2, step: 0.1, least: 0.5 });
  AR.COMBO_SCALE = COMBO_SCALE;
  AR.comboScale = (n) => Math.max(COMBO_SCALE.least, 1 - COMBO_SCALE.step * Math.max(0, n - COMBO_SCALE.full + 1));

  const gainMeter = (f, amount) => {
    f.meter = Math.min(AR.config.METER_MAX, f.meter + amount * (f.stats.meterGain ?? 1));
  };

  // Returns 'hit', 'block', 'break', 'counter' (caught by a counter move) or null.
  AR.resolveHit = function (att, def, baseHit) {
    const act = def.state === 'special' ? def.action : null;
    if (act?.guarding && act.skill.counter) return act.skill.counter(def, act, att, baseHit);
    const chain = def.state === 'hitstun' ? def.comboTaken : 0; // hits already in this combo
    const hit = { ...baseHit, dir: baseHit.dir ?? att.facing, damage: baseHit.damage * att.stats.power * AR.comboScale(chain) };
    for (const t of att.traits) t.outgoing?.(hit, att, def);
    for (const t of def.traits) t.incoming?.(hit, def, att);

    const hpBefore = def.hp;
    const result = AR.combat.applyHit(def, hit);
    const dealt = hpBefore - def.hp;

    if (result === 'hit' || result === 'break') {
      def.comboTaken = chain + 1;
      hit.onHit?.(att, def, dealt);
      for (const t of att.traits) t.dealt?.(att, def, hit, dealt);
      for (const t of def.traits) t.taken?.(def, att, hit, dealt);
      gainMeter(att, dealt * METER_GAIN.dealt);
      gainMeter(def, dealt * METER_GAIN.taken);
    } else if (result === 'block') {
      gainMeter(att, hit.damage * METER_GAIN.blocked);
      gainMeter(def, hit.damage * METER_GAIN.blocked);
      for (const t of def.traits) t.blocked?.(def, att, hit);
    }
    return result;
  };
})(window.AR = window.AR || {});

// ---- js/combat/combo.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Combo counting: hits that land while the foe is still reeling from the last
// one (in hitstun) add up into a combo. The HUD shows "3 HITS" and the damage
// on the attacker's side, and keeps it up a moment after the combo ends.
// Only counts: nothing here changes the fight.
(function (AR) {
  'use strict';

  const SHOW_FRAMES = 70; // how long a finished combo stays on screen
  AR.COMBO_SHOW_FRAMES = SHOW_FRAMES;

  const fresh = () => ({ hits: 0, damage: 0, show: 0, live: false });

  // One combo per attacker (index 0 or 1).
  AR.createComboTracker = function () {
    let combos = [fresh(), fresh()];

    return {
      // A hit by attacker i. stunned: the foe was already in hitstun when it
      // landed (so it continues the combo). Returns the combo's hit count.
      hit(i, stunned, damage) {
        const c = combos[i];
        if (!stunned || !c.live) Object.assign(c, fresh());
        c.hits++;
        c.damage += damage;
        c.live = true;
        c.show = SHOW_FRAMES;
        return c.hits;
      },

      // Every frame: a combo ends once its foe recovers; a finished one fades.
      update(fighters) {
        combos.forEach((c, i) => {
          if (c.live && fighters[1 - i].state !== 'hitstun' && fighters[1 - i].state !== 'ko') c.live = false;
          if (!c.live && c.show > 0) c.show--;
        });
      },

      // What to show for attacker i: { hits, damage, live, fade (1 -> 0) }, or
      // null (a single hit isn't a combo).
      shown(i) {
        const c = combos[i];
        if (c.hits < 2 || c.show <= 0) return null;
        return { hits: c.hits, damage: c.damage, live: c.live, fade: c.live ? 1 : c.show / SHOW_FRAMES };
      },

      reset() { combos = [fresh(), fresh()]; },

      // For rollback (js/net/snapshot.js): the counts as they are, and put back.
      save: () => combos.map((c) => ({ ...c })),
      load(saved) { combos = saved.map((c) => ({ ...c })); },
    };
  };
})(window.AR = window.AR || {});

// ---- js/combat/throws.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Grab and throw (punch and kick together, js/combat/moves.js): when the
// throw's grab catches the foe, the thrower lifts them up and holds them a
// moment, then hurls them: forward, or over its head behind it if it holds
// back (away from the foe) as it lets go. The thrown fighter flies, hits the
// floor and lies there a moment (knocked down). If the thrower is hit while
// holding, it lets go. It all follows from the buttons, so online games agree.
//   AR.throws.grab(att, def)        the grab caught def: att starts holding it
//   AR.throws.place(def)            keeps a held fighter up in its thrower's arms
//   AR.throws.ready(att) -> bool    the hold is over: time to throw
//   AR.throws.release(att) -> { def, hit }  lets go: the hit to settle on def
(function (AR) {
  'use strict';

  const THROW = Object.freeze({
    hold: 22,   // frames the foe is held up before the throw
    reach: 62,  // held this far in front of the thrower (game pixels)
    lift: 70,   // and this high up
    hit: Object.freeze({ damage: 10, knockback: 9, hitstun: 34, blockstun: 0, hitstop: 8, launch: 11, melee: true }),
  });
  AR.THROW = THROW;

  AR.throws = Object.freeze({
    grab(att, def) {
      Object.assign(att, { state: 'throwing', attack: null, vx: 0, hold: { foe: def, frame: 0, back: false } });
      Object.assign(def, { state: 'held', heldBy: att, attack: null, action: null, actionQueue: [], stun: 0,
        vx: 0, vy: 0, grounded: false, platform: null, dash: null });
      AR.throws.place(def);
    },

    place(def) {
      const att = def.heldBy;
      def.x = att.x + att.facing * THROW.reach;
      def.y = att.y - THROW.lift;
      def.facing = -att.facing;
    },

    ready: (att) => att.state === 'throwing' && att.hold.frame >= THROW.hold,

    release(att) {
      const { foe: def, back } = att.hold;
      const dir = back ? -att.facing : att.facing;
      if (back) def.x = att.x - att.facing * THROW.reach; // swung over its head to behind it
      def.heldBy = null;
      Object.assign(att, { state: 'idle', hold: null });
      return { def, hit: { ...THROW.hit, dir } };
    },
  });
})(window.AR = window.AR || {});

// ---- js/combat/finishers.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Finishers: when the last round of a match ends in a knockout, "FINISH IT!"
// (js/core/match.js) gives the winner a moment to press Ultimate for its
// animal's finisher: a big, cartoony send-off, never gory. The winner strikes
// a pose, a burst in its colour goes off, and the beaten foe is sent flying,
// up into the sky or far away. A fusion uses its base animal's finisher.
//   AR.FINISHERS[animal id] -> { name, pose, color, fling: 'sky' | 'far' }
//   AR.finisherOf(f) -> that finisher (the Pig's for an unknown animal)
//   AR.finishers.start(winner, loser)   the winner begins its finisher
//   AR.finishers.strike(winner) -> bool  this frame it lands (send the loser flying)
//   AR.finishers.done(winner) -> bool    it has played out
(function (AR) {
  'use strict';

  const FINISH = Object.freeze({
    after: 70,    // frames after the knockout before "FINISH IT!"
    window: 180,  // frames to press Ultimate before the chance is gone
    strike: 26,   // frames into the finisher that it lands
    length: 110,  // frames the whole finisher plays
  });
  AR.FINISH = FINISH;
  // How the beaten foe flies: [sideways speed, upward speed] (game pixels a frame).
  const FLINGS = Object.freeze({ sky: [4, 30], far: [24, 16] });
  AR.FINISH_FLINGS = FLINGS;

  // pose: a special-move pose (js/animals/draw-animal.js SKILL_POSES) that needs only the fighter.
  const f = (name, pose, color, fling) => Object.freeze({ name, pose, color, fling });
  AR.FINISHERS = Object.freeze({
    pig: f('Mud Volcano', 'charge', '#8a5a3c', 'sky'),
    chicken: f('Egg Storm', 'throw', '#fff3b0', 'far'),
    lion: f('Pride Roar', 'breath', '#ffb347', 'far'),
    turtle: f('Shell Comet', 'spin', '#5fb36b', 'far'),
    snake: f('Coil Catapult', 'lunge', '#7fd85a', 'sky'),
    shark: f('Tidal Chomp', 'lunge', '#5a9fd8', 'far'),
    frog: f('Lily Pad Launch', 'tongue', '#9be15d', 'sky'),
    porcupine: f('Quill Fireworks', 'spin', '#f1e4c8', 'sky'),
    elephant: f('Trunk Typhoon', 'charge', '#b8b8c8', 'far'),
    flamingo: f('Pink Tornado', 'kick', '#ff8ab3', 'sky'),
    ram: f('Mountain Butt', 'charge', '#f0e6d2', 'far'),
    parrot: f('Feather Fiesta', 'throw', '#ff5a3c', 'sky'),
    crab: f('Moon Pinch', 'pincers', '#e0482f', 'far'),
    unicorn: f('Rainbow Ride', 'bow', '#d8b4ff', 'sky'),
    wolf: f('Moon Howl', 'bark', '#9aa3b5', 'far'),
    scorpion: f('Star Sting', 'sting', '#c8a040', 'sky'),
    dolphin: f('Wave Slam', 'dive', '#5ad8ff', 'far'),
    fish: f('Bubble Blast', 'throw', '#ff9f2e', 'sky'),
    rat: f('Cheese Rush', 'lunge', '#c0c0c0', 'far'),
    ox: f('Plough Through', 'charge', '#8a5a3c', 'far'),
    tiger: f('Jungle Pounce', 'lunge', '#ff9a3c', 'far'),
    rabbit: f('Moon Hop', 'kick', '#ffffff', 'sky'),
    dragon: f('Pearl Inferno', 'breath', '#ff5a3c', 'sky'),
    horse: f('Thousand-Li Kick', 'kick', '#c08a5a', 'far'),
    goat: f('Summit Smash', 'uppercut', '#e6dcc8', 'sky'),
    monkey: f('Banana Barrage', 'throw', '#ffd23c', 'far'),
    dog: f('Loyal Launch', 'bark', '#c8955a', 'sky'),
  });

  AR.finisherOf = (fighter) => AR.FINISHERS[fighter.look?.animal] || AR.FINISHERS.pig;

  AR.finishers = Object.freeze({
    start(winner, loser) {
      Object.assign(winner, { state: 'finishing', attack: null, action: null, vx: 0, cheer: null,
        finish: { frame: 0, move: AR.finisherOf(winner) } });
      winner.facing = loser.x >= winner.x ? 1 : -1;
    },

    strike: (winner) => winner.state === 'finishing' && winner.finish.frame === FINISH.strike,

    // The beaten foe goes flying away from the winner.
    fling(winner, loser) {
      const [side, up] = FLINGS[winner.finish.move.fling];
      Object.assign(loser, { vx: winner.facing * side, vy: -up, grounded: false, platform: null, state: 'ko' });
    },

    done: (winner) => winner.state !== 'finishing' || winner.finish.frame >= FINISH.length,
  });
})(window.AR = window.AR || {});

// ---- js/skills/traits.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Passive traits. Each animal brings one; a hybrid has both parents' traits.
// A trait is a set of optional hooks:
//   build(stats)                 - adjust stats when the fighter is made
//   cooldown                     - a number: specials recharge in this share of the time
//   update(f, input)             - every frame
//   outgoing(hit, att, def)      - change a hit you (att) are about to land on def
//   incoming(hit, def, att)      - change a hit about to land on you (def) from att
//   dealt(att, def, hit, dmg)    - after you land a hit
//   taken(def, att, hit, dmg)    - after you get hit
//   blocked(def, att, hit)       - after you block a hit
(function (AR) {
  'use strict';

  const trait = (t) => Object.freeze(t);

  AR.TRAITS = Object.freeze({
    thickHide: trait({
      name: 'Thick Hide', desc: '+15% max health.',
      build: (s) => { s.hp *= 1.15; },
    }),
    wings: trait({
      name: 'Wings', desc: 'Double jump. Hold jump to glide.',
      build: (s) => { s.airJumps += 1; },
      update(f, input) {
        if (!f.grounded && f.state === 'air' && input.held.jump && f.vy > 2) f.vy = 2;
      },
    }),
    kingsRoar: trait({
      name: "King's Roar", desc: '+10% damage.',
      build: (s) => { s.power *= 1.1; },
    }),
    hardShell: trait({
      name: 'Hard Shell', desc: 'Takes 10% less damage.',
      incoming: (hit) => { hit.damage *= 0.9; },
    }),
    venom: trait({
      name: 'Venom', desc: 'Close-up hits poison the target.',
      dealt: (att, def, hit) => { if (hit.melee) AR.status.poison(def, 8, 120); },
    }),
    bloodthirst: trait({
      name: 'Bloodthirst', desc: 'Heals 10% of damage dealt.',
      dealt: (att, def, hit, dealt) => AR.status.heal(att, dealt * 0.1),
    }),
    springLegs: trait({
      name: 'Spring Legs', desc: '20% higher jumps, 5% faster.',
      build: (s) => { s.jump *= 1.2; s.speed *= 1.05; },
    }),
    spikes: trait({
      name: 'Spikes', desc: 'Close-up attackers take 2 damage.',
      taken: (def, att, hit) => { if (hit.melee) AR.status.hurt(att, 2); },
    }),
    tidal: trait({ // Elephant
      name: 'Tidal', desc: 'Your specials push the foe 50% farther.',
      outgoing: (hit) => { if (!hit.name) hit.knockback *= 1.5; }, // specials have no name
    }),
    longLegs: trait({ // Flamingo
      name: 'Long Legs', desc: 'Kicks reach 25% farther.',
      build: (s) => { s.kickReach = (s.kickReach ?? 1) * 1.25; },
    }),
  });
})(window.AR = window.AR || {});

// ---- js/skills/zodiac-traits.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Passive traits of the Chinese zodiac animals, each from its zodiac legend
// (the hooks are explained in js/skills/traits.js). Added to AR.TRAITS, so
// fusions mix them like any other.
(function (AR) {
  'use strict';

  const trait = (t) => Object.freeze(t);
  const RECHARGE_DELAY = 30; // frames the Prankster adds to the foe's recharging specials

  const ZODIAC = {
    scavenger: trait({ // Rat
      name: 'Head Start', desc: 'The Rat rode the Ox to win the race: specials recharge 15% faster.',
      cooldown: 0.85,
    }),
    steadfast: trait({ // Ox
      name: 'Steadfast', desc: 'Steady as the Ox that carried the Rat: knocked back half as far.',
      incoming: (hit) => { hit.knockback *= 0.5; },
    }),
    ferocity: trait({ // Tiger
      name: 'Courage', desc: 'The brave Tiger: +20% damage while below half health.',
      outgoing: (hit, att) => { if (att.hp < att.maxHp / 2) hit.damage *= 1.2; },
    }),
    nimble: trait({ // Rabbit
      name: 'Lucky Paws', desc: 'The lucky Rabbit: 10% faster, and recovers from hits 20% sooner.',
      build: (s) => { s.speed *= 1.1; },
      incoming: (hit) => { hit.hitstun = Math.round(hit.hitstun * 0.8); },
    }),
    dragonScales: trait({ // Dragon
      name: 'Celestial Scales', desc: 'Heavenly scales: 25% less damage from thrown and shot attacks.',
      incoming: (hit) => { if (!hit.melee && !hit.name) hit.damage *= 0.75; }, // projectiles have neither
    }),
    stamina: trait({ // Horse
      name: 'Tireless Gallop', desc: 'The Horse never tires: ultimate meter fills 30% faster.',
      build: (s) => { s.meterGain *= 1.3; },
    }),
    sureFooted: trait({ // Goat
      name: 'Mountain Climber', desc: 'Capricorn the climber: 10% higher jumps, launched half as high.',
      build: (s) => { s.jump *= 1.1; },
      incoming: (hit) => { if (hit.launch) hit.launch *= 0.5; },
    }),
    prankster: trait({ // Monkey
      name: 'Trickster', desc: "Monkey King mischief: hits slow the foe's recharging specials.",
      dealt: (att, def) => {
        for (const slot of ['special1', 'special2']) if (def.cooldowns?.[slot] > 0) def.cooldowns[slot] += RECHARGE_DELAY;
      },
    }),
    loyalHeart: trait({ // Dog
      name: 'Loyal Heart', desc: 'The loyal Dog never gives up: heals 1 health every 2 seconds.',
      update: (f) => { if (f.age > 0 && f.age % 120 === 0) AR.status.heal(f, 1); },
    }),
  };

  AR.TRAITS = Object.freeze({ ...AR.TRAITS, ...ZODIAC });
})(window.AR = window.AR || {});

// ---- js/skills/western-traits.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Passive traits of the Western zodiac animals, each from its star sign (the
// hooks are explained in js/skills/traits.js). Added to AR.TRAITS, so fusions
// mix them like any other.
(function (AR) {
  'use strict';

  const trait = (t) => Object.freeze(t);
  const QUICK_WIT_FRAMES = 20; // a landed hit takes this much off the Parrot's recharging specials
  const isNormal = (hit) => Boolean(hit.name); // punches and kicks have a name; specials don't
  const guarding = (f) => f.state === 'block' || f.state === 'blockstun';
  const healthShare = (f) => f.hp / f.maxHp;

  const WESTERN = {
    woollyCoat: trait({ // Ram (Aries)
      name: 'Golden Fleece', desc: "Aries' Golden Fleece: 15% less damage from close-up hits.",
      incoming: (hit) => { if (hit.melee || isNormal(hit)) hit.damage *= 0.85; },
    }),
    quickWit: trait({ // Parrot (Gemini)
      name: 'Quick Wit', desc: 'Gemini wit: every hit you land recharges specials 1/3s sooner.',
      dealt: (att) => {
        for (const slot of ['special1', 'special2']) {
          if (att.cooldowns?.[slot] > 0) att.cooldowns[slot] = Math.max(0, att.cooldowns[slot] - QUICK_WIT_FRAMES);
        }
      },
    }),
    crabShell: trait({ // Crab (Cancer)
      name: 'Moon Shell', desc: "Cancer, the Moon's crab: your guard wears down 40% slower.",
      incoming: (hit, def) => { if (def && guarding(def)) hit.wear = AR.guard.wearOf(hit) * 0.6; },
    }),
    pureHeart: trait({ // Unicorn (Virgo)
      name: 'Pure Heart', desc: "Virgo's purity: +10% health, and poison wears off twice as fast.",
      build: (s) => { s.hp *= 1.1; },
      update: (f) => { if (f.poison && f.poison.left > 1) f.poison.left--; },
    }),
    balance: trait({ // Wolf (Libra)
      name: 'Scales of Libra', desc: "Libra's scales even it out: 15% less damage while behind on health.",
      incoming: (hit, def, att) => { if (def && att && healthShare(def) < healthShare(att)) hit.damage *= 0.85; },
    }),
    lethal: trait({ // Scorpion (Scorpio)
      name: 'Lethal', desc: 'Scorpio strikes to hurt: +25% damage against a poisoned foe.',
      outgoing: (hit, att, def) => { if (def?.poison) hit.damage *= 1.25; },
    }),
    echolocation: trait({ // Dolphin (Aquarius)
      name: 'Visionary', desc: 'Aquarius sees it coming: blocking fills your ultimate 3x as fast.',
      blocked: (def, att, hit) => { def.meter = Math.min(AR.config.METER_MAX, def.meter + hit.damage * 0.6); },
    }),
    slippery: trait({ // Fish (Pisces)
      name: 'Slippery', desc: 'Slips away like the Pisces fish: grabs are just blocked.',
      incoming: (hit) => { if (!hit.grab) hit.breaker = false; }, // grab specials (a throw still catches it)
    }),
  };

  AR.TRAITS = Object.freeze({ ...AR.TRAITS, ...WESTERN });
})(window.AR = window.AR || {});

// ---- js/skills/specials.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Special moves. Each animal brings one; a hybrid can use both (R/T keys).
// A special runs as the fighter's 'special' state:
//   start(f, a, world)   - once, when it begins
//   update(f, a, world)  - every frame (a.frame counts up); return true when done
//   draw(ctx, f, a)      - optional extra visuals (the frog's tongue)
// reach: [min, max] distance to the target where the move works best (used by the CPU).
// breaksBlock: a grab. Its hits carry breaker: true, which tears a blocking foe out of
// their guard and throws them up (js/combat/hits.js).
// a.power is 1 normally and higher inside an ultimate: bigger, stronger, more.
// world gives: opponent, spawn(projectile), shake(amount).
(function (AR) {
  'use strict';

  const { GROUND_Y } = AR.config;
  const skill = (s) => Object.freeze(s);
  const box = (x, y, w, h) => ({ x, y, w, h });
  const hitbox = (b, hit) => ({ box: b, hit, connected: false });
  const melee = (hit) => ({ knockback: 6, hitstun: 20, blockstun: 12, melee: true, ...hit });
  const plant = (f) => { if (f.grounded) f.vx = 0; };
  // Shared with js/skills/zodiac-specials.js.
  AR.specialKit = Object.freeze({ skill, box, hitbox, melee, plant });
  // Quill directions (cos, sin of angles from -0.45 to 0.45 radians), written
  // out so every browser computes exactly the same thing (needed for online play).
  const QUILL_FAN = Object.freeze({
    normal: [[0.9004, -0.435], [0.9748, -0.2231], [1, 0], [0.9748, 0.2231], [0.9004, 0.435]],
    ultimate: [[0.9004, -0.435], [0.9553, -0.2955], [0.9888, -0.1494], [1, 0], [0.9888, 0.1494],
      [0.9553, 0.2955], [0.9004, 0.435]],
  });
  const EGG_LIFT = 9;
  const EGG_GRAVITY = 0.45;
  // Frames an egg takes to come down `drop` pixels below where it was thrown.
  const EGG_FLIGHT = (drop) => (EGG_LIFT + Math.sqrt(EGG_LIFT ** 2 + 2 * EGG_GRAVITY * Math.max(0, drop))) / EGG_GRAVITY;

  AR.SPECIALS = Object.freeze({
    mudSlam: skill({
      name: 'Mud Slam', desc: 'Leap and crash down, sending shockwaves both ways.', cooldown: 240, pose: 'dive', reach: [60, 260],
      start(f) {
        f.vx = 0;
        if (f.grounded) { f.vy = -15; f.grounded = false; }
      },
      update(f, a, world) {
        if (!a.data.diving) {
          if (f.vy >= 0 || a.frame > 30) a.data.diving = true;
          return false;
        }
        if (!f.grounded) {
          f.vx = 0;
          f.vy = 22;
          a.hitbox ||= hitbox(box(-45, 70, 90, 70), melee({ damage: 8 * a.power, launch: 6 }));
          return false;
        }
        a.hitbox = null;
        const size = a.power;
        for (const dir of [-1, 1]) {
          world.spawn({ owner: f, kind: 'shock', x: f.x + dir * 50, y: GROUND_Y - 20 * size, vx: dir * 9,
            w: 50 * size, h: 40 * size, life: 45,
            hit: { damage: 9 * a.power, knockback: 6, hitstun: 24, blockstun: 12, launch: 9, dir } });
        }
        world.shake(10 * size);
        return true;
      },
    }),

    eggToss: skill({
      name: 'Egg Toss', desc: 'Lob an arcing egg. Three in an ultimate.', cooldown: 100, pose: 'throw', reach: [200, 650],
      update(f, a, world) {
        plant(f);
        if (a.frame === 8) {
          // Aimed lob: lands where the foe stands now. An ultimate's three eggs
          // land short of, on and past that spot.
          const x = f.x + f.facing * 40;
          const y = f.y - 120;
          const foe = world.opponent;
          const t = EGG_FLIGHT(foe.y - foe.h / 2 - y);
          const ahead = Math.max(0, (foe.x - x) * f.facing);
          const count = a.power > 1 ? 3 : 1;
          for (let i = 0; i < count; i++) {
            const spread = count > 1 ? 0.75 + i * 0.25 : 1;
            world.spawn({ owner: f, kind: 'egg', x, y,
              vx: f.facing * AR.math.clamp((ahead * spread) / t, 3, 14), vy: -EGG_LIFT, gravity: EGG_GRAVITY, w: 22, h: 28, life: 180,
              hit: { damage: 12 * a.power, knockback: 4, hitstun: 18, blockstun: 10, dir: f.facing } });
          }
        }
        return a.frame >= 20;
      },
    }),

    pounce: skill({
      name: 'Pounce', breaksBlock: true, desc: 'Leap forward claws-first.', cooldown: 240, pose: 'lunge', reach: [120, 280],
      start(f) { f.vy = -8; f.grounded = false; },
      update(f, a) {
        f.vx = f.facing * 13;
        a.hitbox ||= hitbox(box(-10, 130, 95, 100), melee({ damage: 9 * a.power, knockback: 10, hitstun: 26, launch: 7, breaker: true }));
        if (f.grounded && a.frame > 2) { f.vx = 0; return true; }
        return false;
      },
    }),

    shellSpin: skill({
      name: 'Shell Spin', desc: 'Spin forward hitting repeatedly. Cannot be stopped.', cooldown: 420, pose: 'spin', reach: [0, 170],
      start(f, a) { a.armor = true; },
      update(f, a) {
        if (f.grounded) f.vx = f.facing * 8;
        if (a.frame % 12 === 1) {
          a.hitbox = hitbox(box(-45, 115, 100, 105), melee({ damage: 3 * a.power, knockback: 3, hitstun: 14, blockstun: 8, wear: 3 }));
        }
        if (a.frame < (a.power > 1 ? 56 : 48)) return false;
        f.vx = 0;
        return true;
      },
    }),

    venomSpit: skill({
      name: 'Venom Spit', desc: 'Fast spit that poisons.', cooldown: 150, pose: 'throw', reach: [180, 700],
      update(f, a, world) {
        plant(f);
        if (a.frame === 6 || (a.power > 1 && a.frame === 14)) {
          world.spawn({ owner: f, kind: 'venom', x: f.x + f.facing * 45, y: f.y - 122, vx: f.facing * 14,
            w: 26, h: 18, life: 90,
            hit: { damage: 6 * a.power, knockback: 2, hitstun: 12, blockstun: 8, dir: f.facing,
              onHit: (att, def) => AR.status.poison(def, 12 * a.power, 180) } });
        }
        return a.frame >= 22;
      },
    }),

    frenzyBite: skill({
      name: 'Frenzy Bite', breaksBlock: true, desc: 'Lunging bite that heals you.', cooldown: 270, pose: 'lunge', reach: [0, 170],
      update(f, a) {
        if (a.frame <= 12) f.vx = f.facing * 10; else plant(f);
        if (a.frame === 6) {
          a.hitbox = hitbox(box(10, 165, 85, 70), melee({ damage: 11 * a.power, knockback: 6, hitstun: 24, breaker: true,
            onHit: (att, def, dealt) => AR.status.heal(att, dealt * 0.2) }));
        }
        if (a.frame === 16) a.hitbox = null;
        return a.frame >= 26;
      },
    }),

    tongueLash: skill({
      name: 'Tongue Lash', breaksBlock: true, desc: 'Long tongue that grabs and pulls.', cooldown: 180, pose: 'tongue', reach: [150, 300],
      update(f, a) {
        plant(f);
        if (a.frame === 8) {
          a.hitbox = hitbox(box(30, 135, 300 * (a.power > 1 ? 1.25 : 1), 26), melee({ damage: 6 * a.power,
            knockback: 0, hitstun: 34, blockstun: 10, breaker: true,
            onHit: (att, def) => { def.vx = Math.sign(att.x - def.x) * 14; } }));
        }
        if (a.frame === 16) a.hitbox = null;
        return a.frame >= 26;
      },
      draw(ctx, f, a) {
        if (!a.hitbox) return;
        const b = AR.combat.worldBox(f, a.hitbox.box);
        const tipX = f.facing > 0 ? b.x + b.w : b.x;
        AR.draw.line(ctx, f.x + f.facing * 38, f.y - 120, tipX, b.y + b.h / 2, '#ff7aa0', 8);
      },
    }),

    quillBurst: skill({
      name: 'Quill Burst', desc: 'Fire a fan of quills.', cooldown: 210, pose: 'throw', reach: [100, 330],
      update(f, a, world) {
        plant(f);
        if (a.frame === 8) {
          for (const [dx, dy] of a.power > 1 ? QUILL_FAN.ultimate : QUILL_FAN.normal) {
            world.spawn({ owner: f, kind: 'quill', x: f.x + f.facing * 35, y: f.y - 95,
              vx: f.facing * dx * 11, vy: dy * 11, w: 20, h: 12, life: 70,
              hit: { damage: 2.5 * a.power, knockback: 2, hitstun: 10, blockstun: 6, wear: 2, dir: f.facing } });
          }
        }
        return a.frame >= 22;
      },
    }),

    // Elephant: a stream of droplets.
    waterSpray: skill({
      name: 'Water Spray', desc: 'Spray a stream of water from the trunk.', cooldown: 220, pose: 'breath', reach: [80, 400],
      update(f, a, world) {
        plant(f);
        const last = a.power > 1 ? 32 : 20;
        if (a.frame >= 8 && a.frame <= last && a.frame % 4 === 0) {
          world.spawn({ owner: f, kind: 'water', x: f.x + f.facing * 55, y: f.y - 118, vx: f.facing * 10, vy: -2,
            gravity: 0.15, w: 22, h: 22, life: 50,
            hit: { damage: 2.5 * a.power, knockback: 3, hitstun: 12, blockstun: 6, wear: 2, dir: f.facing } });
        }
        return a.frame >= last + 6;
      },
    }),

    // Flamingo: a gust of wind that travels.
    wingGust: skill({
      name: 'Wing Gust', desc: 'Flap up a gust of wind that blows the foe away.', cooldown: 170, pose: 'flap',
      reach: [100, 450],
      update(f, a, world) {
        plant(f);
        if (a.frame === 10) {
          const big = a.power > 1;
          world.spawn({ owner: f, kind: 'gust', x: f.x + f.facing * 50, y: f.y - 80, vx: f.facing * 8,
            w: 50, h: big ? 130 : 90, life: 70,
            hit: { damage: (big ? 10 : 8) * a.power, knockback: 12, hitstun: 22, blockstun: 14, dir: f.facing } });
        }
        return a.frame >= 24;
      },
    }),
  });
})(window.AR = window.AR || {});

// ---- js/skills/zodiac-specials.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Special moves of the Chinese zodiac animals, each from its zodiac legend:
// the Great Race that set the order of the years, the Jade Rabbit on the Moon,
// the Dragon's flaming pearl, Sagittarius the archer (the Horse), the Monkey
// King... (the rules for specials are in js/skills/specials.js). Added to
// AR.SPECIALS, so they work exactly like the originals: in fusions, ultimates,
// the CPU and the move lists.
(function (AR) {
  'use strict';

  const { skill, box, hitbox, melee, plant } = AR.specialKit;

  // Hits at regular frames: a fresh hitbox each time, so each can land.
  const every = (a, first, gap, count) => a.frame >= first && a.frame < first + gap * count && (a.frame - first) % gap === 0;

  // The Rat's trick: takes up to `amount` of the foe's ultimate meter for itself.
  const STEAL = 30;
  function stealMeter(att, def, amount) {
    const took = Math.min(def.meter, amount);
    def.meter -= took;
    att.meter = Math.min(AR.config.METER_MAX, att.meter + took);
  }

  // The Rabbit's vault: a high hop aimed to land just past the foe. Returns its sideways speed.
  const VAULT_UP = 16;
  const VAULT_AIRTIME = (2 * VAULT_UP) / AR.config.GRAVITY;
  function vault(f, foe) {
    const dir = Math.sign(foe.x - f.x) || f.facing;
    const across = Math.abs(foe.x - f.x) + 110;
    f.vy = -VAULT_UP;
    f.grounded = false;
    return dir * Math.min(10, Math.max(3, across / VAULT_AIRTIME));
  }

  const ZODIAC = {
    // Rat
    // The Rat won the Great Race by a trick (riding the Ox), so its nip steals
    // some of the foe's ultimate meter for itself.
    gnaw: skill({
      name: 'Great Race Trick', desc: "Dart in like the clever Rat and nibble the foe's ultimate meter.", cooldown: 160,
      pose: 'lunge', reach: [0, 200],
      update(f, a) {
        if (a.frame <= 10) f.vx = f.facing * 13; else plant(f);
        if (a.frame === 6) {
          a.hitbox = hitbox(box(10, 115, 85, 65), melee({ damage: 10 * a.power, knockback: 5, hitstun: 22,
            onHit: (att, def) => stealMeter(att, def, STEAL * a.power) }));
        }
        if (a.frame === 16) a.hitbox = null;
        return a.frame >= 24;
      },
    }),

    // Ox: in both zodiacs, so the special is the Chinese Ox and the ultimate Taurus.
    bullRush: skill({
      name: 'Ploughing Charge', desc: 'Plough on like the hard-working Chinese Ox. Cannot be stopped.', cooldown: 300, pose: 'charge',
      reach: [80, 330],
      start(f, a) { a.armor = true; },
      update(f, a) {
        if (f.grounded) f.vx = f.facing * 11;
        a.hitbox ||= hitbox(box(0, 125, 90, 95), melee({ damage: 10 * a.power, knockback: 12, hitstun: 28, launch: 8 }));
        if (!a.hitbox.connected && a.frame < (a.power > 1 ? 40 : 28)) return false;
        plant(f);
        return true;
      },
    }),

    // Tiger
    clawSwipe: skill({
      name: 'Brave Claws', desc: 'Three fearless claw slashes, the last one launches.', cooldown: 220, pose: 'swipe',
      reach: [0, 160],
      update(f, a) {
        f.vx = a.frame < 24 ? f.facing * 3 : 0;
        const last = a.frame === 22;
        if (every(a, 6, 8, 3)) {
          a.hitbox = hitbox(box(15, 140, 90, 90), melee({ damage: (last ? 6 : 4) * a.power, knockback: last ? 8 : 3,
            hitstun: last ? 26 : 14, blockstun: 8, ...(last ? { launch: 9 } : {}) }));
        }
        if (a.frame === 28) a.hitbox = null;
        return a.frame >= 32;
      },
    }),

    // Rabbit
    // Vaults right over the foe (passThrough: the bodies don't push apart) and
    // kicks down on the way, landing on the other side. Switches sides: out of
    // a corner, or pins the foe into one. Two vaults in an ultimate.
    thumpKick: skill({
      name: 'Moon Vault', desc: 'Vault over the foe like the Jade Rabbit and kick on the way.', cooldown: 190, pose: 'kick',
      reach: [60, 240],
      start(f, a, world) { a.passThrough = true; a.data.vx = vault(f, world.opponent); },
      update(f, a, world) {
        const foe = world.opponent;
        f.vx = a.data.vx;
        // The kick comes out once the Rabbit is over the foe (not on the way up,
        // which would knock the foe away before the Rabbit gets there).
        // It knocks the foe back the way the Rabbit came, so the Rabbit lands clear on the far side.
        const over = Math.sign(a.data.vx) * (foe.x - f.x) < 0; // truly past, so a blocker has turned to face it
        if (over && !a.hitbox) {
          f.facing = -Math.sign(a.data.vx); // turn in mid-air to kick back at the foe
          a.hitbox = hitbox(box(-55, 40, 110, 80), melee({ damage: 10 * a.power, knockback: 10, hitstun: 24, launch: 5,
            dir: -Math.sign(a.data.vx) }));
        }
        const landed = f.grounded && a.frame > 4;
        if (!landed && a.frame < 70) return false;
        a.hitbox = null;
        f.facing = Math.sign(foe.x - f.x) || f.facing;
        if (a.power > 1 && !a.data.again && landed) { a.data.again = true; a.data.vx = vault(f, foe); return false; }
        plant(f);
        return true;
      },
    }),

    // Dragon
    // The Dragon chases its flaming pearl: a slow pearl that steers after the
    // foe, so it must be outrun, jumped or blocked. Three in an ultimate.
    fireball: skill({
      name: 'Flaming Pearl', desc: 'A slow flaming pearl that follows the foe. Three in an ultimate.', cooldown: 200,
      pose: 'breath', reach: [150, 700],
      update(f, a, world) {
        plant(f);
        if (a.frame === 10 || (a.power > 1 && (a.frame === 22 || a.frame === 34))) {
          world.spawn({ owner: f, kind: 'pearl', x: f.x + f.facing * 50, y: f.y - 128, vx: f.facing * 4.5,
            chase: world.opponent, speed: 4.5, steer: 0.025, w: 36, h: 36, life: 170,
            hit: { damage: 8 * a.power, knockback: 6, hitstun: 20, blockstun: 12, dir: f.facing } });
        }
        return a.frame >= (a.power > 1 ? 42 : 24);
      },
    }),

    // Horse: Sagittarius, the centaur archer. One arrow; a volley of three in an ultimate.
    archerArrow: skill({
      name: "Archer's Arrow", desc: 'Fire an arrow from the bow of Sagittarius. A volley in an ultimate.',
      cooldown: 160, pose: 'bow', reach: [180, 750],
      update(f, a, world) {
        plant(f);
        const volley = a.power > 1;
        const shots = volley ? [[10, -1.2], [16, 0], [22, 1.2]] : [[12, 0]]; // [frame, rise]
        for (const [frame, rise] of shots) {
          if (a.frame !== frame) continue;
          world.spawn({ owner: f, kind: 'arrow', x: f.x + f.facing * 55, y: f.y - 118, vx: f.facing * 16, vy: rise,
            w: 40, h: 10, life: 70,
            hit: { damage: 8 * a.power, knockback: 4, hitstun: 18, blockstun: 8, dir: f.facing } });
        }
        return a.frame >= (volley ? 30 : 22);
      },
    }),

    // Goat: in both zodiacs, so the special is the Chinese Goat (who crossed
    // the Great Race river on a raft) and the ultimate Capricorn. A leap up
    // and a horns-first dive down that breaks blocks (the Ox charges along
    // the ground; the Goat comes from above).
    headbutt: skill({
      name: 'Raft Leap', breaksBlock: true, desc: 'Leap off the Great Race raft and dive down horns-first.',
      cooldown: 240, pose: 'dive', reach: [90, 300],
      start(f) {
        if (f.grounded) { f.vy = -14; f.grounded = false; }
        f.vx = f.facing * 5;
      },
      update(f, a, world) {
        if (f.vy > 0 && !f.grounded) { // coming down: dive at the foe
          f.vx = f.facing * 9;
          f.vy += 0.6;
          if (!a.hitbox) {
            a.hitbox = hitbox(box(0, 150, 100, 130), melee({ damage: 10 * a.power, knockback: 9, hitstun: 24, launch: 6, breaker: true }));
          }
        }
        if (f.grounded && a.frame > 4) {
          if (a.hitbox) world.shake(3);
          a.hitbox = null;
          plant(f);
          return true;
        }
        return a.frame >= 70;
      },
    }),

    // Monkey
    bananaPeel: skill({
      name: "Monkey King's Peel", desc: 'A Monkey King trick: a banana peel that trips whoever steps on it.',
      cooldown: 240, pose: 'throw', reach: [120, 420],
      update(f, a, world) {
        plant(f);
        if (a.frame === 8) {
          for (const speed of a.power > 1 ? [4, 6, 8] : [6]) {
            world.spawn({ owner: f, kind: 'peel', x: f.x + f.facing * 40, y: f.y - 110, vx: f.facing * speed, vy: -6,
              gravity: 0.5, w: 34, h: 14, life: 420, rests: true,
              hit: { damage: 5 * a.power, knockback: 2, hitstun: 40, blockstun: 6, launch: 7, dir: f.facing } });
          }
        }
        return a.frame >= 20;
      },
    }),

    // Dog
    bark: skill({
      name: 'Guard Dog Bark', desc: "The loyal guard dog's bark: blasts the foe back and stuns them.", cooldown: 230,
      pose: 'bark', reach: [0, 220],
      update(f, a) {
        plant(f);
        if (a.frame === 8) {
          a.hitbox = hitbox(box(20, 165, 170 * (a.power > 1 ? 1.3 : 1), 135),
            melee({ damage: 7 * a.power, knockback: 14, hitstun: 36, blockstun: 16 }));
        }
        if (a.frame === 14) a.hitbox = null;
        return a.frame >= 26;
      },
      draw(ctx, f, a) {
        if (a.frame < 8 || a.frame > 20) return; // sound waves
        ctx.strokeStyle = 'rgba(255, 233, 168, 0.8)';
        ctx.lineWidth = 4;
        for (let i = 1; i <= 3; i++) {
          const r = (a.frame - 6) * 6 + i * 22;
          ctx.beginPath();
          ctx.arc(f.x + f.facing * 40, f.y - 128, r, f.facing > 0 ? -0.6 : Math.PI - 0.6, f.facing > 0 ? 0.6 : Math.PI + 0.6);
          ctx.stroke();
        }
      },
    }),
  };

  AR.SPECIALS = Object.freeze({ ...AR.SPECIALS, ...ZODIAC });
})(window.AR = window.AR || {});

// ---- js/skills/western-specials.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Special moves of the Western zodiac animals, each from its star sign: the
// fiery Ram of Aries, the Gemini twins, Libra (an air sign), the two fish of
// Pisces... (the rules for specials are in js/skills/specials.js). Added to
// AR.SPECIALS, so they work exactly like the originals: in fusions, ultimates,
// the CPU and the move lists.
(function (AR) {
  'use strict';

  const { skill, box, hitbox, melee, plant } = AR.specialKit;
  const { GROUND_Y, WIDTH } = AR.config;
  const BEAM_COLORS = ['#ff8fb1', '#ffd23c', '#8fd3ff'];
  const CLAMP_GUARD = [3, 36]; // frames the Crab's pincers are up, ready to catch

  // The Parrot's own squawk: two blasts, one high and one low. Mimic uses it
  // when there is nothing to copy (a Parrot facing another Mimic).
  const TWIN_SQUAWK = skill({
    name: 'Twin Squawk', desc: 'Squawk twice: one blast high, one low.', cooldown: 170, pose: 'bark', reach: [150, 600],
    update(f, a, world) {
      plant(f);
      const shots = a.power > 1 ? [8, 14, 20, 26] : [8, 16];
      const n = shots.indexOf(a.frame);
      if (n >= 0) {
        world.spawn({ owner: f, kind: 'squawk', x: f.x + f.facing * 50, y: f.y - (n % 2 ? 70 : 128), vx: f.facing * 11,
          w: 34, h: 34, life: 80,
          hit: { damage: 6 * a.power, knockback: 4, hitstun: 16, blockstun: 8, dir: f.facing } });
      }
      return a.frame >= shots[shots.length - 1] + 8;
    },
  });

  // The special a Parrot copies from this foe: its body's special (or its
  // other one, or the squawk, if that is a Mimic too).
  const copyFrom = (foe) => [foe?.skills?.special1, foe?.skills?.special2]
    .map((id) => AR.SPECIALS[id]).find((s) => s && s !== AR.SPECIALS.mimic) || TWIN_SQUAWK;
  const STAMPEDE = [2, 12, 22]; // frames a sheep sets off in the Ram's ultimate

  const WESTERN = {
    // Ram (Aries): in an ultimate, a flock of sheep stampedes along the floor too.
    hornUppercut: skill({
      name: 'Aries Uppercut', desc: 'Leap up horns-first like Aries. Sheep stampede in an ultimate.', cooldown: 210,
      pose: 'uppercut',
      reach: [0, 140],
      start(f, a) {
        if (f.grounded) { f.vy = -13 * (a.power > 1 ? 1.15 : 1); f.grounded = false; }
        f.vx = f.facing * 3;
      },
      update(f, a, world) {
        if (a.frame === 2) {
          a.hitbox = hitbox(box(0, 200, 80, 140), melee({ damage: 9 * a.power, knockback: 6, hitstun: 26, launch: 13 }));
        }
        if (a.power > 1 && STAMPEDE.includes(a.frame)) {
          if (a.frame === STAMPEDE[0]) a.from = { x: f.x, facing: f.facing }; // the flock runs from where the leap began
          const { x, facing } = a.from;
          world.spawn({ owner: f, kind: 'sheep', x: x - facing * 40, y: GROUND_Y - 24, vx: facing * 10,
            w: 56, h: 48, life: 140, groundOnly: true,
            hit: { damage: 1.5 * a.power, knockback: 8, hitstun: 8, blockstun: 6, dir: facing } });
        }
        if (a.frame === 16) a.hitbox = null;
        if ((f.grounded && a.frame > 4) || a.frame >= 50) { plant(f); return true; }
        return false;
      },
    }),

    // Parrot (Gemini, the twins): copies the foe's own special move, at the
    // Parrot's power (so in an ultimate it's a powered-up copy).
    mimic: skill({
      name: 'Gemini Mimic', desc: "Copy the foe's own special, like a Gemini twin.", cooldown: 160, pose: 'bark',
      reach: [0, 600],
      reachAgainst: (foe) => copyFrom(foe).reach, // the CPU uses it at the copied move's range
      start(f, a, world) {
        a.copy = copyFrom(world.opponent);
        a.pose = a.copy.pose;
        a.copy.start?.(f, a, world);
      },
      update: (f, a, world) => a.copy.update(f, a, world),
      draw: (ctx, f, a) => a.copy?.draw?.(ctx, f, a),
    }),

    // Crab (Cancer, the Moon's crab in its shell): a counter. The pincers go
    // up; a close attack that lands on them is caught and the Crab squeezes
    // back, and shots just bounce off. If nothing comes, a quick pinch.
    clawClamp: skill({
      name: 'Cancer Clamp', desc: 'Raise the pincers of Cancer: catch an attack and squeeze back.', cooldown: 220,
      pose: 'pincers', reach: [0, 160],
      update(f, a) {
        plant(f);
        if (a.caught) {
          a.caught++;
          if (a.caught === 3) {
            a.hitbox = hitbox(box(0, 170, 130, 150), melee({ damage: 11 * a.power, knockback: 8, hitstun: 30, launch: 12 }));
          }
          if (a.caught === 12) a.hitbox = null;
          return a.caught >= 24;
        }
        a.guarding = a.frame >= CLAMP_GUARD[0] && a.frame < CLAMP_GUARD[1];
        if (a.frame === CLAMP_GUARD[1]) a.hitbox = hitbox(box(10, 140, 90, 80), melee({ damage: 6 * a.power, knockback: 5, hitstun: 18 }));
        if (a.frame === CLAMP_GUARD[1] + 6) a.hitbox = null;
        return a.frame >= CLAMP_GUARD[1] + 14;
      },
      // A hit landed on the raised pincers (see js/combat/resolve.js).
      counter(f, a, att, hit) {
        a.guarding = false;
        if (hit.melee || hit.name) a.caught = 1; // close enough to squeeze back
        return 'counter';
      },
    }),

    // Unicorn (Virgo)
    hornBeam: skill({
      name: 'Starlight Beam', desc: "Shine Virgo's brightest star from the horn in a long beam.", cooldown: 200, pose: 'breath',
      reach: [120, 380],
      update(f, a) {
        plant(f);
        if (a.frame === 10) {
          a.hitbox = hitbox(box(30, 150, 340 * (a.power > 1 ? 1.3 : 1), 24),
            melee({ damage: 9 * a.power, knockback: 7, hitstun: 22, blockstun: 12 }));
        }
        if (a.frame === 18) a.hitbox = null;
        return a.frame >= 26;
      },
      draw(ctx, f, a) {
        if (a.frame < 10 || a.frame >= 18) return;
        const length = 340 * (a.power > 1 ? 1.3 : 1);
        const x = f.facing > 0 ? f.x + 30 : f.x - 30 - length;
        BEAM_COLORS.forEach((color, i) => {
          ctx.fillStyle = color;
          ctx.fillRect(x, f.y - 150 + i * 8, length, 8);
        });
      },
    }),

    // Wolf (Libra): spirit wolves run in from both edges of the arena, like the
    // two pans of the scales. flank: the one from behind hits a foe's back, so
    // blocking the Wolf doesn't stop it. They run along the floor: a jump clears them.
    packHowl: skill({
      name: 'Libra Pack Howl', desc: 'Howl in spirit wolves from both sides, like the two scales.', cooldown: 320,
      pose: 'bark', reach: [150, 900], flank: true,
      update(f, a, world) {
        plant(f);
        if ((a.power > 1 ? [10, 28] : [10]).includes(a.frame)) {
          for (const dir of [1, -1]) {
            world.spawn({ owner: f, kind: 'spiritWolf', x: dir > 0 ? -60 : WIDTH + 60, y: GROUND_Y - 26, vx: dir * 10,
              w: 64, h: 44, life: 160, groundOnly: true,
              hit: { damage: 4 * a.power, knockback: 7, hitstun: 20, blockstun: 10, dir } });
          }
        }
        return a.frame >= (a.power > 1 ? 42 : 24);
      },
    }),

    // Scorpion (Scorpio)
    tailSting: skill({
      name: 'Scorpio Sting', desc: 'Strike over your head with the sting of Scorpio. Poisons.', cooldown: 200, pose: 'sting',
      reach: [60, 210],
      update(f, a) {
        plant(f);
        if (a.frame === 10) {
          a.hitbox = hitbox(box(40, 170, 130, 90), melee({ damage: 6 * a.power, knockback: 5, hitstun: 22,
            onHit: (att, def) => AR.status.poison(def, 14 * a.power, 180) }));
        }
        if (a.frame === 18) a.hitbox = null;
        return a.frame >= 28;
      },
    }),

    // Dolphin (Aquarius): a wave that rolls along the floor.
    tidalWave: skill({
      name: "Water Bearer's Wave", desc: 'Pour a wave along the floor like Aquarius, the water bearer.', cooldown: 150,
      pose: 'charge', reach: [100, 550],
      update(f, a, world) {
        plant(f);
        if (a.frame === 10) {
          const size = a.power > 1 ? 1.4 : 1;
          world.spawn({ owner: f, kind: 'wave', x: f.x + f.facing * 50, y: GROUND_Y - 25 * size, vx: f.facing * 7,
            w: 60 * size, h: 50 * size, life: 80,
            hit: { damage: 9 * a.power, knockback: 6, hitstun: 24, blockstun: 12, launch: 8, dir: f.facing } });
        }
        return a.frame >= 24;
      },
    }),

    // Fish (Pisces): the two fish of Pisces swim apart, tied together: one
    // bubble drifts forward, the other swims backward, turns and follows it
    // (two of each in an ultimate).
    bubbleBurst: skill({
      name: 'Twin Fish Bubbles', desc: 'Two bubbles swim apart like the fish of Pisces, then meet.', cooldown: 200,
      pose: 'throw', reach: [100, 500],
      update(f, a, world) {
        plant(f);
        if (a.frame === 8) {
          const bubbles = a.power > 1 ? [[128, 4.5, 1], [80, 3.5, 1], [128, 4.5, -1], [80, 3.5, -1]] : [[128, 4.5, 1], [80, 3.5, -1]];
          for (const [height, speed, way] of bubbles) {
            // The backward fish slows, turns round and swims forward (ax pulls it forward).
            const back = way < 0;
            world.spawn({ owner: f, kind: 'bubble', x: f.x + f.facing * way * 45, y: f.y - height,
              vx: f.facing * (back ? -2.5 : speed), ax: back ? f.facing * 0.12 : 0, maxSpeed: speed, vy: -0.2,
              w: 36, h: 36, life: back ? 160 : 110,
              hit: { damage: 5 * a.power, knockback: 5, hitstun: 20, blockstun: 10, dir: f.facing } });
          }
        }
        return a.frame >= 22;
      },
    }),
  };

  AR.SPECIALS = Object.freeze({ ...AR.SPECIALS, ...WESTERN });
})(window.AR = window.AR || {});

// ---- js/skills/projectiles.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Projectiles: eggs, venom, quills, ground shockwaves, fireballs, banana peels,
// sound blasts, gusts of wind, water drops, bubbles, waves, arrows, sheep, spirit
// wolves and the Dragon's pearl (which steers after its target: chase, speed, steer).
// (x, y) is the centre. They vanish when they hit, land, leave the arena or expire,
// except ones that rest (a banana peel): those lie on the floor until they expire.
(function (AR) {
  'use strict';

  const { WIDTH, GROUND_Y } = AR.config;
  const D = AR.draw;

  AR.createProjectile = (p) => ({ vy: 0, gravity: 0, w: 20, h: 20, life: 120, dead: false, ...p });

  AR.projectileBox = (p) => ({ x: p.x - p.w / 2, y: p.y - p.h / 2, w: p.w, h: p.h });

  AR.updateProjectile = function (p) {
    // ax: a push sideways each frame (a bubble that turns round), up to maxSpeed.
    if (p.ax) p.vx = Math.max(-p.maxSpeed, Math.min(p.maxSpeed, p.vx + p.ax));
    // chase: turn a little towards the target's middle each frame, at `speed`.
    // (Only square roots: every browser computes them exactly the same, for online play.)
    if (p.chase) {
      const dx = p.chase.x - p.x;
      const dy = p.chase.y - p.chase.h / 2 - p.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      p.vx += ((dx / d) * p.speed - p.vx) * p.steer;
      p.vy += ((dy / d) * p.speed - p.vy) * p.steer;
    }
    p.vy += p.gravity;
    p.x += p.vx;
    p.y += p.vy;
    if (p.rests && p.y + p.h / 2 >= GROUND_Y) Object.assign(p, { y: GROUND_Y - p.h / 2, vx: 0, vy: 0, gravity: 0 });
    const offStage = p.x < -100 || p.x > WIDTH + 100 || p.y + p.h / 2 > GROUND_Y + 1;
    if (--p.life <= 0 || offStage) p.dead = true;
  };

  function rotated(ctx, p, drawShape) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.atan2(p.vy, p.vx));
    drawShape();
    ctx.restore();
  }

  const DRAW = {
    egg: (ctx, p) => rotated(ctx, p, () => D.ellipse(ctx, 0, 0, p.h / 2, p.w / 2, '#fffaf0')),
    venom: (ctx, p) => rotated(ctx, p, () => {
      D.ellipse(ctx, 0, 0, p.w / 2, p.h / 2, '#9be15d');
      D.circle(ctx, -6, -2, 4, '#d9ffb0');
    }),
    quill: (ctx, p) => rotated(ctx, p, () => D.poly(ctx, [[-11, -3], [11, 0], [-11, 3]], '#eadbbd')),
    fire: (ctx, p) => rotated(ctx, p, () => {
      D.ellipse(ctx, -6, 0, p.w / 2 + 4, p.h / 2, '#ff6b2c');
      D.ellipse(ctx, 2, 0, p.w / 3, p.h / 3, '#ffd23c');
    }),
    peel: (ctx, p) => {
      D.poly(ctx, [[p.x - 14, p.y + 8], [p.x - 4, p.y - 8], [p.x, p.y + 2], [p.x + 4, p.y - 8], [p.x + 14, p.y + 8]], '#ffe04a');
    },
    arrow: (ctx, p) => rotated(ctx, p, () => {
      D.line(ctx, -18, 0, 14, 0, '#8b5a2b', 3);
      D.poly(ctx, [[14, -5], [24, 0], [14, 5]], '#d9d9e0');
      D.poly(ctx, [[-20, -6], [-12, 0], [-20, 6], [-16, 0]], '#ff6b5a');
    }),
    squawk: (ctx, p) => {
      const s = Math.sign(p.vx) || 1;
      for (const r of [8, 16]) {
        D.stroke(ctx, '#ffe9a8', 4, (c) => c.arc(p.x - s * 8, p.y, r, s > 0 ? -0.8 : Math.PI - 0.8, s > 0 ? 0.8 : Math.PI + 0.8));
      }
    },
    gust: (ctx, p) => {
      for (const i of [-1, 0, 1]) {
        D.stroke(ctx, 'rgba(230, 245, 255, 0.85)', 4, (c) => c.arc(p.x, p.y + (i * p.h) / 3, p.w / 3, 0, Math.PI * 1.5));
      }
    },
    water: (ctx, p) => {
      D.circle(ctx, p.x, p.y, p.w / 2, '#5ab8ff');
      D.circle(ctx, p.x - 3, p.y - 3, p.w / 6, '#d6f0ff');
    },
    pearl: (ctx, p) => {
      for (let i = 3; i >= 1; i--) { // a flaming trail behind it
        D.circle(ctx, p.x - p.vx * i * 3, p.y - p.vy * i * 3, (p.w / 2) * (1 - i * 0.2), i % 2 ? '#ff6b2c' : '#ffd23c');
      }
      D.circle(ctx, p.x, p.y, p.w / 2, '#fff1b8');
      D.circle(ctx, p.x - p.w / 6, p.y - p.w / 6, p.w / 8, '#ffffff');
    },
    bubble: (ctx, p) => {
      D.circle(ctx, p.x, p.y, p.w / 2, 'rgba(160, 220, 255, 0.45)');
      D.circle(ctx, p.x - p.w / 6, p.y - p.w / 6, p.w / 8, '#ffffff');
    },
    wave: (ctx, p) => {
      const s = Math.sign(p.vx) || 1;
      const [back, front, top] = [p.x - (s * p.w) / 2, p.x + (s * p.w) / 2, p.y - p.h / 2];
      D.poly(ctx, [[back, GROUND_Y], [back + s * p.w * 0.2, top + p.h * 0.4], [p.x + s * p.w * 0.15, top],
        [front, top + p.h * 0.3], [p.x + s * p.w * 0.2, top + p.h * 0.35], [front, GROUND_Y]], '#5ab8ff');
      D.circle(ctx, p.x + s * p.w * 0.1, top + p.h * 0.25, p.h * 0.1, '#d6f0ff');
    },
    // A running sheep (the Ram's stampede): woolly puffs, a dark head and legs.
    sheep: (ctx, p) => {
      const s = Math.sign(p.vx) || 1;
      const step = Math.sin(p.x / 9) * 5;
      for (const dx of [-14, 10]) D.line(ctx, p.x + s * dx, p.y + 8, p.x + s * (dx + step), p.y + 24, '#3a2a2a', 4);
      for (const [dx, dy] of [[-16, 0], [0, -8], [14, 0], [0, 6], [-6, -4]]) D.circle(ctx, p.x + s * dx, p.y + dy, 13, '#f4efe6');
      D.ellipse(ctx, p.x + s * 26, p.y - 6, 9, 11, '#3a2a2a');
      D.circle(ctx, p.x + s * 29, p.y - 9, 2, '#ffffff');
    },
    // A running spirit wolf (the Wolf's howl): pale blue and see-through.
    spiritWolf: (ctx, p) => {
      const s = Math.sign(p.vx) || 1;
      const step = Math.sin(p.x / 10) * 6;
      const glow = '#d8e9ff';
      ctx.save();
      ctx.globalAlpha = 0.8;
      for (const dx of [-16, 12]) D.line(ctx, p.x + s * dx, p.y + 6, p.x + s * (dx + step), p.y + 24, '#bcd8ff', 5);
      D.ellipse(ctx, p.x - s * 30, p.y - 6, 15, 6, glow, -s * 0.4); // tail
      D.ellipse(ctx, p.x, p.y, 26, 13, glow);                        // body
      D.poly(ctx, [[p.x + s * 20, p.y - 18], [p.x + s * 25, p.y - 34], [p.x + s * 31, p.y - 19]], glow); // ear
      D.circle(ctx, p.x + s * 26, p.y - 10, 11, glow);               // head
      D.ellipse(ctx, p.x + s * 38, p.y - 6, 9, 5, glow);             // snout
      D.circle(ctx, p.x + s * 29, p.y - 12, 2, '#3a6fd8');           // eye
      ctx.restore();
    },
    shock: (ctx, p) => {
      const top = p.y - p.h / 2;
      D.poly(ctx, [[p.x - p.w / 2, GROUND_Y], [p.x - p.w / 4, top + 8], [p.x, top],
        [p.x + p.w / 4, top + 12], [p.x + p.w / 2, GROUND_Y]], '#a5673a');
    },
  };

  AR.drawProjectile = (ctx, p) => DRAW[p.kind](ctx, p);
  AR.PROJECTILE_KINDS = Object.freeze(Object.keys(DRAW));
})(window.AR = window.AR || {});

// ---- js/skills/describe.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Plain-words descriptions of everything a fighter can do, for the select
// screen: each row is labelled with what kind of ability it is.
//   SPECIAL  - a move you trigger with its button; recharges after use
//   ULTIMATE - a super move; needs a full meter
//   TRAIT    - a passive ability: always on, nothing to press
(function (AR) {
  'use strict';

  const seconds = (frames) => `${Math.round(frames / 6) / 10}s`;

  AR.ABILITY_KINDS = Object.freeze({
    SPECIAL: 'Special move: press its button to use it.',
    ULTIMATE: 'Super move: needs a full meter, which fills as you fight.',
    TRAIT: 'Passive trait: always on, nothing to press.',
  });

  function special(f, slot) {
    const sk = AR.SPECIALS[f.skills[slot]];
    const facts = [sk.desc];
    if (sk.breaksBlock) facts.push('Breaks blocks: grabs a blocking foe and throws them up.');
    facts.push(`Recharges in ${seconds(sk.cooldown * f.cooldownScale)}.`);
    return { kind: 'SPECIAL', slot, name: sk.name, facts };
  }

  function ultimate(f) {
    const names = f.ultimate.steps.map((s) => AR.SPECIALS[s.skill].name);
    const what = names.length > 1 ? `Powered-up ${names.join(', then ')}.` : `A giant, powered-up ${names[0]}.`;
    return { kind: 'ULTIMATE', slot: 'ultimate', name: f.ultimate.name, facts: [what, 'Cannot be stopped once it starts.'] };
  }

  const trait = (t) => ({ kind: 'TRAIT', slot: null, name: t.name, facts: [t.desc] });

  // The rows for a fighter, in the order shown: specials, ultimate, traits.
  AR.describeFighter = (f) => [
    ...['special1', 'special2'].filter((s) => f.skills[s]).map((s) => special(f, s)),
    ...(f.ultimate ? [ultimate(f)] : []),
    ...f.traits.map(trait),
  ];
})(window.AR = window.AR || {});

// ---- js/fighters/physics.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Gravity, floor, floating platforms, walls, and keeping two fighters from overlapping.
// Works on any "body": { x, y, vx, vy, w, h, grounded } where (x, y) is the feet.
// On a platform, body.platform is its index; body.drop counts down the frames
// it falls through platforms after dropping on purpose.
(function (AR) {
  'use strict';

  const { WIDTH, GROUND_Y, GRAVITY, WALL_MARGIN } = AR.config;
  const { clamp } = AR.math;

  const minX = (b) => b.w / 2 + WALL_MARGIN;
  const maxX = (b) => WIDTH - b.w / 2 - WALL_MARGIN;
  const atWall = (b) => b.x <= minX(b) || b.x >= maxX(b);
  const keepOnStage = (b) => { b.x = clamp(b.x, minX(b), maxX(b)); };
  const over = (p, x) => x >= p.x1 && x <= p.x2;

  function land(b, y, platform) {
    b.y = y;
    b.vy = 0;
    b.grounded = true;
    b.platform = platform;
    return true;
  }

  AR.physics = Object.freeze({
    keepOnStage,

    // The height of whatever is under x at or below y: a platform, or the floor.
    surfaceBelow(x, y, platforms = []) {
      return platforms.reduce((best, p) => (over(p, x) && p.y >= y - 1 && p.y < best ? p.y : best), GROUND_Y);
    },

    // Moves the body one frame. Returns true on the frame it lands. A body
    // standing on a platform that walks off its end starts falling.
    step(b, platforms = []) {
      const fromY = b.y;
      if (b.drop > 0) b.drop--;
      if (!b.grounded) b.vy += GRAVITY;
      b.x += b.vx;
      b.y += b.vy;
      keepOnStage(b);
      if (!b.grounded) {
        // Falling onto a platform from above (never from below, or while dropping through).
        if (b.vy > 0 && !(b.drop > 0)) {
          const i = platforms.findIndex((p) => fromY <= p.y && b.y >= p.y && over(p, b.x));
          if (i >= 0) return land(b, platforms[i].y, i);
        }
        if (b.y >= GROUND_Y) return land(b, GROUND_Y, null);
      } else if (b.platform != null && !(platforms[b.platform] && over(platforms[b.platform], b.x))) {
        b.grounded = false; // walked off the end
        b.platform = null;
        b.vy = 0;
      }
      return false;
    },

    // Push two bodies apart sideways so they never stand inside each other
    // (except during a move that passes over the foe: the Rabbit's vault).
    separate(a, b) {
      if (a.action?.passThrough || b.action?.passThrough) return;
      const minGap = (a.w + b.w) / 2;
      const overlapX = minGap - Math.abs(a.x - b.x);
      const overlapY = a.y - a.h < b.y && b.y - b.h < a.y;
      if (overlapX <= 0 || !overlapY) return;

      // dir: which way `a` gets pushed (-1 left, +1 right).
      const dir = a.x !== b.x ? Math.sign(a.x - b.x) : -a.facing;
      a.x += (dir * overlapX) / 2;
      b.x -= (dir * overlapX) / 2;
      keepOnStage(a);
      keepOnStage(b);

      // If one was pinned against a wall, the other takes the whole push.
      if (Math.abs(a.x - b.x) < minGap) {
        if (atWall(a)) b.x = a.x - dir * minGap;
        else a.x = b.x + dir * minGap;
        keepOnStage(a);
        keepOnStage(b);
      }
    },
  });
})(window.AR = window.AR || {});

// ---- js/fighters/actions.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Starting actions: ultimate, specials, throw, punch/kick (checked in that order),
// and following up a move that connected with a stronger one (a chain).
(function (AR) {
  'use strict';

  const SLOTS = ['special1', 'special2'];

  // A kick's box stretches with the fighter's kick reach (the Flamingo's long legs).
  const reachOf = (f, move) => (move.kind === 'kick' && f.stats.kickReach !== 1
    ? { ...move.box, w: move.box.w * f.stats.kickReach } : move.box);

  function startAttack(f, name) {
    const move = AR.MOVES[name];
    f.attack = { move, frame: 0, hitbox: { box: reachOf(f, move), hit: { ...move, melee: true }, connected: false } };
    f.state = 'attack';
  }

  // step: { skill: special id, power }. armor: can't be knocked out of it.
  function startSkill(f, step, armor, world) {
    const skill = AR.SPECIALS[step.skill];
    f.state = 'special';
    f.attack = null;
    f.action = { skill, power: step.power, armor, frame: 0, hitbox: null, data: {} };
    skill.start?.(f, f.action, world);
  }

  AR.actions = Object.freeze({
    // Returns true if something started. above: only moves of a higher chain
    // rank than this may start (following up a move that connected).
    tryStart(f, input, world, above = 0) {
      const p = input.pressed;
      if (p.ultimate && f.ultimate && f.meter >= AR.config.METER_MAX) {
        f.meter = 0;
        const [first, ...rest] = f.ultimate.steps;
        f.actionQueue = rest; // a hybrid's ultimate chains both parents' specials
        world.announce(f.ultimate.name);
        startSkill(f, first, true, world);
        return true;
      }
      for (const slot of SLOTS) {
        const id = f.skills[slot];
        if (p[slot] && id && f.cooldowns[slot] <= 0) {
          f.cooldowns[slot] = Math.round(AR.SPECIALS[id].cooldown * f.cooldownScale);
          f.actionQueue = [];
          startSkill(f, { skill: id, power: 1 }, false, world);
          return true;
        }
      }
      if (above === 0 && p.light && p.heavy && f.grounded) { startAttack(f, 'throw'); return true; }
      // Up or down held with the button picks an uppercut, crouch punch, high kick or sweep.
      const kind = p.heavy ? 'kick' : p.light ? 'punch' : null;
      if (!kind || AR.CHAIN_RANK[kind] <= above) return false;
      startAttack(f, AR.pickMove(kind, input.held));
      return true;
    },

    // During a punch or kick: the other button pressed just after makes it a
    // throw; once it has connected, a stronger move can follow at once (a chain).
    tryFollowUp(f, input, world) {
      const a = f.attack;
      const p = input.pressed;
      const other = a.move.kind === 'punch' ? p.heavy : a.move.kind === 'kick' ? p.light : false;
      if (other && a.frame < AR.THROW_WINDOW && f.grounded && !a.hitbox.connected) { startAttack(f, 'throw'); return true; }
      const rank = AR.CHAIN_RANK[a.move.kind];
      return Boolean(rank && a.hitbox.connected) && AR.actions.tryStart(f, input, world, rank);
    },

    // A special ended: run the next queued step of an ultimate, or go back to normal.
    finish(f, world) {
      const next = f.actionQueue.shift();
      if (next) return startSkill(f, next, f.action.armor, world);
      f.action = null;
      f.state = f.grounded ? 'idle' : 'air';
    },
  });
})(window.AR = window.AR || {});

// ---- js/fighters/dash.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The dash: tap left or right twice quickly on the ground for a short burst of
// speed, towards the foe (dash in) or away (back off). A punch, kick or special
// can come straight out of it after the first few frames. Worked out only from
// the buttons each frame, so online games stay in step.
(function (AR) {
  'use strict';

  const DOUBLE_TAP = 12;   // frames allowed between the two taps
  const FRAMES = 14;       // how long a dash lasts
  const ACT_AFTER = 4;     // frames before an attack can cut the dash short
  const SPEED = 2.6;       // times the fighter's walk speed, easing off at the end
  const SIDES = Object.freeze([['left', -1], ['right', 1]]);

  AR.DASH = Object.freeze({ DOUBLE_TAP, FRAMES, ACT_AFTER, SPEED });

  AR.dash = Object.freeze({
    // Notes taps of left/right. Returns the dash direction (-1 or 1) on the
    // second tap of the same side in time, else 0.
    tapped(f, input) {
      for (const [button, dir] of SIDES) {
        if (!input.pressed[button]) continue;
        const again = f.lastTap && f.lastTap.dir === dir && f.age - f.lastTap.at <= DOUBLE_TAP;
        f.lastTap = again ? null : { dir, at: f.age };
        if (again) return dir;
      }
      return 0;
    },

    start(f, dir) {
      f.dash = { dir, frame: 0 };
      f.state = 'dash';
      f.vx = dir * f.stats.speed * SPEED; // off at full speed straight away
    },

    // The 'dash' state, every frame.
    update(f, input, world) {
      const d = f.dash;
      d.frame++;
      if (d.frame > ACT_AFTER && AR.actions.tryStart(f, input, world)) { f.dash = null; return; }
      const ease = d.frame > FRAMES - 4 ? (FRAMES - d.frame) / 4 : 1;
      f.vx = d.dir * f.stats.speed * SPEED * ease;
      if (d.frame >= FRAMES) {
        f.dash = null;
        f.state = 'idle';
      }
    },
  });
})(window.AR = window.AR || {});

// ---- js/fighters/states.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The fighter state machine: one rule per state. Each runs once per frame
// with (fighter, input, world).
(function (AR) {
  'use strict';

  const MAX_SKILL_FRAMES = 240; // safety net: no special can run forever

  const axis = (held) => (held.right ? 1 : 0) - (held.left ? 1 : 0);
  const settle = (f) => (f.grounded ? 'idle' : 'air');
  const STOPPED = 0.05; // a slide slower than this (pixels per frame) stops, rather than creeping forever
  // Slows a slide on the ground by share k each frame, down to a stop.
  function slowDown(f, k) {
    if (!f.grounded) return;
    f.vx *= k;
    if (Math.abs(f.vx) < STOPPED) f.vx = 0;
  }

  function jump(f, power) {
    f.vy = -f.stats.jump * power;
    f.grounded = false;
    f.state = 'air';
  }

  // A jump leaves the ground a few frames after jump is pressed. Punch or kick in
  // that moment makes an attack instead (on a keyboard, W is both jump and aim
  // up: W then punch is an uppercut), so the two keys needn't land on the same frame.
  const TAKE_OFF = 3;
  function takeOff(f, input, world) {
    if (AR.actions.tryStart(f, input, world)) { if (f.state === 'attack') f.vx = 0; return; }
    if (++f.squat >= TAKE_OFF) jump(f, 1);
  }

  // Down tapped twice quickly while standing on a platform: drop through it.
  const DROP_TAP = 14;   // frames allowed between the two taps
  const DROP_FRAMES = 10; // frames the dropping fighter ignores platforms
  function dropTapped(f, input) {
    if (!input.pressed.down) return false;
    const again = f.lastDown !== null && f.age - f.lastDown <= DROP_TAP;
    f.lastDown = again ? null : f.age;
    return again && f.platform != null;
  }
  function drop(f) {
    Object.assign(f, { grounded: false, platform: null, drop: DROP_FRAMES, vy: 1, vx: 0, state: 'air' });
  }

  function onGround(f, input, world) {
    if (AR.actions.tryStart(f, input, world)) { if (f.state === 'attack') f.vx = 0; return; }
    if (dropTapped(f, input)) return drop(f);
    if (input.held.block) { f.vx = 0; f.state = 'block'; return; }
    const dash = AR.dash.tapped(f, input); // left or right tapped twice (js/fighters/dash.js)
    if (dash) return AR.dash.start(f, dash);
    const dir = axis(input.held);
    f.vx = dir * f.stats.speed;
    if (input.pressed.jump) { f.state = 'takeoff'; f.squat = 0; return; }
    f.state = dir ? 'walk' : 'idle';
  }

  function inAir(f, input, world) {
    if (AR.actions.tryStart(f, input, world)) return; // air actions keep their momentum
    const s = f.stats;
    f.vx = AR.math.clamp(f.vx + axis(input.held) * s.airControl, -s.speed, s.speed);
    if (input.pressed.jump && f.airJumpsLeft > 0) {
      f.airJumpsLeft--;
      jump(f, 0.85);
    }
  }

  function block(f, input, world) {
    f.vx = 0;
    if (AR.actions.tryStart(f, input, world)) return;
    if (!input.held.block) f.state = 'idle';
  }

  function attack(f, input, world) {
    slowDown(f, 0.7);
    if (AR.actions.tryFollowUp(f, input, world)) { if (f.state === 'attack') f.vx = 0; return; }
    if (++f.attack.frame >= AR.moveLength(f.attack.move)) {
      f.attack = null;
      f.state = settle(f);
    }
  }

  function special(f, input, world) {
    const a = f.action;
    a.frame++;
    if (a.skill.update(f, a, world) || a.frame > MAX_SKILL_FRAMES) AR.actions.finish(f, world);
  }

  // A blocker still holding block stays in their block when blockstun ends, so
  // a follow-up hit on that very frame is blocked too (not let through).
  function stunned(f, input) {
    slowDown(f, 0.85);
    if (--f.stun > 0) return;
    f.state = f.state === 'blockstun' && f.grounded && input.held.block ? 'block' : settle(f);
  }

  // Knocked down: lies on the floor a moment, out of reach of every hit, then
  // gets up. While down it can choose how: jump to spring up quickly, or hold
  // away from the foe to roll back first (out of the foe's reach).
  const DOWN_FRAMES = 36;
  const WAKE = Object.freeze({ quick: 12, roll: 7, rollFrames: 24 }); // frames left after a quick rise; roll speed; roll length
  AR.DOWN = Object.freeze({ FRAMES: DOWN_FRAMES, WAKE });
  function lyingDown(f, input, world) {
    if (!f.woke && f.stun > WAKE.quick) {
      const away = Math.sign(f.x - world.opponent.x) || -f.facing;
      if (input.pressed.jump) {
        Object.assign(f, { woke: 'quick', stun: WAKE.quick });
        AR.inputBuffer.clear(f); // the press is spent getting up
      } else if (axis(input.held) === away) Object.assign(f, { woke: 'roll', vx: away * WAKE.roll, stun: Math.min(f.stun, WAKE.rollFrames) });
    }
    slowDown(f, f.woke === 'roll' ? 0.97 : 0.8);
    if (--f.stun <= 0) { f.state = settle(f); f.woke = null; }
  }

  // Its finisher (js/combat/finishers.js): the pose, then back to celebrating.
  function finishing(f) {
    f.vx = 0;
    if (++f.finish.frame >= AR.FINISH.length) Object.assign(f, { state: settle(f), cheer: 0 });
  }

  // Grab and throw (js/combat/throws.js): the thrower holds the foe up, and
  // holding back (away from the foe) means it will throw them behind it.
  function throwing(f, input) {
    f.vx = 0;
    f.hold.frame++;
    const dir = axis(input.held);
    if (dir) f.hold.back = dir === -f.facing;
  }
  // Held up in the thrower's arms, until thrown (or let go, if the thrower is hit).
  function held(f) {
    if (f.heldBy?.state === 'throwing') return AR.throws.place(f);
    f.heldBy = null;
    f.state = 'air';
  }

  function knockedOut(f) {
    slowDown(f, 0.9);
  }

  AR.FIGHTER_STATES = Object.freeze({
    idle: onGround, walk: onGround, takeoff: takeOff, dash: AR.dash.update, air: inAir, block, attack, special,
    hitstun: stunned, blockstun: stunned, down: lyingDown, throwing, held, finishing, ko: knockedOut,
  });

  // States in which a fighter automatically turns to face the opponent.
  AR.FACING_STATES = new Set(['idle', 'walk', 'block']);
  // States that turn into falling when the fighter walks off a platform.
  AR.FALL_STATES = new Set(['idle', 'walk', 'takeoff', 'block', 'dash']);
  AR.DROP = Object.freeze({ TAP: DROP_TAP, FRAMES: DROP_FRAMES });
  AR.TAKE_OFF = TAKE_OFF;
})(window.AR = window.AR || {});

// ---- js/fighters/buffer.js ----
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

// ---- js/fighters/fighter.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// A fighter is plain data; js/fighters/states.js holds the rules that move it.
(function (AR) {
  'use strict';

  const DEFAULT_STATS = Object.freeze({
    hp: 100,         // max health
    power: 1,        // damage multiplier
    speed: 5,        // walk speed, pixels per frame
    jump: 18,        // jump launch speed
    airJumps: 0,     // extra jumps in mid-air (the Wings trait adds one)
    airControl: 0.6, // how much you can steer while airborne
    meterGain: 1,    // how fast the ultimate meter fills (the Stamina trait raises it)
    kickReach: 1,    // how far kicks reach (the Long Legs trait raises it)
  });

  const NO_KIT = Object.freeze({
    skills: Object.freeze({ special1: null, special2: null }),
    traits: Object.freeze([]),
    ultimate: null,
    cooldownScale: 1,
  });

  // Put a fighter back to full health at a start position (new round), its
  // injuries and marks healed (js/combat/injuries.js). The ultimate meter is kept between rounds.
  AR.resetFighter = function (f, x, facing) {
    Object.assign(f, {
      x, y: AR.config.GROUND_Y, vx: 0, vy: 0, facing,
      hp: f.stats.hp, grounded: true, airJumpsLeft: f.stats.airJumps,
      state: 'idle', attack: null, action: null, actionQueue: [], stun: 0, flash: 0, age: 0,
      cooldowns: { special1: 0, special2: 0 }, poison: null, guard: 0, guardRest: 0, dash: null, lastTap: null,
      platform: null, drop: 0, lastDown: null, squat: 0,
      buffered: {},   // presses remembered a few frames (js/fighters/buffer.js)
      comboTaken: 0,  // hits taken in the combo now landing on it (later ones do less damage)
      launched: false, // knocked into the air by the last hit: lands knocked down
      hold: null, heldBy: null, // grab and throw: whom it holds, or who holds it (js/combat/throws.js)
      juggle: 0,    // hits taken in the air since it last stood (js/combat/hits.js)
      woke: null,   // knocked down: how it chose to get up ('quick' or 'roll'), if it chose
      finish: null, // its finisher while it plays (js/combat/finishers.js)
      cheer: null, // frames since winning the round (the victory animation, js/animals/victory.js)
    });
    AR.injuries.heal(f);
    return f;
  };

  // look: how it is drawn. kit: skills, traits, ultimate (from js/animals/fusion.js).
  AR.createFighter = function ({ name, x, facing = 1, stats = {}, look = null, kit = NO_KIT }) {
    const s = { ...DEFAULT_STATS, ...stats };
    const f = { name, look, stats: s, maxHp: s.hp, w: 80, h: 150, meter: 0, ...NO_KIT, ...kit };
    return AR.resetFighter(f, x, facing);
  };

  function onLand(f) {
    f.airJumpsLeft = f.stats.airJumps;
    // Knocked into the air, still reeling: hits the floor and lies there a moment (js/fighters/states.js).
    if (f.state === 'hitstun' && f.launched) Object.assign(f, { state: 'down', stun: AR.DOWN.FRAMES, vx: f.vx * 0.5, woke: null });
    f.launched = false;
    f.juggle = 0;
    if (f.state === 'air' || f.state === 'attack') {
      f.state = 'idle';
      f.attack = null;
    }
  }

  AR.updateFighter = function (f, input, world) {
    f.age++; // drives idle breathing, walk cycle, wing flaps
    if (f.flash > 0) f.flash--;
    for (const slot in f.cooldowns) if (f.cooldowns[slot] > 0) f.cooldowns[slot]--;
    AR.status.tick(f);
    if (f.grounded && AR.FACING_STATES.has(f.state)) f.facing = world.opponent.x >= f.x ? 1 : -1;
    const was = AR.inputBuffer.snapshot(f);
    AR.FIGHTER_STATES[f.state](f, AR.inputBuffer.with(f, input), world);
    AR.inputBuffer.tick(f, was);
    AR.guard.tick(f);
    for (const t of f.traits) t.update?.(f, input);
    if (f.state === 'held') return; // held up in the air: no falling until thrown
    const wasGrounded = f.grounded;
    if (AR.physics.step(f, world.platforms)) onLand(f);
    else if (wasGrounded && !f.grounded) onFall(f);
  };

  // Walked (or dashed, or got pushed) off the end of a platform.
  function onFall(f) {
    if (!AR.FALL_STATES.has(f.state)) return; // attacks and specials play out, then settle
    f.state = 'air';
    f.dash = null;
  }
})(window.AR = window.AR || {});

// ---- js/animals/roster.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The animal roster: pure data. Stats are compared to an average fighter:
// hp 100, power 1, speed 5, jump 18.
//   adjective - its name as the 2nd animal of a fusion: Chicken -> "Flying" Pig
//   parts     - body parts from js/animals/parts.js that make up its look
//   signature - the parts it passes on when fused into another animal
//   special   - its special move (js/skills/specials.js)
//   trait     - its passive ability (js/skills/traits.js)
//   ult       - ultimate name pieces: 2nd animal's first word + 1st animal's second
//               word, so Pig + Chicken's ultimate is "Sky Meteor"
(function (AR) {
  'use strict';

  const animal = (a) => Object.freeze({ ...a, stats: Object.freeze(a.stats), colors: Object.freeze(a.colors) });

  AR.ROSTER = Object.freeze([
    animal({
      id: 'pig', name: 'Pig', adjective: 'Snorting', blurb: 'Tough and heavy. Hard to knock out.',
      stats: { hp: 130, power: 1.15, speed: 4.8, jump: 16 },
      colors: { body: '#f6a5b8', belly: '#fbd3dc', accent: '#e07a94', detail: '#b8506d' },
      parts: ['curlyTail', 'pigEars', 'snout'], signature: ['curlyTail', 'snout'],
      special: 'mudSlam', trait: 'thickHide', ult: ['Hog', 'Meteor'],
    }),
    animal({
      id: 'chicken', name: 'Chicken', adjective: 'Flying', blurb: 'Light and fragile, but it can jump twice.',
      stats: { hp: 109, power: 1.02, speed: 5.5, jump: 19 },
      colors: { body: '#fdf6e3', belly: '#ffffff', accent: '#f2a33a', detail: '#e23b3b' },
      parts: ['tailFeathers', 'comb', 'wings', 'beak', 'wattle'], signature: ['wings'],
      special: 'eggToss', trait: 'wings', ult: ['Sky', 'Barrage'],
    }),
    animal({
      id: 'lion', name: 'Lion', adjective: 'Roaring', blurb: 'Hits hard and moves fast.',
      stats: { hp: 91, power: 0.9, speed: 5.5, jump: 18 },
      colors: { body: '#e3a64e', belly: '#f6d9a0', accent: '#9a531f', detail: '#3b2412' },
      parts: ['lionTail', 'mane', 'catEars', 'lionMuzzle'], signature: ['mane'],
      special: 'pounce', trait: 'kingsRoar', ult: ['Pride', 'Rampage'],
    }),
    animal({
      id: 'turtle', name: 'Turtle', adjective: 'Armored', blurb: 'Slowest fighter, hard shell, unstoppable spin.',
      stats: { hp: 96, power: 0.8, speed: 3.6, jump: 15 },
      colors: { body: '#a9c46a', belly: '#ece0a6', accent: '#7a5230', detail: '#c99a5e' },
      parts: ['turtleTail', 'shell', 'turtleBeak'], signature: ['shell'],
      special: 'shellSpin', trait: 'hardShell', ult: ['Fortress', 'Cyclone'],
    }),
    animal({
      id: 'snake', name: 'Snake', adjective: 'Venomous', blurb: 'Quickest on the ground, low health.',
      stats: { hp: 95, power: 1.05, speed: 6, jump: 17 },
      colors: { body: '#9b6bd1', belly: '#e9d8f7', accent: '#ffcf3d', detail: '#e23b5a' },
      parts: ['hood', 'stripes', 'snakeSnout', 'fangs', 'tongue'], signature: ['hood', 'stripes'],
      special: 'venomSpit', trait: 'venom', ult: ['Toxic', 'Fang'],
    }),
    animal({
      id: 'shark', name: 'Shark', adjective: 'Jawed', blurb: 'Strong bite, solid all-rounder.',
      stats: { hp: 89, power: 0.95, speed: 5, jump: 17 },
      colors: { body: '#7d93ab', belly: '#eef3f7', accent: '#56687e', detail: '#ffffff' },
      parts: ['sharkTail', 'dorsalFin', 'sharkSnout', 'teeth'], signature: ['dorsalFin'],
      special: 'frenzyBite', trait: 'bloodthirst', ult: ['Blood', 'Frenzy'],
    }),
    animal({
      id: 'frog', name: 'Frog', adjective: 'Leaping', blurb: 'Jumps higher than anyone.',
      stats: { hp: 128, power: 1.1, speed: 5, jump: 19 },
      colors: { body: '#5cc45a', belly: '#dcf2a8', accent: '#2f7d32', detail: '#ff8a8a' },
      parts: ['frogSpots', 'bigEyes', 'wideMouth'], signature: ['bigEyes'],
      special: 'tongueLash', trait: 'springLegs', ult: ['Swamp', 'Lash'],
    }),
    animal({
      id: 'porcupine', name: 'Porcupine', adjective: 'Spiky', blurb: 'Sturdy and spiky, steady speed.',
      stats: { hp: 106, power: 1, speed: 4.6, jump: 17 },
      colors: { body: '#9a7b5f', belly: '#dcc6a8', accent: '#4d3a2a', detail: '#2b0f15' },
      parts: ['quills', 'nose'], signature: ['quills'],
      special: 'quillBurst', trait: 'spikes', ult: ['Needle', 'Storm'],
    }),
    animal({
      id: 'elephant', name: 'Elephant', adjective: 'Trunked', blurb: 'Huge and strong. Sprays water that shoves foes away.',
      stats: { hp: 120, power: 1.05, speed: 3.7, jump: 14 },
      colors: { body: '#9aa3b0', belly: '#c3cad3', accent: '#f2b8c6', detail: '#fffaf0' },
      parts: ['elephantTail', 'elephantEars', 'trunk', 'tusks'], signature: ['trunk', 'elephantEars'],
      special: 'waterSpray', trait: 'tidal', ult: ['Monsoon', 'Flood'],
    }),
    animal({
      id: 'flamingo', name: 'Flamingo', adjective: 'Long-Legged', blurb: 'Long legs kick from far. Flaps up gusts of wind.',
      stats: { hp: 118, power: 1.1, speed: 5.6, jump: 20 },
      colors: { body: '#ff8fb1', belly: '#ffc2d4', accent: '#2b0f15', detail: '#fff3f6' },
      parts: ['flamingoTail', 'wings', 'bentBeak'], signature: ['bentBeak', 'flamingoTail'],
      special: 'wingGust', trait: 'longLegs', ult: ['Pink', 'Gale'],
    }),
  ]);

  AR.animalById = (id) => AR.ROSTER.find((a) => a.id === id);
})(window.AR = window.AR || {});

// ---- js/animals/zodiac-roster.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The Chinese zodiac animals that are new to AniRumble (the zodiac's Snake,
// Pig and Rooster are the original Snake, Pig and Chicken). Same format as
// js/animals/roster.js; added to the end of AR.ROSTER.
(function (AR) {
  'use strict';

  const animal = (a) => Object.freeze({ ...a, stats: Object.freeze(a.stats), colors: Object.freeze(a.colors) });

  const ZODIAC = [
    animal({
      id: 'rat', name: 'Rat', adjective: 'Sneaky', blurb: "Won the Great Race by riding the Ox. Steals the foe's meter.",
      stats: { hp: 81, power: 0.95, speed: 6.3, jump: 18 },
      colors: { body: '#9e9aa6', belly: '#e6dde4', accent: '#f2a7b5', detail: '#3b3340' },
      parts: ['ratTail', 'roundEars', 'ratSnout', 'whiskers'], signature: ['roundEars', 'ratTail'],
      special: 'gnaw', trait: 'scavenger', ult: ['Zodiac', 'Race'],
    }),
    animal({
      id: 'ox', name: 'Ox', adjective: 'Horned', blurb: 'The hard-working Ox, and Taurus the Bull. Hard to push.',
      stats: { hp: 111, power: 0.95, speed: 3.9, jump: 15 },
      colors: { body: '#6b4a3a', belly: '#c9a98a', accent: '#e8dcc0', detail: '#d9a441' },
      parts: ['tuftTail', 'oxHorns', 'noseRing'], signature: ['oxHorns'],
      special: 'bullRush', trait: 'steadfast', ult: ['Taurus', 'Stampede'],
    }),
    animal({
      id: 'tiger', name: 'Tiger', adjective: 'Prowling', blurb: 'The brave Tiger. Hits harder when hurt.',
      stats: { hp: 92, power: 1, speed: 5.6, jump: 18 },
      colors: { body: '#f08a24', belly: '#fff3e0', accent: '#2b1a12', detail: '#ffffff' },
      parts: ['tigerTail', 'tigerStripes', 'catEars', 'tigerMuzzle'], signature: ['tigerStripes'],
      special: 'clawSwipe', trait: 'ferocity', ult: ['Valiant', 'Claws'],
    }),
    animal({
      id: 'rabbit', name: 'Rabbit', adjective: 'Hopping', blurb: 'The lucky Jade Rabbit of the Moon. Vaults over its foes.',
      stats: { hp: 110, power: 1.05, speed: 6, jump: 21 },
      colors: { body: '#f4f1ec', belly: '#ffffff', accent: '#f7a8c0', detail: '#8a6d5a' },
      parts: ['puffTail', 'longEars', 'buckTeeth'], signature: ['longEars'],
      special: 'thumpKick', trait: 'nimble', ult: ['Jade Moon', 'Hop'],
    }),
    animal({
      id: 'dragon', name: 'Dragon', adjective: 'Fiery', blurb: 'Celestial Dragon chasing its flaming pearl. Shrugs off shots.',
      stats: { hp: 92, power: 1.05, speed: 4.7, jump: 17 },
      colors: { body: '#d7322e', belly: '#ffd23c', accent: '#2f9e6e', detail: '#ffd23c' },
      parts: ['dragonTail', 'dragonSpines', 'dragonMane', 'antlers', 'bellyPlates', 'dragonSnout', 'dragonWhiskers'], signature: ['antlers', 'dragonWhiskers'],
      special: 'fireball', trait: 'dragonScales', ult: ['Celestial', 'Pearl'],
    }),
    animal({
      id: 'horse', name: 'Horse', adjective: 'Galloping', blurb: 'The Thousand-Li Horse of China, and Sagittarius the archer.',
      stats: { hp: 110, power: 1.1, speed: 6, jump: 17 },
      colors: { body: '#8b5a2b', belly: '#d9b48a', accent: '#2b1a12', detail: '#f4f1ec' },
      parts: ['horseTail', 'horseMane', 'longMuzzle'], signature: ['horseMane', 'horseTail'],
      // In both zodiacs: the special is Sagittarius' bow, the ultimate the
      // Chinese legend of the horse that gallops a thousand li a day.
      special: 'archerArrow', trait: 'stamina', ult: ['Thousand-Li', 'Volley'],
    }),
    animal({
      id: 'goat', name: 'Goat', adjective: 'Bearded', blurb: 'The gentle Goat, and Capricorn the climber. Rams through blocks.',
      stats: { hp: 102, power: 1.05, speed: 4.9, jump: 18 },
      colors: { body: '#e9e2d0', belly: '#ffffff', accent: '#8a7560', detail: '#6b5b4b' },
      parts: ['goatTail', 'curledHorns', 'goatBeard'], signature: ['curledHorns', 'goatBeard'],
      special: 'headbutt', trait: 'sureFooted', ult: ['Capricorn', 'Summit'],
    }),
    animal({
      id: 'monkey', name: 'Monkey', adjective: 'Cheeky', blurb: 'Tricky like the Monkey King. Slows enemy specials.',
      stats: { hp: 123, power: 1, speed: 5.6, jump: 19 },
      colors: { body: '#8b5e3c', belly: '#f2d4b0', accent: '#5a3a24', detail: '#5a3a24' },
      parts: ['monkeyTail', 'monkeyEars', 'monkeyFace'], signature: ['monkeyTail'],
      special: 'bananaPeel', trait: 'prankster', ult: ['Monkey King', 'Havoc'],
    }),
    animal({
      id: 'dog', name: 'Dog', adjective: 'Loyal', blurb: 'The loyal guard Dog. Slowly heals.',
      stats: { hp: 120, power: 1.1, speed: 5.4, jump: 17 },
      colors: { body: '#d9a066', belly: '#fff1d8', accent: '#7a4a2a', detail: '#2b0f15' },
      parts: ['waggyTail', 'floppyEars', 'dogSnout'], signature: ['floppyEars', 'waggyTail'],
      special: 'bark', trait: 'loyalHeart', ult: ['Guardian', 'Howl'],
    }),
  ];

  AR.ROSTER = Object.freeze([...AR.ROSTER, ...ZODIAC]);
})(window.AR = window.AR || {});

// ---- js/animals/western-roster.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The Western zodiac animals that are new to AniRumble. Signs that are already
// animals here reuse them (Taurus the Ox, Leo the Lion, Sagittarius the Horse,
// Capricorn the Goat); signs that are not animals get an animal stand-in:
// Gemini the Parrot (it echoes), Virgo the Unicorn and Libra the Grey Wolf (it
// evens the scales). Aquarius, the water carrier, is the Dolphin. Same format as
// js/animals/roster.js; added to the end of AR.ROSTER.
(function (AR) {
  'use strict';

  const animal = (a) => Object.freeze({ ...a, stats: Object.freeze(a.stats), colors: Object.freeze(a.colors) });

  const WESTERN = [
    animal({
      id: 'ram', name: 'Ram', adjective: 'Woolly', blurb: 'The fiery Ram of Aries, with the Golden Fleece.',
      stats: { hp: 98, power: 1.05, speed: 4.8, jump: 17 },
      colors: { body: '#f2ede0', belly: '#fffaf0', accent: '#6b5444', detail: '#3b2f2a' },
      parts: ['woolCoat', 'ramHorns', 'ramFace'], signature: ['ramHorns', 'woolCoat'],
      special: 'hornUppercut', trait: 'woollyCoat', ult: ['Sheep', 'Stampede'],
    }),
    animal({
      id: 'parrot', name: 'Parrot', adjective: 'Chattering', blurb: 'Gemini, the twins: it copies the foe\'s own special move.',
      stats: { hp: 97, power: 1, speed: 5.6, jump: 19 },
      colors: { body: '#e8322e', belly: '#ffd23c', accent: '#2f7de1', detail: '#f4f1ec' },
      parts: ['parrotTail', 'wings', 'crest', 'hookBeak'], signature: ['hookBeak', 'parrotTail'],
      special: 'mimic', trait: 'quickWit', ult: ['Gemini', 'Echo'],
    }),
    animal({
      id: 'crab', name: 'Crab', adjective: 'Pinching', blurb: "Cancer, the Moon's crab. Catches attacks in its pincers.",
      stats: { hp: 117, power: 1.05, speed: 4.2, jump: 15 },
      colors: { body: '#e0482f', belly: '#f7b48a', accent: '#b52a1c', detail: '#2b0f15' },
      parts: ['crabLegs', 'carapace', 'eyeStalks', 'pincers'], signature: ['pincers', 'eyeStalks'],
      special: 'clawClamp', trait: 'crabShell', ult: ['Lunar', 'Tide'],
    }),
    animal({
      id: 'unicorn', name: 'Unicorn', adjective: 'Shining', blurb: 'Pure as Virgo, shining with starlight. Shakes off poison.',
      stats: { hp: 108, power: 1.1, speed: 5.8, jump: 19 },
      colors: { body: '#f7f4ff', belly: '#ffffff', accent: '#c58cff', detail: '#ffd23c' },
      parts: ['unicornTail', 'unicornMane', 'unicornMuzzle', 'unicornHorn'], signature: ['unicornHorn', 'unicornMane'],
      special: 'hornBeam', trait: 'pureHeart', ult: ['Virgo', 'Radiance'],
    }),
    animal({
      id: 'wolf', name: 'Wolf', adjective: 'Howling', blurb: 'The grey wolf of Libra evens the scales. Toughest when behind.',
      stats: { hp: 112, power: 1.04, speed: 5.6, jump: 18 },
      colors: { body: '#8d939c', belly: '#e4e6ea', accent: '#5b616b', detail: '#2a2d33' },
      parts: ['wolfTail', 'wolfEars', 'wolfSnout'], signature: ['wolfEars', 'wolfTail'],
      special: 'packHowl', trait: 'balance', ult: ['Libra', 'Justice'],
    }),
    animal({
      id: 'scorpion', name: 'Scorpion', adjective: 'Stinging', blurb: 'The Scorpio sting poisons. Deadly against poisoned foes.',
      stats: { hp: 101, power: 1, speed: 5.2, jump: 16 },
      colors: { body: '#c47a2c', belly: '#e8b26a', accent: '#5a2e12', detail: '#ff4f4f' },
      parts: ['crabLegs', 'stingerTail', 'armorBands', 'scorpionClaws'], signature: ['stingerTail'],
      special: 'tailSting', trait: 'lethal', ult: ['Scorpio', 'Venom'],
    }),
    animal({
      id: 'dolphin', name: 'Dolphin', adjective: 'Splashing', blurb: 'Pours out water like Aquarius, the water bearer.',
      stats: { hp: 130, power: 1.1, speed: 5.8, jump: 20 },
      colors: { body: '#5f9fd6', belly: '#dff1ff', accent: '#3b6fa0', detail: '#ffffff' },
      parts: ['dolphinTail', 'dolphinFin', 'dolphinBeak'], signature: ['dolphinFin', 'dolphinTail'],
      special: 'tidalWave', trait: 'echolocation', ult: ['Aquarius', 'Deluge'],
    }),
    animal({
      id: 'fish', name: 'Fish', adjective: 'Finned', blurb: 'One of the two fish of Pisces. Grabs slide right off it.',
      stats: { hp: 81, power: 1, speed: 5.6, jump: 18 },
      colors: { body: '#ff9f2e', belly: '#fff3e0', accent: '#ff5f3a', detail: '#ffffff' },
      parts: ['fishTail', 'fishFin', 'fishLips'], signature: ['fishTail', 'fishFin'],
      special: 'bubbleBurst', trait: 'slippery', ult: ['Pisces', 'Splash'],
    }),
  ];

  AR.ROSTER = Object.freeze([...AR.ROSTER, ...WESTERN]);
})(window.AR = window.AR || {});

// ---- js/animals/groups.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// How animals are grouped: the sections of the select screen's scrolling list
// and the tabs of the Fusion Dex. An animal can be in more than one group: the
// zodiacs reuse the classic animals (the Chinese zodiac's Snake, Pig and
// Rooster, the Western zodiac's Lion...). `labels` renames a tile in that
// group only (the Chicken is the Rooster in the Chinese zodiac). `short` is the
// name on the Dex's small tabs.
(function (AR) {
  'use strict';

  const group = (g) => Object.freeze({ labels: {}, ...g, animals: Object.freeze(g.animals) });

  AR.ANIMAL_GROUPS = Object.freeze([
    group({
      id: 'classic', name: 'CLASSIC ANIMALS', short: 'CLASSIC',
      animals: ['pig', 'chicken', 'lion', 'turtle', 'snake', 'shark', 'frog', 'porcupine', 'elephant', 'flamingo'],
    }),
    group({
      id: 'chinese', name: 'CHINESE ZODIAC', short: 'CHINESE',
      animals: ['rat', 'ox', 'tiger', 'rabbit', 'dragon', 'snake', 'horse', 'goat', 'monkey', 'chicken', 'dog', 'pig'],
      labels: Object.freeze({ chicken: 'Rooster' }),
    }),
    // In order from Aries to Pisces (see js/animals/western-roster.js for the stand-ins).
    group({
      id: 'western', name: 'WESTERN ZODIAC', short: 'WESTERN',
      animals: ['ram', 'ox', 'parrot', 'crab', 'lion', 'unicorn', 'wolf', 'scorpion', 'horse', 'goat', 'dolphin', 'fish'],
      labels: Object.freeze({ ox: 'Bull' }),
    }),
  ]);

  // The first group an animal is in (where a picker starts when it shows that animal).
  AR.groupOf = (id) => Math.max(0, AR.ANIMAL_GROUPS.findIndex((g) => g.animals.includes(id)));
})(window.AR = window.AR || {});

// ---- js/animals/parts.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Library of body parts. Every animal is the shared skeleton (draw-animal.js)
// plus some of these parts. Each part has:
//   layer - 'back' (behind body), 'mid' (on body, behind head) or 'face' (on head)
//   draw(ctx, R, c, f) - R: skeleton anchor points, c: colours of the animal the
//                        part came from, f: the fighter (for animation)
// Coordinates: facing right, feet at (0, 0), up is negative y.
(function (AR) {
  'use strict';

  const D = AR.draw;
  const TAU = Math.PI * 2;

  // Draw inside the body outline only (stripes, spots).
  function onBody(ctx, R, paint) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(R.body.x, R.body.y, R.body.rx - 2, R.body.ry - 2, 0, 0, TAU);
    ctx.clip();
    paint();
    ctx.restore();
  }

  const part = (layer, draw) => Object.freeze({ layer, draw });

  // Adds more parts to a set of them. Two animals' parts with the same name would
  // quietly replace one another, so that is an error.
  AR.addParts = function (parts, more) {
    const clash = Object.keys(more).filter((name) => name in parts);
    if (clash.length) throw new Error(`Part names used twice: ${clash.join(', ')}`);
    return Object.freeze({ ...parts, ...more });
  };

  AR.PARTS = Object.freeze({
    // --- Pig ---
    curlyTail: part('back', (ctx, R, c) =>
      D.stroke(ctx, c.accent, 5, (p) => p.arc(-40, -62, 9, 0, TAU * 0.8))),
    pigEars: part('mid', (ctx, { head: H }, c) => {
      D.poly(ctx, [[H.x - 16, H.y - 20], [H.x - 26, H.y - 44], [H.x - 2, H.y - 28]], c.accent);
      D.poly(ctx, [[H.x + 2, H.y - 26], [H.x + 8, H.y - 50], [H.x + 20, H.y - 22]], c.accent);
    }),
    snout: part('face', (ctx, { head: H }, c) => {
      D.ellipse(ctx, H.x + H.r - 2, H.y + 10, 13, 10, c.accent);
      D.circle(ctx, H.x + H.r - 6, H.y + 10, 2.5, D.OUTLINE);
      D.circle(ctx, H.x + H.r + 2, H.y + 10, 2.5, D.OUTLINE);
    }),

    // --- Chicken ---
    tailFeathers: part('back', (ctx, R, c) => {
      for (const rot of [-0.9, -0.5, -0.1]) D.ellipse(ctx, -40, -88, 9, 24, c.body, rot);
    }),
    comb: part('mid', (ctx, { head: H }, c) => {
      for (const [dx, dy, r] of [[-10, -28, 9], [2, -34, 10], [14, -28, 8]]) D.ellipse(ctx, H.x + dx, H.y + dy, r, r, c.detail);
    }),
    wings: part('back', (ctx, R, c, f) => {
      // Sticks out behind the shoulders; flaps while airborne.
      const flap = f.grounded ? -0.9 : -0.9 + Math.sin(f.age * 0.6) * 0.6;
      ctx.save();
      ctx.translate(-20, -100);
      ctx.rotate(flap);
      D.ellipse(ctx, 0, -30, 17, 36, c.belly);
      D.line(ctx, 0, -6, 0, -50, c.body, 2);
      ctx.restore();
    }),
    beak: part('face', (ctx, { head: H }, c) =>
      D.poly(ctx, [[H.x + 24, H.y - 4], [H.x + 46, H.y + 4], [H.x + 24, H.y + 12]], c.accent)),
    wattle: part('face', (ctx, { head: H }, c) => D.ellipse(ctx, H.x + 25, H.y + 19, 5, 8, c.detail)),

    // --- Lion ---
    lionTail: part('back', (ctx, R, c) => {
      D.stroke(ctx, c.body, 6, (p) => { p.moveTo(-28, -50); p.quadraticCurveTo(-66, -40, -62, -86); });
      D.ellipse(ctx, -62, -90, 9, 11, c.accent);
    }),
    mane: part('mid', (ctx, { head: H }, c) => D.poly(ctx, Array.from({ length: 24 }, (_, i) => {
      const r = i % 2 ? 40 : 50;
      const a = (i / 24) * TAU;
      return [H.x - 4 + Math.cos(a) * r, H.y + Math.sin(a) * r];
    }), c.accent)),
    // A lion's muzzle: two whisker pads with whisker dots, a dark nose above them.
    lionMuzzle: part('face', (ctx, { head: H }, c) => {
      D.ellipse(ctx, H.x + 18, H.y + 13, 10, 8, c.belly);
      D.ellipse(ctx, H.x + 30, H.y + 12, 10, 8, c.belly);
      for (const [dx, dy] of [[15, 12], [20, 15], [28, 11], [33, 14]]) D.circle(ctx, H.x + dx, H.y + dy, 1.3, D.OUTLINE);
      D.poly(ctx, [[H.x + 27, H.y + 1], [H.x + 39, H.y + 2], [H.x + 33, H.y + 8]], c.detail);
    }),
    catEars: part('mid', (ctx, { head: H }, c) => {
      D.ellipse(ctx, H.x - 16, H.y - 24, 10, 10, c.body);
      D.ellipse(ctx, H.x + 10, H.y - 28, 10, 10, c.body);
    }),

    // --- Turtle ---
    turtleTail: part('back', (ctx, R, c) => D.poly(ctx, [[-28, -46], [-50, -40], [-28, -34]], c.body)),
    // A turtle's horny beak: the upper half hooked over the lower, a nostril above.
    turtleBeak: part('face', (ctx, { head: H }, c) => {
      D.poly(ctx, [[H.x + 20, H.y + 8], [H.x + 36, H.y + 12], [H.x + 20, H.y + 18]], c.detail);
      D.poly(ctx, [[H.x + 18, H.y - 1], [H.x + 34, H.y + 4], [H.x + 37, H.y + 13], [H.x + 20, H.y + 10]], c.detail);
      D.circle(ctx, H.x + 31, H.y + 2, 1.5, D.OUTLINE);
    }),
    shell: part('mid', (ctx, R, c) => {
      D.ellipse(ctx, -16, -78, 32, 46, c.accent);
      ctx.strokeStyle = c.detail;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(-16, -78, 19, 30, 0, 0, TAU);
      ctx.moveTo(-16, -108); ctx.lineTo(-16, -48);
      ctx.moveTo(-35, -78); ctx.lineTo(3, -78);
      ctx.stroke();
    }),

    // --- Snake ---
    // Scales: diamond saddles down the back, each edged darker (like a
    // python's), and pale plates across the belly.
    stripes: part('mid', (ctx, R, c) => {
      onBody(ctx, R, () => {
        for (let y = -108; y < -30; y += 17) {
          const x = -24 + Math.abs(y + 72) * 0.12; // following the curve of the back
          D.poly(ctx, [[x, y - 9], [x + 9, y], [x, y + 9], [x - 9, y]], c.detail);
          ctx.fillStyle = c.accent;
          ctx.beginPath(); ctx.moveTo(x, y - 5); ctx.lineTo(x + 5, y); ctx.lineTo(x, y + 5); ctx.lineTo(x - 5, y); ctx.fill();
        }
      });
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(R.body.x + 10, R.body.y + 6, 17, 27, 0, 0, TAU); // the belly
      ctx.clip();
      ctx.strokeStyle = 'rgba(43, 15, 21, 0.28)';
      ctx.lineWidth = 2;
      for (let y = R.body.y - 16; y < R.body.y + 32; y += 8) { ctx.beginPath(); ctx.moveTo(R.body.x - 8, y); ctx.lineTo(R.body.x + 30, y - 3); ctx.stroke(); }
      ctx.restore();
    }),
    // A cobra's hood, spread behind the head, with an eye spot on the back.
    hood: part('back', (ctx, { head: H }, c) => {
      D.ellipse(ctx, H.x - 15, H.y + 14, 31, 46, c.body, -0.12);
      D.ellipse(ctx, H.x - 33, H.y + 4, 4, 10, c.accent, -0.12);
      D.ellipse(ctx, H.x - 30, H.y + 32, 3.5, 7, c.accent, -0.12);
    }),
    // A snake's long, flat head: the jaw and nose stretched forward, a nostril at the tip.
    snakeSnout: part('face', (ctx, { head: H }, c) => {
      D.ellipse(ctx, H.x + 23, H.y + 13, 19, 9, c.body);
      D.ellipse(ctx, H.x + 22, H.y + 19, 14, 4, c.belly);
      D.circle(ctx, H.x + 37, H.y + 9, 1.8, D.OUTLINE);
    }),
    fangs: part('face', (ctx, { head: H }) => {
      D.poly(ctx, [[H.x + 24, H.y + 20], [H.x + 27, H.y + 29], [H.x + 30, H.y + 20]], '#fff');
      D.poly(ctx, [[H.x + 32, H.y + 19], [H.x + 34, H.y + 26], [H.x + 36, H.y + 18]], '#fff');
    }),
    tongue: part('face', (ctx, { head: H }, c, f) => {
      if (f.age % 90 > 25) return; // flicks now and then
      ctx.strokeStyle = c.detail;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(H.x + 38, H.y + 15); ctx.lineTo(H.x + 54, H.y + 15);
      ctx.lineTo(H.x + 62, H.y + 9); ctx.moveTo(H.x + 54, H.y + 15); ctx.lineTo(H.x + 62, H.y + 21);
      ctx.stroke();
    }),

    // --- Shark ---
    sharkTail: part('back', (ctx, R, c) => D.poly(ctx, [[-28, -52], [-66, -86], [-54, -52], [-66, -20]], c.accent)),
    dorsalFin: part('back', (ctx, R, c) => D.poly(ctx, [[-26, -96], [-44, -150], [0, -110]], c.accent)),
    // A shark's pointed snout, a pale underside to the jaw, and gill slits behind.
    sharkSnout: part('face', (ctx, { head: H }, c) => {
      ctx.strokeStyle = c.accent; // thin gill slits, no outline
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      for (const dx of [-12, -6, 0]) {
        ctx.beginPath();
        ctx.moveTo(H.x + dx, H.y + 4);
        ctx.quadraticCurveTo(H.x + dx - 3, H.y + 11, H.x + dx - 1, H.y + 18);
        ctx.stroke();
      }
      D.ellipse(ctx, H.x + 24, H.y + 16, 16, 6, c.belly);
      D.poly(ctx, [[H.x + 21, H.y + 2], [H.x + 54, H.y + 9], [H.x + 16, H.y + 16]], c.body); // below the eye
      D.circle(ctx, H.x + 44, H.y + 8, 1.6, D.OUTLINE);
    }),
    teeth: part('face', (ctx, { head: H }) => D.poly(ctx, [
      [H.x + 2, H.y + 10], [H.x + 7, H.y + 19], [H.x + 12, H.y + 11], [H.x + 17, H.y + 20],
      [H.x + 22, H.y + 11], [H.x + 27, H.y + 18], [H.x + 30, H.y + 8],
    ], '#fff')),

    // --- Frog ---
    frogSpots: part('mid', (ctx, R, c) => onBody(ctx, R, () => {
      for (const [x, y, r] of [[-18, -96, 7], [6, -52, 6], [-22, -58, 5], [12, -94, 5]]) D.circle(ctx, x, y, r, c.accent);
    })),
    bigEyes: part('face', (ctx, { head: H }, c, f) => {
      for (const dx of [-8, 16]) {
        D.ellipse(ctx, H.x + dx, H.y - 24, 13, 13, c.body);
        D.circle(ctx, H.x + dx + 1, H.y - 25, 8, '#fff');
        if (f.state === 'ko') D.text(ctx, 'x', H.x + dx + 1, H.y - 18, { size: 16 });
        else D.circle(ctx, H.x + dx + 4, H.y - 25, 4, D.OUTLINE);
      }
    }),
    wideMouth: part('face', (ctx, { head: H }) => {
      ctx.strokeStyle = D.OUTLINE;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(H.x - 6, H.y + 8);
      ctx.quadraticCurveTo(H.x + 12, H.y + 18, H.x + 29, H.y + 6);
      ctx.stroke();
    }),

    // --- Porcupine ---
    quills: part('back', (ctx, R, c) => {
      for (let i = 0; i < 11; i++) {
        const a = Math.PI * (0.55 + i * 0.075); // fan out over the back
        const [cx, cy] = [-4, -92];
        const base = (r, da) => [cx + Math.cos(a + da) * r, cy - Math.sin(a + da) * r];
        D.poly(ctx, [base(34, -0.1), base(72, 0), base(34, 0.1)], i % 2 ? c.accent : c.belly);
      }
    }),
    nose: part('face', (ctx, { head: H }, c) => D.ellipse(ctx, H.x + 29, H.y + 4, 7, 6, c.detail)),

    // --- Elephant ---
    elephantTail: part('back', (ctx, R, c) => {
      D.line(ctx, -30, -56, -50, -28, c.body, 5);
      D.ellipse(ctx, -52, -24, 5, 8, c.accent);
    }),
    elephantEars: part('mid', (ctx, { head: H }, c) => {
      D.ellipse(ctx, H.x - 18, H.y + 4, 26, 34, c.body);
      D.ellipse(ctx, H.x - 18, H.y + 4, 17, 24, c.accent);
    }),
    trunk: part('face', (ctx, { head: H }, c) => {
      D.stroke(ctx, c.body, 15, (p) => { p.moveTo(H.x + 22, H.y + 4); p.quadraticCurveTo(H.x + 50, H.y + 10, H.x + 46, H.y + 44); });
      D.ellipse(ctx, H.x + 48, H.y + 46, 8, 5, c.belly);
    }),
    tusks: part('face', (ctx, { head: H }, c) =>
      D.poly(ctx, [[H.x + 16, H.y + 14], [H.x + 34, H.y + 34], [H.x + 22, H.y + 20]], c.detail)),

    // --- Flamingo ---
    flamingoTail: part('back', (ctx, R, c) => {
      for (const rot of [-1.1, -0.8, -0.5]) D.ellipse(ctx, -38, -80, 7, 20, c.body, rot);
    }),
    bentBeak: part('face', (ctx, { head: H }, c) => {
      D.poly(ctx, [[H.x + 22, H.y - 6], [H.x + 44, H.y], [H.x + 50, H.y + 18], [H.x + 42, H.y + 22], [H.x + 38, H.y + 10],
        [H.x + 22, H.y + 10]], c.detail);
      D.poly(ctx, [[H.x + 44, H.y + 2], [H.x + 50, H.y + 18], [H.x + 42, H.y + 22], [H.x + 40, H.y + 12]], c.accent);
    }),
  });

  // Parts that draw their own eyes (the skeleton then skips the default eye).
  AR.EYE_PARTS = new Set(['bigEyes']);
})(window.AR = window.AR || {});

// ---- js/animals/zodiac-parts.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Body parts of the Chinese zodiac animals (how parts work is explained in
// js/animals/parts.js). Added to AR.PARTS, so fusions can borrow them.
// Coordinates: facing right, feet at (0, 0), up is negative y.
(function (AR) {
  'use strict';

  const D = AR.draw;
  const TAU = Math.PI * 2;
  const part = (layer, draw) => Object.freeze({ layer, draw });

  // Same clip-to-body helper as the original parts.
  function onBody(ctx, R, paint) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(R.body.x, R.body.y, R.body.rx - 2, R.body.ry - 2, 0, 0, TAU);
    ctx.clip();
    paint();
    ctx.restore();
  }

  const ZODIAC = {
    // --- Rat ---
    roundEars: part('mid', (ctx, { head: H }, c) => {
      for (const [dx, dy] of [[-16, -26], [12, -30]]) {
        D.circle(ctx, H.x + dx, H.y + dy, 14, c.body);
        D.circle(ctx, H.x + dx, H.y + dy, 8, c.accent);
      }
    }),
    // A rat's long pointed snout, with a pink nose on the tip.
    ratSnout: part('face', (ctx, { head: H }, c) => {
      D.poly(ctx, [[H.x + 21, H.y], [H.x + 46, H.y + 7], [H.x + 16, H.y + 17]], c.body); // below the eye
      D.circle(ctx, H.x + 46, H.y + 7, 5, c.accent);
    }),
    whiskers: part('face', (ctx, { head: H }, c) => {
      for (const dy of [-6, 1, 8]) D.hair(ctx, H.x + 32, H.y + 6, H.x + 60, H.y + dy, c.detail);
    }),
    ratTail: part('back', (ctx, R, c) =>
      D.stroke(ctx, c.accent, 4, (p) => { p.moveTo(-30, -44); p.bezierCurveTo(-72, -40, -58, -8, -92, -18); })),

    // --- Ox ---
    oxHorns: part('mid', (ctx, { head: H }, c) => D.stroke(ctx, c.accent, 7, (p) => {
      p.moveTo(H.x - 14, H.y - 22); p.quadraticCurveTo(H.x - 42, H.y - 30, H.x - 34, H.y - 58);
      p.moveTo(H.x + 16, H.y - 24); p.quadraticCurveTo(H.x + 44, H.y - 30, H.x + 36, H.y - 58);
    })),
    noseRing: part('face', (ctx, { head: H }, c) => {
      D.ellipse(ctx, H.x + 24, H.y + 10, 15, 12, c.belly);
      ctx.strokeStyle = c.detail;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(H.x + 31, H.y + 21, 6, 0, TAU);
      ctx.stroke();
    }),
    tuftTail: part('back', (ctx, R, c) => {
      D.line(ctx, -30, -52, -54, -26, c.body, 5);
      D.ellipse(ctx, -56, -22, 7, 10, c.accent);
    }),

    // --- Tiger ---
    tigerStripes: part('mid', (ctx, R, c) => onBody(ctx, R, () => {
      for (const y of [-104, -84, -64, -44]) D.poly(ctx, [[-40, y - 6], [-6, y], [-40, y + 6]], c.accent);
      for (const y of [-94, -54]) D.poly(ctx, [[40, y - 5], [14, y], [40, y + 5]], c.accent);
    })),
    // A pale muzzle with whisker dots and a nose, and dark stripes across the forehead and cheek.
    tigerMuzzle: part('face', (ctx, { head: H }, c) => {
      for (const [x0, y0, x1, y1] of [[H.x - 2, H.y - 29, H.x + 2, H.y - 19], [H.x + 8, H.y - 29, H.x + 9, H.y - 20], [H.x - 12, H.y - 24, H.x - 5, H.y - 16],
        [H.x - 4, H.y + 10, H.x + 6, H.y + 6]]) D.line(ctx, x0, y0, x1, y1, c.accent, 3);
      D.ellipse(ctx, H.x + 21, H.y + 11, 14, 10, c.belly);
      for (const [dx, dy] of [[16, 10], [21, 13], [17, 15]]) D.circle(ctx, H.x + dx, H.y + dy, 1.4, D.OUTLINE);
      D.poly(ctx, [[H.x + 28, H.y + 2], [H.x + 38, H.y + 2], [H.x + 33, H.y + 8]], c.accent);
    }),
    tigerTail: part('back', (ctx, R, c) => {
      D.stroke(ctx, c.body, 7, (p) => { p.moveTo(-28, -50); p.quadraticCurveTo(-70, -46, -66, -92); });
      D.ellipse(ctx, -66, -94, 6, 8, c.accent);
    }),

    // --- Rabbit ---
    longEars: part('mid', (ctx, { head: H }, c) => {
      for (const [dx, rot] of [[-8, -0.18], [12, 0.15]]) {
        D.ellipse(ctx, H.x + dx, H.y - 58, 10, 32, c.body, rot);
        D.ellipse(ctx, H.x + dx, H.y - 56, 5, 22, c.accent, rot);
      }
    }),
    buckTeeth: part('face', (ctx, { head: H }, c) => {
      D.ellipse(ctx, H.x + H.r - 2, H.y + 4, 5, 4, c.accent);
      D.poly(ctx, [[H.x + 18, H.y + 14], [H.x + 26, H.y + 14], [H.x + 26, H.y + 24], [H.x + 18, H.y + 24]], '#fff');
      for (const dy of [0, 7]) D.hair(ctx, H.x + 28, H.y + 6, H.x + 52, H.y + dy, c.detail); // whiskers
    }),
    puffTail: part('back', (ctx, R, c) => D.circle(ctx, -36, -50, 13, c.belly)),

    // --- Dragon ---
    antlers: part('mid', (ctx, { head: H }, c) => D.stroke(ctx, c.detail, 5, (p) => {
      p.moveTo(H.x - 10, H.y - 24); p.lineTo(H.x - 22, H.y - 60);
      p.moveTo(H.x - 17, H.y - 44); p.lineTo(H.x - 34, H.y - 52);
      p.moveTo(H.x + 10, H.y - 26); p.lineTo(H.x + 16, H.y - 62);
      p.moveTo(H.x + 13, H.y - 46); p.lineTo(H.x + 30, H.y - 54);
    })),
    dragonWhiskers: part('face', (ctx, { head: H }, c) => D.stroke(ctx, c.detail, 3, (p) => {
      p.moveTo(H.x + 26, H.y + 6); p.quadraticCurveTo(H.x + 58, H.y + 2, H.x + 62, H.y + 30);
      p.moveTo(H.x + 22, H.y + 14); p.quadraticCurveTo(H.x + 44, H.y + 30, H.x + 28, H.y + 50);
    })),
    // A long crocodile-like snout: a bony ridge, flared nostrils, a jaw with fangs.
    dragonSnout: part('face', (ctx, { head: H }, c) => {
      D.ellipse(ctx, H.x + 31, H.y + 18, 15, 6, c.belly);                      // the lower jaw
      D.poly(ctx, [[H.x + 40, H.y + 17], [H.x + 43, H.y + 25], [H.x + 46, H.y + 17]], '#fff'); // a fang
      D.ellipse(ctx, H.x + 35, H.y + 10, 21, 8.5, c.body, -0.06);              // the snout, below the eye
      D.ellipse(ctx, H.x + 53, H.y + 5, 7, 6, c.body);                          // the nostril's bump
      D.circle(ctx, H.x + 55, H.y + 4, 2.2, D.OUTLINE);
      D.line(ctx, H.x + 8, H.y - 12, H.x + 22, H.y - 9, c.accent, 3);           // a brow ridge
    }),
    // A flowing mane: flame-shaped tufts streaming back from the head.
    dragonMane: part('mid', (ctx, { head: H }, c) => {
      for (const [dx, dy, a, len] of [[-18, -22, -2.5, 30], [-26, -6, -2.85, 34], [-26, 12, 2.95, 32], [-18, 28, 2.6, 26]]) {
        const [x, y] = [H.x + dx, H.y + dy];
        const [ux, uy] = [Math.cos(a), Math.sin(a)];
        D.poly(ctx, [[x - uy * 9, y + ux * 9], [x + ux * len, y + uy * len], [x + uy * 9, y - ux * 9]], c.accent);
      }
    }),
    // A long tail sweeping back and up, ridged with spikes, ending in a tuft.
    dragonTail: part('back', (ctx, R, c) => {
      for (const [x, y, a] of [[-52, -40, -1.9], [-76, -50, -2.3], [-92, -72, -2.8]]) {
        const [ux, uy] = [Math.cos(a), Math.sin(a)];
        D.poly(ctx, [[x - uy * 6, y + ux * 6], [x + ux * 16, y + uy * 16], [x + uy * 6, y - ux * 6]], c.accent);
      }
      D.stroke(ctx, c.body, 13, (p) => { p.moveTo(-24, -44); p.bezierCurveTo(-64, -28, -96, -46, -96, -88); });
      for (const a of [-2.2, -1.6, -1.0]) D.poly(ctx, [[-100, -88], [-96 + Math.cos(a) * 22, -94 + Math.sin(a) * 22], [-92, -88]], c.accent);
    }),
    // Pale plates across the belly, like a crocodile's.
    bellyPlates: part('mid', (ctx, R, c) => {
      ctx.strokeStyle = AR.color.adjust(c.belly, (h) => ({ ...h, l: h.l * 0.72 }));
      ctx.lineWidth = 2.5;
      for (const y of [-90, -78, -66, -54, -44]) {
        ctx.beginPath();
        ctx.moveTo(-2, y);
        ctx.quadraticCurveTo(10, y + 4, 24, y - 1);
        ctx.stroke();
      }
    }),
    dragonSpines: part('back', (ctx, R, c) => {
      for (const [x, y] of [[-26, -112], [-34, -90], [-36, -66], [-30, -42]]) D.poly(ctx, [[x, y - 9], [x - 20, y], [x, y + 9]], c.accent);
    }),

    // --- Horse ---
    horseMane: part('mid', (ctx, { head: H }, c) => {
      D.poly(ctx, [[H.x - 6, H.y - 24], [H.x - 2, H.y - 48], [H.x + 8, H.y - 26]], c.body); // ear
      for (let i = 0; i < 4; i++) D.ellipse(ctx, H.x - 24 + i * 2, H.y - 16 + i * 15, 10, 14, c.accent);
    }),
    longMuzzle: part('face', (ctx, { head: H }, c) => {
      D.ellipse(ctx, H.x + 12, H.y - 10, 4, 13, c.detail, 0.5); // blaze
      D.ellipse(ctx, H.x + 27, H.y + 10, 18, 13, c.belly);
      D.circle(ctx, H.x + 36, H.y + 8, 2.5, D.OUTLINE);
    }),
    horseTail: part('back', (ctx, R, c) =>
      D.stroke(ctx, c.accent, 10, (p) => { p.moveTo(-30, -64); p.quadraticCurveTo(-72, -62, -64, -16); })),

    // --- Goat ---
    curledHorns: part('mid', (ctx, { head: H }, c) => D.stroke(ctx, c.accent, 8, (p) => {
      p.arc(H.x - 20, H.y - 14, 15, Math.PI * 1.15, Math.PI * 2.7);
      p.moveTo(H.x + 26, H.y - 26);
      p.arc(H.x + 12, H.y - 26, 14, 0, Math.PI * 1.2, true);
    })),
    goatBeard: part('face', (ctx, { head: H }, c) =>
      D.poly(ctx, [[H.x + 12, H.y + 20], [H.x + 20, H.y + 46], [H.x + 28, H.y + 18]], c.detail)),
    goatTail: part('back', (ctx, R, c) => D.poly(ctx, [[-28, -84], [-46, -102], [-32, -72]], c.body)),

    // --- Monkey ---
    monkeyEars: part('mid', (ctx, { head: H }, c) => {
      D.circle(ctx, H.x - 30, H.y - 2, 12, c.body);
      D.circle(ctx, H.x - 30, H.y - 2, 6, c.belly);
    }),
    // A pale face patch; it draws its own eye on top (see AR.EYE_PARTS).
    monkeyFace: part('face', (ctx, { head: H }, c, f) => {
      D.ellipse(ctx, H.x + 12, H.y + 4, 18, 21, c.belly);
      if (f.state === 'ko') { D.text(ctx, 'x', H.x + 13, H.y + 3, { size: 20 }); return; }
      D.ellipse(ctx, H.x + 13, H.y - 4, 8, 9, '#fff');
      D.circle(ctx, H.x + 16, H.y - 3, 4.5, D.OUTLINE);
      D.line(ctx, H.x + 2, H.y - 18, H.x + 22, H.y - 12, D.OUTLINE, 1);
    }),
    monkeyTail: part('back', (ctx, R, c) =>
      D.stroke(ctx, c.body, 6, (p) => { p.moveTo(-30, -48); p.bezierCurveTo(-82, -40, -82, -112, -56, -110); })),

    // --- Dog ---
    // Seen side-on, the near ear hangs down over the side of the head.
    floppyEars: part('face', (ctx, { head: H }, c) => {
      D.ellipse(ctx, H.x - 14, H.y + 2, 11, 25, c.accent, 0.3);
    }),
    dogSnout: part('face', (ctx, { head: H }, c) => {
      D.ellipse(ctx, H.x + 24, H.y + 10, 15, 11, c.belly);
      D.ellipse(ctx, H.x + 37, H.y + 6, 6, 5, c.detail);
    }),
    waggyTail: part('back', (ctx, R, c, f) => {
      ctx.save();
      ctx.translate(-30, -60);
      ctx.rotate(-0.9 + Math.sin(f.age * 0.4) * 0.35); // wags
      D.ellipse(ctx, 0, -16, 6, 18, c.body);
      ctx.restore();
    }),
  };

  AR.PARTS = AR.addParts(AR.PARTS, ZODIAC);
  AR.EYE_PARTS = new Set([...AR.EYE_PARTS, 'monkeyFace']);
})(window.AR = window.AR || {});

// ---- js/animals/western-parts.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Body parts of the Western zodiac animals (how parts work is explained in
// js/animals/parts.js). Added to AR.PARTS, so fusions can borrow them.
// Coordinates: facing right, feet at (0, 0), up is negative y.
(function (AR) {
  'use strict';

  const D = AR.draw;
  const TAU = Math.PI * 2;
  const part = (layer, draw) => Object.freeze({ layer, draw });

  // Same clip-to-body helper as the original parts.
  function onBody(ctx, R, paint) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(R.body.x, R.body.y, R.body.rx - 2, R.body.ry - 2, 0, 0, TAU);
    ctx.clip();
    paint();
    ctx.restore();
  }

  // Puffs of wool around the body's edge (angles in tenths of a turn).
  const WOOL = Array.from({ length: 10 }, (_, i) => [Math.cos((i / 10) * TAU), Math.sin((i / 10) * TAU)]);

  const WESTERN = {
    // --- Ram (Aries) ---
    woolCoat: part('mid', (ctx, { body: B, head: H }, c) => {
      for (const [cx, sy] of WOOL) D.circle(ctx, B.x + cx * (B.rx - 4), B.y + sy * (B.ry - 4), 13, c.body);
      D.ellipse(ctx, B.x, B.y + 4, B.rx - 8, B.ry - 10, c.belly);
      for (const dx of [-14, 0, 14]) D.circle(ctx, H.x + dx - 4, H.y - 26, 11, c.body); // a woolly top-knot
    }),
    // On the face layer so the curl shows over the side of the head (the eye is on the other side).
    ramHorns: part('face', (ctx, { head: H }, c) => {
      D.stroke(ctx, c.accent, 9, (p) => p.arc(H.x - 12, H.y - 2, 17, -2.2, 2.4));
      D.stroke(ctx, c.accent, 6, (p) => p.arc(H.x - 12, H.y - 2, 6, 2.4, 5.2));
    }),
    ramFace: part('face', (ctx, { head: H }, c) => {
      D.ellipse(ctx, H.x + 22, H.y + 10, 14, 12, c.accent);
      D.circle(ctx, H.x + 32, H.y + 8, 2.5, D.OUTLINE);
    }),

    // --- Parrot (Gemini) ---
    parrotTail: part('back', (ctx, R, c) => {
      D.ellipse(ctx, -44, -38, 8, 36, c.accent, 0.55);
      D.ellipse(ctx, -36, -36, 7, 30, c.body, 0.35);
    }),
    crest: part('mid', (ctx, { head: H }, c) => {
      for (const [dx, rot] of [[-14, -0.7], [-6, -0.4], [4, -0.15]]) D.ellipse(ctx, H.x + dx, H.y - 36, 5, 15, c.belly, rot);
    }),
    hookBeak: part('face', (ctx, { head: H }, c) => D.poly(ctx, [[H.x + 20, H.y - 8], [H.x + 42, H.y - 4],
      [H.x + 44, H.y + 16], [H.x + 34, H.y + 10], [H.x + 22, H.y + 12]], c.detail)),

    // --- Crab (Cancer) ---
    crabLegs: part('back', (ctx, R, c) => {
      for (const dy of [0, 14, 28]) {
        D.stroke(ctx, c.body, 5, (p) => { p.moveTo(-20, -84 + dy); p.lineTo(-52, -96 + dy * 1.4); p.lineTo(-62, -60 + dy * 1.4); });
      }
    }),
    // A crab's wide, flat shell over its body, spiked along the front edge.
    carapace: part('mid', (ctx, R, c) => {
      for (const x of [-34, -20, 26, 38]) D.poly(ctx, [[x - 5, -98], [x + (x > 0 ? 9 : -9), -108], [x + 5, -100]], c.body);
      D.ellipse(ctx, 2, -96, 46, 20, c.body);
      for (const [x, y, r] of [[-14, -100, 4], [4, -104, 5], [20, -98, 3.5]]) D.circle(ctx, x, y, r, c.accent);
    }),
    eyeStalks: part('mid', (ctx, { head: H }, c) => {
      for (const [bx, tx] of [[H.x + 2, H.x - 4], [H.x + 18, H.x + 22]]) {
        D.line(ctx, bx, H.y - 22, tx, H.y - 52, c.body, 5);
        D.circle(ctx, tx, H.y - 54, 7, '#fff');
        D.circle(ctx, tx + 2, H.y - 54, 3, D.OUTLINE);
      }
    }),
    pincers: part('face', (ctx, R, c) => {
      D.ellipse(ctx, 54, -90, 17, 9, c.body, 0.35);
      D.ellipse(ctx, 54, -108, 19, 12, c.body, -0.35);
      D.circle(ctx, 40, -98, 9, c.accent);
    }),

    // --- Unicorn (Virgo) ---
    unicornTail: part('back', (ctx, R, c) => {
      D.stroke(ctx, c.accent, 10, (p) => { p.moveTo(-30, -64); p.quadraticCurveTo(-74, -60, -64, -14); });
      D.stroke(ctx, c.detail, 4, (p) => { p.moveTo(-34, -64); p.quadraticCurveTo(-68, -58, -60, -22); });
    }),
    unicornMane: part('mid', (ctx, { head: H }, c) => {
      D.poly(ctx, [[H.x - 6, H.y - 24], [H.x - 2, H.y - 48], [H.x + 8, H.y - 26]], c.body); // ear
      for (let i = 0; i < 4; i++) D.ellipse(ctx, H.x - 24 + i * 2, H.y - 16 + i * 15, 10, 14, i % 2 ? c.detail : c.accent);
    }),
    unicornHorn: part('face', (ctx, { head: H }, c) => {
      D.poly(ctx, [[H.x + 2, H.y - 24], [H.x + 24, H.y - 80], [H.x + 22, H.y - 20]], c.detail);
      for (const t of [0.3, 0.55]) D.line(ctx, H.x + 4 + t * 16, H.y - 24 - t * 50, H.x + 22 + t * 2, H.y - 22 - t * 50, D.OUTLINE, 2);
    }),
    unicornMuzzle: part('face', (ctx, { head: H }, c) => {
      D.ellipse(ctx, H.x + 26, H.y + 10, 16, 12, c.belly);
      D.circle(ctx, H.x + 35, H.y + 8, 2.5, D.OUTLINE);
    }),

    // --- Wolf (Libra) ---
    wolfEars: part('mid', (ctx, { head: H }, c) => {
      for (const dx of [-16, 8]) {
        // Tall enough to stand clear of a lion's mane, if it has one.
        D.poly(ctx, [[H.x + dx - 13, H.y - 16], [H.x + dx, H.y - 66], [H.x + dx + 13, H.y - 18]], c.body);
        D.poly(ctx, [[H.x + dx - 5, H.y - 24], [H.x + dx, H.y - 52], [H.x + dx + 5, H.y - 25]], c.belly);
      }
    }),
    wolfSnout: part('face', (ctx, { head: H }, c) => {
      D.poly(ctx, [[H.x + 10, H.y - 2], [H.x + 46, H.y + 6], [H.x + 44, H.y + 18], [H.x + 10, H.y + 20]], c.belly);
      D.ellipse(ctx, H.x + 45, H.y + 8, 6, 5, c.detail);
    }),
    wolfTail: part('back', (ctx, R, c) => { // bushy, hanging low
      D.ellipse(ctx, -46, -60, 13, 32, c.body, 0.9);
      D.ellipse(ctx, -64, -44, 8, 12, c.belly, 0.9);
    }),

    // --- Scorpion (Scorpio) ---
    stingerTail: part('back', (ctx, R, c) => {
      D.stroke(ctx, c.body, 16, (p) => { p.moveTo(-30, -60); p.bezierCurveTo(-80, -90, -70, -190, -6, -188); });
      for (const [x, y] of [[-54, -86], [-64, -122], [-56, -156], [-32, -180]]) D.line(ctx, x - 6, y - 4, x + 6, y + 4, c.accent, 2);
      D.poly(ctx, [[-8, -200], [22, -184], [-6, -176]], c.accent);
    }),
    armorBands: part('mid', (ctx, R, c) => onBody(ctx, R, () => {
      for (const y of [-100, -80, -60, -40]) D.line(ctx, -40, y, 40, y + 4, c.accent, 3);
    })),
    scorpionClaws: part('face', (ctx, R, c) => {
      for (const [x, y] of [[46, -112], [56, -84]]) {
        D.ellipse(ctx, x, y, 13, 9, c.body);
        D.line(ctx, x + 2, y, x + 13, y, D.OUTLINE, 2);
      }
    }),

    // --- Dolphin (Aquarius) ---
    dolphinTail: part('back', (ctx, R, c) => {
      D.stroke(ctx, c.body, 12, (p) => { p.moveTo(-28, -60); p.quadraticCurveTo(-58, -64, -64, -36); });
      D.poly(ctx, [[-64, -36], [-86, -44], [-70, -30], [-80, -14], [-58, -28]], c.accent);
    }),
    dolphinFin: part('mid', (ctx, R, c) =>
      D.poly(ctx, [[-30, -96], [-40, -132], [-8, -110]], c.accent)),
    dolphinBeak: part('face', (ctx, { head: H }, c) => {
      D.ellipse(ctx, H.x + 34, H.y + 10, 16, 8, c.body);
      ctx.strokeStyle = D.OUTLINE; // a thin smile
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(H.x + 24, H.y + 12);
      ctx.quadraticCurveTo(H.x + 36, H.y + 16, H.x + 46, H.y + 10);
      ctx.stroke();
      D.circle(ctx, H.x - 2, H.y - 26, 3, c.accent); // blowhole
    }),

    // --- Fish (Pisces) ---
    fishTail: part('back', (ctx, R, c) => D.poly(ctx, [[-28, -72], [-76, -108], [-60, -72], [-76, -34]], c.accent)),
    fishFin: part('mid', (ctx, R, c) => D.poly(ctx, [[-32, -94], [-30, -128], [-4, -108]], c.accent)),
    fishLips: part('face', (ctx, { head: H }, c) => {
      D.ellipse(ctx, H.x + 29, H.y + 12, 7, 6, c.accent);
      D.stroke(ctx, c.accent, 2, (p) => p.arc(H.x - 10, H.y + 6, 13, -0.9, 0.9)); // gill
    }),
  };

  AR.PARTS = AR.addParts(AR.PARTS, WESTERN);
})(window.AR = window.AR || {});

// ---- js/animals/builds.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// What each animal stands on and hits with: hooves, paws, thin bird feet,
// flippers, claws, an elephant's round toenailed feet, or (the snake) no legs
// at all but a coiled tail that whips out to kick; and how thick its legs and
// arms are. This keeps a horse looking like a horse and a flamingo like a
// flamingo on the shared cartoon body, in 2D (js/animals/draw-animal.js) and
// 3D (js/render3d/builds-3d.js). The body animal (look.animal) decides.
(function (AR) {
  'use strict';

  // leg / arm: limb thickness (the radius of the rod, in 3D; 2D draws it a bit wider).
  // coil: no legs: it rests on a coiled tail, and kicks with the tail.
  const FAMILY = Object.freeze({
    hoofed: { feet: 'hoof', hands: 'hoof', leg: 8, arm: 7 },
    heavyHoofed: { feet: 'hoof', hands: 'hoof', leg: 10.5, arm: 9 },
    cat: { feet: 'paw', hands: 'paw', leg: 8.5, arm: 7.5 },
    small: { feet: 'paw', hands: 'paw', leg: 7, arm: 6.5 },
    bird: { feet: 'bird', hands: 'wing', leg: 4, arm: 5.5 },
    longLegged: { feet: 'bird', hands: 'wing', leg: 3.2, arm: 5 },
    sea: { feet: 'flipper', hands: 'fin', leg: 7.5, arm: 6.5 },
    clawed: { feet: 'claw', hands: 'claw', leg: 8, arm: 7 },
    giant: { feet: 'stump', hands: 'stump', leg: 12, arm: 10 },
    serpent: { feet: 'tailTip', hands: 'paw', leg: 10, arm: 6, coil: true },
  });
  const BUILD_OF = Object.freeze({
    pig: 'heavyHoofed', ox: 'heavyHoofed',
    horse: 'hoofed', unicorn: 'hoofed', goat: 'hoofed', ram: 'hoofed',
    lion: 'cat', tiger: 'cat', dog: 'cat', wolf: 'cat', monkey: 'cat', porcupine: 'cat',
    rat: 'small', rabbit: 'small',
    snake: 'serpent',
    chicken: 'bird', parrot: 'bird', flamingo: 'longLegged',
    shark: 'sea', dolphin: 'sea', fish: 'sea', frog: 'sea', turtle: 'sea',
    dragon: 'clawed', crab: 'clawed', scorpion: 'clawed',
    elephant: 'giant',
  });
  const DEFAULT = 'cat';

  AR.BUILDS = BUILD_OF;
  // An animal's build: { feet, hands, leg, arm, coil? } (unknown animals get paws).
  AR.buildOf = (animalId) => FAMILY[BUILD_OF[animalId] || DEFAULT];
})(window.AR = window.AR || {});

// ---- js/animals/sway.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Loose body parts that move as if they had weight: tails sway and swing out
// behind a run, ears flop on landing and twitch now and then, whiskers and
// manes shake when hit, trunks swing, antennae bob. Each kind of part is a
// little spring, pushed by how the fighter speeds up, jumps, lands and gets
// hit, and pulled back to a gentle idle sway. Only for show: the fight never
// reads it. 2D (js/animals/draw-animal.js) and 3D (js/render3d/rig-3d.js)
// both draw from the same springs.
//   AR.sway(f) -> { tail: { z, y }, ear: { z, x }, whisker, hair, trunk, antenna: { z, x }, fin }
// Angles in radians, as seen with the animal facing right: z turns it
// anticlockwise in the picture (a tail behind lifts with a negative z, an ear
// on top tips back with a positive z); y swings it towards the camera and
// away (3D only); x tips paired parts outwards (3D only).
// The springs step once per fight frame (f.age), however often it is drawn.
(function (AR) {
  'use strict';

  // Each spring: how stiff, how much it rocks on (damping: share of speed kept each frame).
  const SPRINGS = Object.freeze({
    tailZ: { k: 0.05, keep: 0.86 }, tailY: { k: 0.04, keep: 0.9 },
    earZ: { k: 0.12, keep: 0.8 }, earX: { k: 0.1, keep: 0.82 },
    whisker: { k: 0.25, keep: 0.82 }, hair: { k: 0.08, keep: 0.84 },
    trunk: { k: 0.05, keep: 0.9 }, antennaZ: { k: 0.09, keep: 0.93 }, antennaX: { k: 0.07, keep: 0.93 },
    fin: { k: 0.08, keep: 0.88 },
  });
  const MAX_ANGLE = 0.9;   // no part swings further than this
  const MAX_STEPS = 8;     // catching up after a pause: at most this many frames at once
  const TWITCH_EVERY = 150; // ears twitch about this often (frames)

  const states = new WeakMap(); // fighter -> its springs

  function fresh(f) {
    const springs = Object.fromEntries(Object.keys(SPRINGS).map((n) => [n, { a: 0, v: 0 }]));
    return { springs, age: f.age, vx: f.vx || 0, vy: f.vy || 0, grounded: f.grounded, state: f.state };
  }

  // What each spring is pulled towards this frame (idle sway), and how hard it is pushed (motion).
  function step(s, f) {
    const t = f.age;
    const facing = f.facing || 1;
    const ax = ((f.vx || 0) - s.vx) * facing; // speeding up forwards (+) or backwards
    const landed = f.grounded && !s.grounded;
    const ay = landed ? 0 : (f.vy || 0) - s.vy; // y down: + is falling faster (landing is its own push)
    const impact = landed ? Math.min(1.5, 0.4 + Math.abs(s.vy) / 12) : 0; // how hard it landed
    const speed = Math.abs(f.vx || 0);
    const hit = (f.state === 'hitstun' || f.state === 'blockstun') && s.state !== f.state;
    const ko = f.state === 'ko';
    const rise = (f.vy || 0) < 0 && !f.grounded;
    const twitch = t % TWITCH_EVERY < 6 ? 0.25 : 0;
    const shake = hit ? 1 : 0;
    const goal = {
      tailZ: (ko ? 0.5 : -0.08 - speed * 0.05) + Math.sin(t * 0.05) * 0.06 + (rise ? 0.25 : 0),
      tailY: Math.sin(t * 0.07) * 0.3,
      earZ: (ko ? 0.4 : 0) + speed * 0.03 + Math.sin(t * 0.09) * 0.03,
      earX: twitch,
      whisker: Math.sin(t * 0.31) * 0.04,
      hair: speed * 0.04 + Math.sin(t * 0.06) * 0.03,
      trunk: Math.sin(t * 0.06) * 0.18,
      antennaZ: Math.sin(t * 0.11) * 0.08,
      antennaX: Math.sin(t * 0.07 + 1) * 0.1,
      fin: Math.sin(t * 0.08) * 0.12,
    };
    const push = {
      tailZ: ax * 0.05 - ay * 0.03 - 0.25 * impact + shake * 0.3,
      tailY: ax * 0.04 + shake * 0.2,
      earZ: ax * 0.05 + ay * 0.02 + 0.3 * impact + shake * 0.25,
      earX: 0.2 * impact + shake * 0.15,
      whisker: ax * 0.05 + 0.15 * impact + shake * 0.35,
      hair: ax * 0.05 + ay * 0.015 + 0.2 * impact + shake * 0.25,
      trunk: ax * 0.06 + ay * 0.02 + shake * 0.3,
      antennaZ: ax * 0.06 + ay * 0.03 + 0.35 * impact + shake * 0.3,
      antennaX: shake * 0.2,
      fin: ax * 0.03 + shake * 0.2,
    };
    for (const [name, { k, keep }] of Object.entries(SPRINGS)) {
      const sp = s.springs[name];
      sp.v = (sp.v + (goal[name] - sp.a) * k + push[name]) * keep;
      sp.a = AR.math.clamp(sp.a + sp.v, -MAX_ANGLE, MAX_ANGLE);
    }
    Object.assign(s, { vx: f.vx || 0, vy: f.vy || 0, grounded: f.grounded, state: f.state });
  }

  AR.SWAY_KINDS = Object.freeze(['tail', 'ear', 'whisker', 'hair', 'trunk', 'antenna', 'fin']);

  // In 2D, which parts sway, on which spring, turning about which point (the
  // 2D drawings' coordinates: facing right, feet at 0, y down), and how much
  // (gain: a share of the spring's swing; big or heavy parts move less).
  const sw = (kind, root, gain = 1) => Object.freeze({ kind, root: Object.freeze(root), gain });
  AR.PART_SWAY_2D = Object.freeze({
    // Tails, from the rump.
    curlyTail: sw('tail', [-30, -62]), tailFeathers: sw('tail', [-30, -80], 0.7), lionTail: sw('tail', [-28, -50]),
    turtleTail: sw('tail', [-28, -40]), sharkTail: sw('tail', [-28, -52], 0.7), elephantTail: sw('tail', [-30, -56]),
    flamingoTail: sw('tail', [-30, -78], 0.7), ratTail: sw('tail', [-30, -44]), tuftTail: sw('tail', [-30, -52]),
    tigerTail: sw('tail', [-28, -50]), puffTail: sw('tail', [-26, -50], 0.5), horseTail: sw('tail', [-30, -64], 0.8),
    goatTail: sw('tail', [-28, -80]), monkeyTail: sw('tail', [-30, -48]), waggyTail: sw('tail', [-30, -60], 0.6),
    parrotTail: sw('tail', [-30, -60], 0.7), unicornTail: sw('tail', [-30, -64], 0.8), wolfTail: sw('tail', [-30, -70], 0.8),
    stingerTail: sw('tail', [-30, -60], 0.35), dolphinTail: sw('tail', [-28, -60], 0.8), fishTail: sw('tail', [-28, -72], 0.8),
    // Ears, from where they meet the head.
    pigEars: sw('ear', [4, -152]), catEars: sw('ear', [0, -150], 0.6), roundEars: sw('ear', [0, -152], 0.7),
    longEars: sw('ear', [12, -156]), floppyEars: sw('ear', [-8, -150]), wolfEars: sw('ear', [0, -146], 0.7),
    elephantEars: sw('ear', [-6, -126], 0.6), monkeyEars: sw('ear', [-14, -130], 0.5),
    // Hair: manes, combs, crests, beards and wattles.
    mane: sw('hair', [6, -128], 0.4), horseMane: sw('hair', [-12, -148], 0.6), unicornMane: sw('hair', [-12, -148], 0.6),
    comb: sw('hair', [12, -156]), crest: sw('hair', [2, -160]), goatBeard: sw('hair', [30, -108]), wattle: sw('hair', [35, -112]),
    // Whiskers, trunks, eye stalks and fins.
    whiskers: sw('whisker', [42, -122]), dragonWhiskers: sw('whisker', [36, -122]),
    dragonMane: sw('hair', [-10, -128], 0.5), dragonTail: sw('tail', [-24, -44], 0.6),
    trunk: sw('trunk', [32, -124]), eyeStalks: sw('antenna', [20, -150]),
    dorsalFin: sw('fin', [-20, -100]), dolphinFin: sw('fin', [-22, -100]), fishFin: sw('fin', [-22, -100]),
  });

  AR.sway = function (f) {
    let s = states.get(f);
    if (!s || f.age < s.age) { s = fresh(f); states.set(f, s); } // new, or a new round
    for (let n = 0; s.age < f.age && n < MAX_STEPS; n++) { s.age++; step(s, f); }
    s.age = f.age;
    const a = (n) => s.springs[n].a;
    return {
      tail: { z: a('tailZ'), y: a('tailY') },
      ear: { z: a('earZ'), x: a('earX') },
      whisker: { z: a('whisker') },
      hair: { z: a('hair') },
      trunk: { z: a('trunk') },
      antenna: { z: a('antennaZ'), x: a('antennaX') },
      fin: { z: a('fin') },
    };
  };
})(window.AR = window.AR || {});

// ---- js/animals/victory.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Victory animations: when a round is won, the winner celebrates (in 2D and
// 3D alike, as both draw from AR.animalPose) until the next round starts.
// The match counts the frames (f.cheer, js/core/match.js); it only changes how
// the winner looks, never the fight.
// Each animal has its own way of celebrating:
//   roar  - leans back and roars, both arms out (big cats, wolves, dragons)
//   flap  - hops, flapping its wings (birds)
//   hop   - jumps for joy, arms up (rabbits, frogs, monkeys...)
//   flex  - shows off its muscles (the heavyweights)
//   rear  - rears up on its back legs, front hooves high (horses, goats)
//   spin  - twirls round twice, then strikes a pose (snakes and sea animals)
//   pump  - punches the air (dogs, rats, porcupines and anyone not listed)
(function (AR) {
  'use strict';

  const OF = Object.freeze({
    lion: 'roar', tiger: 'roar', wolf: 'roar', dragon: 'roar',
    chicken: 'flap', parrot: 'flap', flamingo: 'flap',
    rabbit: 'hop', frog: 'hop', monkey: 'hop',
    pig: 'flex', ox: 'flex', elephant: 'flex', turtle: 'flex', crab: 'flex',
    horse: 'rear', unicorn: 'rear', goat: 'rear', ram: 'rear',
    snake: 'spin', shark: 'spin', dolphin: 'spin', fish: 'spin', scorpion: 'spin',
  });
  const SPIN_FRAMES = 42; // two turns, then the pose

  // Each style: frames since the win -> what it changes in the pose
  // (draw-animal.js: lean, bob (down), hand, kick, tuck, spin; both: both arms
  // up; raised: the arm goes up behind the head, not across the face).
  const STYLES = Object.freeze({
    roar: (t) => ({ lean: -0.24, hand: [62, -128], both: true, raised: true, bob: Math.sin(t * 0.9) * 1.2 }),
    flap: (t) => {
      const lift = Math.abs(Math.sin(t * 0.14)) * 16;
      return { bob: -lift, tuck: lift > 9, hand: Math.floor(t / 5) % 2 ? [20, -172] : [52, -122], both: true, raised: true };
    },
    hop: (t) => {
      const lift = Math.abs(Math.sin(t * 0.16)) * 24;
      return { bob: -lift, tuck: lift > 12, hand: [24, -172], both: true, raised: true };
    },
    flex: (t) => ({ lean: -0.06, hand: Math.floor(t / 24) % 2 ? [42, -168] : [52, -156], both: true, raised: true, bob: 2 }),
    rear: (t) => ({ lean: -0.3, hand: [46, -162 + Math.sin(t * 0.3) * 8], both: true, raised: true, bob: -4 }),
    spin: (t) => (t < SPIN_FRAMES ? { spin: (t / SPIN_FRAMES) * Math.PI * 4, hand: [54, -116] } : { lean: -0.1, hand: [26, -174], both: true, raised: true }),
    pump: (t) => ({ lean: -0.06, hand: [24, -176 + Math.abs(Math.sin(t * 0.2)) * 16], bob: -Math.abs(Math.sin(t * 0.2)) * 4, raised: true }),
  });

  AR.VICTORY_STYLES = Object.freeze(Object.keys(STYLES));
  AR.victoryStyleOf = (animalId) => OF[animalId] || 'pump';

  // The winner's pose changes this frame, or null if it isn't celebrating:
  // only once it is standing (a winner still landing from a jump or finishing
  // a punch celebrates when that is done).
  AR.victoryPose = function (f) {
    if (f.cheer == null || !(f.state === 'idle' || f.state === 'walk') || !f.grounded) return null;
    return STYLES[AR.victoryStyleOf(f.look?.animal)](f.cheer);
  };
})(window.AR = window.AR || {});

// ---- js/animals/draw-animal.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// One shared skeleton for every animal: legs, body, belly, head, eye, arm.
// The fighter's state picks a pose; the animal's parts are layered on top.
// Its build (js/animals/builds.js) gives it its own feet and hands (hooves,
// paws, bird toes, flippers, claws...) and limb thickness; a snake has no
// legs but rests on its coiled tail, and whips the tail out to kick.
// Soft shading and a shine give the round shapes some depth.
(function (AR) {
  'use strict';

  const D = AR.draw;
  // Skeleton anchor points (facing right, feet at 0,0).
  const RIG = Object.freeze({
    body: { x: 0, y: -72, rx: 34, ry: 42 },
    head: { x: 10, y: -128, r: 30 },
    hips: [-13, 13],
    hipY: -38,
    shoulder: [6, -96],
    hand: [26, -70],
  });
  const FLASH = Object.freeze({ body: '#fff', belly: '#fff', accent: '#fff', detail: '#fff' });

  const CROUCH_DROP = 30; // how far a crouching attack lowers the body
  // Body lean while winding up and while the hit is out, by where the attack aims.
  const LEANS = Object.freeze({ mid: [0.04, 0.12], up: [-0.04, -0.2], low: [0.08, 0.22] });

  // Where a leg's foot goes (posed coordinates, facing right): i 0 is the far leg, 1 the near (kicking) one.
  // A hurt leg (js/combat/injuries.js): short steps on it, a dip each time it takes the weight.
  const LIMP = Object.freeze({ step: 0.45, lift: 7, dip: 6, sway: 0.07 });
  AR.LIMP = LIMP;

  function footOf(p, hx, i) {
    if (p.kick && i === 1) return p.kick;
    if (p.tuck) return [hx + 10, -16];
    if (p.crouch) return [hx + (i ? 20 : -16), -p.crouch]; // knees bent, feet still on the floor
    if (p.limp === 'walk' && i === 1) return [hx + p.swing * LIMP.step, 0]; // short steps on the hurt leg
    if (p.limp === 'stand' && i === 1) return [hx + 6, -LIMP.lift]; // standing, the hurt foot is held up
    return [hx + p.swing * (i === 0 ? -1 : 1), 0];
  }

  // How the body is posed this frame.
  function poseOf(f) {
    const p = { lean: 0, bob: 0, swing: 0, tuck: false, lying: false, hand: RIG.hand, kick: null, spin: 0, crouch: 0, limp: null, // limp: 'walk' or 'stand' with a hurt leg
      both: false, // both arms up (the far arm shows too)
      raised: false, // an arm up behind the head (celebrating), drawn before the head
      coil: Boolean(AR.buildOf(f.look?.animal).coil) }; // a snake, on its coiled tail
    if (f.state === 'finishing' && f.finish) return Object.assign(p, SKILL_POSES[f.finish.move.pose](f)); // its finisher
    const cheering = AR.victoryPose(f); // the round's winner celebrating (js/animals/victory.js)
    if (cheering) return Object.assign(p, cheering);
    const hurtLeg = Boolean(f.injury?.has.includes('legs'));
    switch (f.state) {
      case 'idle': p.bob = Math.sin(f.age * 0.08) * 2; if (hurtLeg) { p.limp = 'stand'; p.lean = -LIMP.sway; } break;
      case 'walk': {
        const s = Math.sin(f.age * 0.25);
        p.swing = s * 12;
        p.bob = -Math.abs(s) * 3;
        if (hurtLeg) { // limping: dips and leans when the hurt leg takes the weight
          p.limp = 'walk';
          p.bob += Math.max(0, -s) * LIMP.dip;
          p.lean = s < 0 ? -s * LIMP.sway * 2 : 0;
        }
        break;
      }
      case 'dash': p.lean = f.dash.dir === f.facing ? 0.35 : -0.2; p.swing = Math.sin(f.age * 0.6) * 16; break; // in, or backing off
      case 'air': p.tuck = true; break;
      case 'takeoff': p.crouch = p.bob = 8; break; // bends its knees to jump
      case 'block':
      case 'blockstun': p.hand = [30, -112]; p.lean = -0.05; break;
      case 'hitstun': p.lean = -0.25; break;
      case 'throwing': Object.assign(p, { both: true, hand: [36, -165], lean: -0.15 }); break; // holding the foe up
      case 'held': p.tuck = true; p.lean = -0.3; break; // held up, kicking
      case 'down': // knocked down: lying there, getting up (or rolling back)
        if (f.woke === 'roll') { p.tuck = true; p.spin = -f.facing * f.age * 0.45; break; }
        // falls through
      case 'ko': p.lying = f.grounded; p.lean = -0.4; p.tuck = !f.grounded; break;
      case 'attack': {
        const { box, kind, aim, crouch } = f.attack.move;
        const active = AR.combat.activeHitbox(f) !== null;
        // Crouching moves lower the whole body; the hand or foot still reaches the hitbox.
        p.crouch = crouch && f.grounded ? CROUCH_DROP : 0;
        p.bob = p.crouch;
        const target = [box.x + box.w * (active ? 1 : 0.45), -(box.y - box.h / 2) - p.bob];
        if (kind === 'kick') p.kick = target; else p.hand = target;
        p.both = kind === 'throw'; // a throw grabs with both arms
        p.lean = (LEANS[aim] || LEANS.mid)[active ? 1 : 0]; // uppercuts and high kicks lean back
        p.tuck = !f.grounded;
        break;
      }
      case 'special': Object.assign(p, SKILL_POSES[f.action.pose ?? f.action.skill.pose](f)); break; // a.pose: Mimic's copied pose
    }
    return p;
  }

  // Body poses for special moves (named by each special's `pose`).
  const SKILL_POSES = Object.freeze({
    throw: () => ({ hand: [44, -128], lean: 0.08 }),
    lunge: () => ({ hand: [52, -100], lean: 0.3 }),
    tongue: () => ({ lean: 0.12 }),
    spin: (f) => ({ tuck: true, spin: f.age * 0.7 }),
    dive: (f) => ({ tuck: true, lean: f.vy > 0 ? 0.4 : -0.2 }),
    charge: () => ({ lean: 0.4, hand: [40, -82] }),
    swipe: (f) => ({ lean: 0.1, hand: Math.floor(f.action.frame / 8) % 2 ? [48, -80] : [46, -130] }),
    kick: () => ({ tuck: true, kick: [72, -62], lean: -0.15 }),
    breath: () => ({ lean: 0.15, hand: [8, -84] }),
    bow: () => ({ lean: -0.05, hand: [56, -118] }),
    bark: () => ({ lean: -0.08, hand: [12, -80] }),
    uppercut: () => ({ lean: -0.3, hand: [34, -160], tuck: true }),
    flap: (f) => ({ lean: -0.05, hand: Math.floor(f.action.frame / 5) % 2 ? [20, -150] : [40, -110] }),
    sting: () => ({ lean: 0.25, hand: [36, -96] }),
    pincers: () => ({ lean: -0.1, hand: [44, -146] }),
  });
  AR.SKILL_POSES = SKILL_POSES;
  // The same pose drives the 3D models (js/render3d/animal-model.js).
  AR.animalPose = poseOf;
  AR.animalFoot = footOf;
  AR.ANIMAL_RIG = RIG;

  const HOOF = '#3b2a24';
  const NAIL = '#f1e7d4';
  const CLAW = '#fbf4e8';
  const SHADE = 'rgba(43, 15, 21, 0.16)';
  const SHINE = 'rgba(255, 255, 255, 0.32)';
  const BLUSH = 'rgba(255, 110, 140, 0.45)';
  const LIMB_WIDTH = 1.6; // 2D limb width per unit of the build's limb radius

  // Feet, standing at (x, y), facing right. c: the animal's colours.
  const toeLines = (ctx, x, y, n, gap) => {
    ctx.strokeStyle = D.OUTLINE; ctx.lineWidth = 1.6;
    for (let k = 1; k < n; k++) { ctx.beginPath(); ctx.moveTo(x + 6 + k * gap, y - 6); ctx.lineTo(x + 7 + k * gap, y - 1); ctx.stroke(); }
  };
  const claws = (ctx, x, y, n) => {
    for (let k = 0; k < n; k++) D.poly(ctx, [[x + 13, y - 7 + k * 4], [x + 21, y - 4 + k * 4], [x + 13, y - 3 + k * 4]], CLAW);
  };
  const FEET_2D = Object.freeze({
    paw: (ctx, x, y, c) => { D.ellipse(ctx, x + 5, y - 3, 12, 7, c.accent); toeLines(ctx, x, y, 3, 3.5); },
    hoof: (ctx, x, y, c) => {
      D.ellipse(ctx, x + 3, y - 9, 10, 5, c.body);
      D.poly(ctx, [[x - 6, y - 8], [x + 12, y - 8], [x + 15, y], [x - 8, y]], HOOF);
    },
    bird: (ctx, x, y, c) => {
      for (const [dx, dy] of [[16, 0], [13, -5], [-9, -1]]) D.line(ctx, x, y - 2, x + dx, y + dy, c.accent, 3);
    },
    flipper: (ctx, x, y, c) => D.ellipse(ctx, x + 8, y - 3, 17, 5, c.accent, -0.08),
    claw: (ctx, x, y, c) => { D.ellipse(ctx, x + 4, y - 4, 11, 7, c.accent); claws(ctx, x, y, 2); },
    stump: (ctx, x, y, c) => {
      D.ellipse(ctx, x + 3, y - 8, 15, 9, c.body);
      for (const dx of [6, 12, 17]) D.ellipse(ctx, x + dx, y - 3, 3.4, 2.6, NAIL);
    },
    tailTip: (ctx, x, y, c) => D.poly(ctx, [[x - 8, y - 7], [x + 14, y], [x - 8, y + 7]], c.body),
  });
  // Hands: the end of the arm (a punch lands with it).
  const HANDS_2D = Object.freeze({
    paw: (ctx, x, y, c) => D.ellipse(ctx, x, y, 9, 9, c.body),
    hoof: (ctx, x, y, c) => { D.ellipse(ctx, x, y, 8.5, 8.5, c.body); D.ellipse(ctx, x + 6, y, 5, 7.5, HOOF); },
    wing: (ctx, x, y, c) => {
      D.ellipse(ctx, x + 2, y, 14, 8, c.body, -0.3);
      ctx.strokeStyle = D.OUTLINE; ctx.lineWidth = 1.5;
      for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x - 6, y + k * 2); ctx.lineTo(x + 10, y + k * 4 - 2); ctx.stroke(); }
    },
    fin: (ctx, x, y, c) => D.ellipse(ctx, x + 2, y, 12, 6, c.body, 0.3),
    claw: (ctx, x, y, c) => { D.ellipse(ctx, x, y, 9, 9, c.body); claws(ctx, x - 6, y + 3, 2); },
    stump: (ctx, x, y, c) => D.ellipse(ctx, x, y, 11, 11, c.body),
  });

  function drawLegs(ctx, p, c, build) {
    RIG.hips.forEach((hx, i) => {
      const foot = footOf(p, hx, i);
      D.line(ctx, hx, RIG.hipY, foot[0], foot[1], c.body, build.leg * LIMB_WIDTH);
      if (i === 0) shadeLine(ctx, hx, RIG.hipY, foot[0], foot[1], build.leg * LIMB_WIDTH); // the far leg is in shadow
      FEET_2D[build.feet](ctx, foot[0], foot[1], c);
    });
  }

  // A snake: no legs, but a coiled tail under the body, sliding as it moves,
  // with the end curling out behind; a kick whips the tail out to the target.
  function drawCoil(ctx, p, c) {
    const slide = p.swing * 0.35;
    const squash = p.crouch ? 0.7 : p.tuck ? 0.85 : 1;
    const coil = (x, y, rx, ry, width, color) => D.stroke(ctx, color, width, (k) => k.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2));
    D.stroke(ctx, c.body, 9, (k) => { k.moveTo(-30, -10); k.quadraticCurveTo(-56, -6, -58, -22); k.quadraticCurveTo(-58, -30, -50, -32); });
    coil(slide - 2, -11 * squash, 30, 7, 15, c.body);
    coil(-slide + 2, -27 * squash, 24, 6, 14, c.body);
    D.stroke(ctx, c.belly, 3, (k) => k.ellipse(slide - 2, -11 * squash + 5, 24, 3, 0, 0.2, Math.PI - 0.2)); // the pale underside
    if (p.kick) { // the tail whips out, thinning to its tip
      const [tx, ty] = p.kick;
      const mid = [(tx - 10) / 2, Math.min(ty, -20) - 18];
      D.stroke(ctx, c.body, 13, (k) => { k.moveTo(-6, -22); k.quadraticCurveTo(mid[0], mid[1], tx - 8, ty); });
      FEET_2D.tailTip(ctx, tx - 6, ty, c);
    }
  }

  // A limb's shadow: a see-through dark line over it (no outline).
  function shadeLine(ctx, x1, y1, x2, y2, width) {
    ctx.strokeStyle = SHADE;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }

  function drawArm(ctx, p, c, build) {
    D.line(ctx, RIG.shoulder[0], RIG.shoulder[1], p.hand[0], p.hand[1], c.body, build.arm * LIMB_WIDTH + 1);
    HANDS_2D[build.hands](ctx, p.hand[0], p.hand[1], c);
  }

  // Both arms up (celebrating): the far arm too, behind the body, in shadow.
  function drawFarArm(ctx, p, c, build) {
    const hand = [p.hand[0] - 16, p.hand[1] + 4];
    D.line(ctx, RIG.shoulder[0] - 10, RIG.shoulder[1], hand[0], hand[1], c.body, build.arm * LIMB_WIDTH + 1);
    shadeLine(ctx, RIG.shoulder[0] - 10, RIG.shoulder[1], hand[0], hand[1], build.arm * LIMB_WIDTH + 1);
    HANDS_2D[build.hands](ctx, hand[0], hand[1], c);
  }

  // Soft shading inside an ellipse: darker towards the back and bottom, a shine at the top front.
  function shade(ctx, x, y, rx, ry) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x, y, rx - 2, ry - 2, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = SHADE;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.ellipse(x + rx * 0.22, y - ry * 0.18, rx * 0.95, ry * 0.92, 0, 0, Math.PI * 2);
    ctx.fill('evenodd');
    ctx.fillStyle = SHINE;
    ctx.beginPath();
    ctx.ellipse(x + rx * 0.28, y - ry * 0.55, rx * 0.3, ry * 0.16, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Fight marks (js/combat/injuries.js), each where its hit landed: on the
  // head, the body or the near leg. u, v (-1 to 1) spread them over that part.
  const MARK_AREAS = Object.freeze({ head: { x: 2, y: -118, w: 10, h: 8 }, body: { x: 2, y: -76, w: 14, h: 18 } });
  function markSpot(m, p) {
    if (m.zone !== 'legs') { const a = MARK_AREAS[m.zone]; return [a.x + m.u * a.w, a.y + m.v * a.h]; }
    if (p.coil) return [-6 + m.u * 16, -16 + m.v * 8]; // on the coil
    const hx = RIG.hips[1];
    const foot = footOf(p, hx, 1);
    const t = 0.45 + m.v * 0.15; // partway down the near leg
    return [hx + (foot[0] - hx) * t, RIG.hipY + (foot[1] - RIG.hipY) * t];
  }
  // Marks are soft, without the game's dark outline (they are on the skin, not things).
  const blot = (ctx, x, y, rx, ry, fill) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); };
  const thin = (ctx, x1, y1, x2, y2, color, width) => {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  };
  function drawMark(ctx, m, [x, y]) {
    const s = m.size;
    if (m.kind === 'bruise') {
      blot(ctx, x, y, 7 * s, 5 * s, 'rgba(112, 58, 150, 0.42)');
      blot(ctx, x, y, 4 * s, 3 * s, 'rgba(84, 36, 120, 0.4)');
    } else if (m.kind === 'scrape') { // a ragged row of raw patches, darker in the middle
      blot(ctx, x - 4 * s, y - 1 * s, 4.5 * s, 3 * s, 'rgba(214, 86, 86, 0.55)');
      blot(ctx, x + 1 * s, y + 0.5 * s, 5 * s, 3.5 * s, 'rgba(214, 86, 86, 0.55)');
      blot(ctx, x + 5.5 * s, y + 2 * s, 3 * s, 2.2 * s, 'rgba(214, 86, 86, 0.55)');
      blot(ctx, x, y, 2.2 * s, 1.6 * s, 'rgba(170, 52, 50, 0.6)');
    } else { // scratch: three thin claw lines
      for (const k of [-1, 0, 1]) thin(ctx, x - 5 * s + k * 3, y - 5 * s, x + 4 * s + k * 3, y + 5 * s, '#b3263b', 1.6);
    }
  }
  function drawMarks(ctx, f, zone, p) {
    if (f.flash > 0 || !f.injury) return;
    for (const m of f.injury.marks) if (m.zone === zone) drawMark(ctx, m, markSpot(m, p));
  }
  AR.markSpot2d = markSpot;

  // Bandages on injured parts (js/combat/injuries.js): a headband when dazed,
  // wraps round the chest for cracked ribs, a wrap on the hurt leg.
  const BANDAGE = '#f4efe2';
  const TAPE = '#c9bfa8';
  function drawBandages(ctx, f, part, p) {
    const has = f.injury?.has;
    if (!has || f.flash > 0) return;
    if (part === 'legs' && has.includes('legs') && p.coil) D.line(ctx, 6, -36, 12, -3, BANDAGE, 10); // round the coil
    else if (part === 'legs' && has.includes('legs')) {
      const hx = RIG.hips[1];
      const foot = footOf(p, hx, 1);
      const at = (t) => [hx + (foot[0] - hx) * t, RIG.hipY + (foot[1] - RIG.hipY) * t];
      const [a, b] = [at(0.3), at(0.62)];
      D.line(ctx, a[0], a[1], b[0], b[1], BANDAGE, 12);
      for (const t of [0.4, 0.52]) { const [x, y] = at(t); D.line(ctx, x - 6, y - 1, x + 6, y + 2, TAPE, 1); }
    }
    if (part === 'body' && has.includes('ribs')) {
      D.line(ctx, -30, -82, 30, -76, BANDAGE, 9);
      D.line(ctx, -27, -66, 27, -72, BANDAGE, 9); // two wraps, crossing a little
    }
    if (part === 'head' && has.includes('dazed')) {
      D.line(ctx, -16, -155, 36, -150, BANDAGE, 9); // across the forehead, above the eye
      D.ellipse(ctx, -20, -153, 5, 4, BANDAGE); // the knot, with its two ends
      D.line(ctx, -22, -151, -32, -141, BANDAGE, 4);
      D.line(ctx, -22, -153, -34, -153, BANDAGE, 4);
    }
  }

  function drawEye(ctx, f) {
    const { x, y } = RIG.head;
    if (f.state === 'ko') { D.text(ctx, 'x', x + 13, y + 3, { size: 20 }); return; }
    D.ellipse(ctx, x + 13, y - 4, 8, 9, '#fff');
    D.circle(ctx, x + 16, y - 3, 4.5, D.OUTLINE);
    D.circle(ctx, x + 17.5, y - 5, 1.7, '#fff'); // a shine, so it looks alive
    D.line(ctx, x + 2, y - 18, x + 22, y - 12, D.OUTLINE, 1); // determined brow
    ctx.fillStyle = BLUSH;
    ctx.beginPath(); ctx.ellipse(x + 8, y + 10, 6, 3.5, 0, 0, Math.PI * 2); ctx.fill(); // a rosy cheek
  }

  // Each part, swaying about its root if it is a loose one (js/animals/sway.js).
  const drawLayer = (ctx, look, layer, f, sway) => {
    for (const { part, colors, name } of look.layers[layer]) {
      const loose = AR.PART_SWAY_2D[name];
      if (loose) {
        ctx.save();
        ctx.translate(loose.root[0], loose.root[1]);
        ctx.rotate(-sway[loose.kind].z * loose.gain); // the swing is anticlockwise in the picture; y is down here
        ctx.translate(-loose.root[0], -loose.root[1]);
      }
      part.draw(ctx, RIG, f.flash > 0 ? FLASH : colors, f);
      if (loose) ctx.restore();
    }
  };

  AR.drawAnimal = function (ctx, f) {
    const { look } = f;
    const c = f.flash > 0 ? FLASH : look.colors;
    const p = poseOf(f);
    const sway = AR.sway(f); // loose parts on their springs
    const build = AR.buildOf(look.animal);
    const plain = f.flash > 0; // flashing white: no shading

    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.scale(f.facing, 1); // drawn facing right, mirrored when facing left
    if (p.lying) { ctx.translate(0, -30); ctx.rotate(-Math.PI / 2); } else ctx.rotate(p.lean);
    ctx.translate(0, p.bob);
    if (p.spin) { ctx.translate(0, -75); ctx.rotate(p.spin); ctx.translate(0, 75); }

    drawLayer(ctx, look, 'back', f, sway);
    if (build.coil) drawCoil(ctx, p, c);
    else drawLegs(ctx, p, c, build);
    if (p.both) drawFarArm(ctx, p, c, build);
    drawMarks(ctx, f, 'legs', p);
    drawBandages(ctx, f, 'legs', p);
    D.ellipse(ctx, RIG.body.x, RIG.body.y, RIG.body.rx, RIG.body.ry, c.body);
    if (!plain) shade(ctx, RIG.body.x, RIG.body.y, RIG.body.rx, RIG.body.ry);
    D.ellipse(ctx, RIG.body.x + 10, RIG.body.y + 6, 18, 28, c.belly);
    drawMarks(ctx, f, 'body', p);
    drawBandages(ctx, f, 'body', p);
    drawLayer(ctx, look, 'mid', f, sway);
    if (p.raised) drawArm(ctx, p, c, build);
    D.ellipse(ctx, RIG.head.x, RIG.head.y, RIG.head.r, RIG.head.r, c.body);
    if (!plain) shade(ctx, RIG.head.x, RIG.head.y, RIG.head.r, RIG.head.r);
    drawMarks(ctx, f, 'head', p);
    if (!look.ownEyes) drawEye(ctx, f);
    drawLayer(ctx, look, 'face', f, sway);
    drawBandages(ctx, f, 'head', p);
    if (!p.raised) drawArm(ctx, p, c, build);

    ctx.restore();
  };
})(window.AR = window.AR || {});

// ---- js/animals/skins.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Colour skins: other colours for every animal, made by shifting its own
// palette (so each animal keeps its pattern, just recoloured). Classic is
// always available; the others are earned (js/progress/skin-unlocks.js).
// A skin recolours the whole fighter, including the parts a fusion borrows.
(function (AR) {
  'use strict';

  const { mixHue } = AR.color;

  const skin = (s) => Object.freeze(s);

  AR.SKINS = Object.freeze([
    skin({ id: 'classic', name: 'Classic' }),
    skin({ id: 'shadow', name: 'Shadow', shift: ({ h, s, l }) => ({ h: mixHue(h, 275, 0.55), s: s * 0.65, l: l * 0.5 + 0.06 }) }),
    skin({ id: 'frost', name: 'Frost', shift: ({ h, s, l }) => ({ h: mixHue(h, 200, 0.75), s: s * 0.6 + 0.1, l: 0.4 + l * 0.55 }) }),
    skin({ id: 'golden', name: 'Golden', shift: ({ h, s, l }) => ({ h: mixHue(h, 45, 0.85), s: Math.max(s, 0.8), l: 0.2 + l * 0.55 }) }),
  ]);
  AR.SKIN_IDS = Object.freeze(AR.SKINS.map((s) => s.id));

  // Unknown ids are Classic.
  AR.skinById = (id) => AR.SKINS.find((s) => s.id === id) || AR.SKINS[0];

  // An animal's colours in a skin (the same object for Classic).
  AR.skinColors = function (colors, id) {
    const s = AR.skinById(id);
    if (!s.shift) return colors;
    return Object.freeze(Object.fromEntries(Object.entries(colors).map(([k, v]) => [k, AR.color.isHex(v) ? AR.color.adjust(v, s.shift) : v])));
  };
})(window.AR = window.AR || {});

// ---- js/animals/fusion.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Fusion: combine a base animal with an optional second animal.
//   name     - 2nd animal's adjective + base name ("Flying Pig")
//   stats    - 70% base + 30% second, then both traits adjust them
//   look     - base body + the second animal's signature parts in its colours
//   skills   - base special on slot 1, second animal's special on slot 2
//   ultimate - both specials chained, powered up, named from both animals
// A pure animal (no fusion, or fused with itself) gets the Purebred bonus
// instead: +15% health and power, 30% shorter cooldowns, a stronger ultimate.
(function (AR) {
  'use strict';

  const LAYERS = ['back', 'mid', 'face'];
  const BLENDED = ['hp', 'power', 'speed', 'jump'];
  const PUREBRED_BONUS = 1.15; // health and power

  // skin: a colour skin id (js/animals/skins.js); it recolours both animals' parts.
  function buildLook(base, extra, skin) {
    const baseColors = AR.skinColors(base.colors, skin);
    const own = base.parts.map((name) => ({ name, colors: baseColors }));
    const borrowed = extra
      ? extra.signature.filter((n) => !base.parts.includes(n)).map((name) => ({ name, colors: AR.skinColors(extra.colors, skin) }))
      : [];
    const parts = [...own, ...borrowed].map((p) => ({ ...p, part: AR.PARTS[p.name] }));
    return Object.freeze({
      animal: base.id, // whose body it is (its kind of eyes in 3D)
      colors: baseColors,
      layers: Object.fromEntries(LAYERS.map((l) => [l, parts.filter((p) => p.part.layer === l)])),
      ownEyes: parts.some((p) => AR.EYE_PARTS.has(p.name)),
    });
  }

  function buildStats(base, extra, traits) {
    const stats = { airJumps: 0, meterGain: 1 };
    for (const k of BLENDED) stats[k] = extra ? base.stats[k] * 0.7 + extra.stats[k] * 0.3 : base.stats[k];
    if (!extra) { stats.hp *= PUREBRED_BONUS; stats.power *= PUREBRED_BONUS; }
    for (const t of traits) t.build?.(stats);
    stats.hp = Math.round(stats.hp);
    return Object.freeze(stats);
  }

  AR.fuse = function (baseId, extraId = null, skin = 'classic') {
    const base = AR.animalById(baseId);
    const second = extraId ? AR.animalById(extraId) : null;
    if (!base || (extraId && !second)) throw new Error(`Unknown animal: ${base ? extraId : baseId}`);
    const extra = second === base ? null : second;
    const traits = Object.freeze([base, extra].filter(Boolean).map((a) => AR.TRAITS[a.trait]));

    return Object.freeze({
      name: extra ? `${extra.adjective} ${base.name}` : base.name,
      base: base.id,
      extra: extra ? extra.id : null,
      pure: !extra,
      stats: buildStats(base, extra, traits),
      look: buildLook(base, extra, skin),
      kit: Object.freeze({
        skills: Object.freeze({ special1: base.special, special2: extra ? extra.special : null }),
        traits,
        cooldownScale: (extra ? 1 : 0.7) * traits.reduce((scale, t) => scale * (t.cooldown ?? 1), 1),
        ultimate: Object.freeze(extra
          ? { name: `${extra.ult[0]} ${base.ult[1]}`,
            steps: [{ skill: extra.special, power: 1.6 }, { skill: base.special, power: 1.6 }] }
          : { name: `${base.ult[0]} ${base.ult[1]}`, steps: [{ skill: base.special, power: 2 }] }),
      }),
    });
  };
})(window.AR = window.AR || {});

// ---- js/animals/build.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Turns an animal (or a fusion of two) into a ready-to-fight fighter.
// boss: Arcade mode's final rival, tougher and stronger than usual.
// skin: a colour skin (js/animals/skins.js); only changes the look.
(function (AR) {
  'use strict';

  AR.BOSS_BOOST = Object.freeze({ hp: 1.5, power: 1.15 });

  AR.buildFighter = function ({ base, extra = null, name, boss = false, skin = 'classic' }) {
    const spec = AR.fuse(base, extra, skin);
    const stats = boss
      ? { ...spec.stats, hp: Math.round(spec.stats.hp * AR.BOSS_BOOST.hp), power: spec.stats.power * AR.BOSS_BOOST.power }
      : spec.stats;
    const f = AR.createFighter({ name: name || spec.name, x: 0, stats, look: spec.look, kit: spec.kit });
    f.species = spec;
    return f;
  };
})(window.AR = window.AR || {});

// ---- js/fighters/draw-fighter.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Draws a fighter: ground shadow, ultimate aura, its animal body, skill
// extras (the frog's tongue), poison bubbles, a player tag (P1, CPU...), a guard
// bar while their block is being worn down, and (debug) boxes.
(function (AR) {
  'use strict';

  function drawBoxes(ctx, f) {
    const hurt = AR.combat.hurtbox(f);
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#3cf';
    ctx.strokeRect(hurt.x, hurt.y, hurt.w, hurt.h);
    const hit = AR.combat.activeHitbox(f);
    if (hit) {
      ctx.fillStyle = 'rgba(255, 40, 40, 0.45)';
      ctx.fillRect(hit.x, hit.y, hit.w, hit.h);
    }
  }

  function drawAura(ctx, f) {
    ctx.fillStyle = `rgba(255, 210, 60, ${0.3 + Math.sin(f.age * 0.5) * 0.15})`;
    ctx.beginPath();
    ctx.ellipse(f.x, f.y - 80, 70, 100, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPoison(ctx, f) {
    for (let i = 0; i < 3; i++) {
      const rise = (f.age * 1.5 + i * 20) % 60;
      AR.draw.circle(ctx, f.x - 20 + i * 20, f.y - f.h - rise, 6 - rise / 15, 'rgba(155, 225, 93, 0.8)');
    }
  }

  // Shrinks as blocked hits wear the guard down; red when about to break.
  function drawGuard(ctx, f) {
    const left = 1 - f.guard / AR.GUARD.MAX;
    AR.draw.bar(ctx, f.x - 40, f.y - f.h - 30, 80, 8, left, { fill: left < 0.35 ? '#ff5a3c' : '#7fd8ff' });
  }

  // tag: { text, color } shown above the head, short so close fighters' tags don't collide.
  // platforms: where the shadow falls (on a platform below, or the floor).
  AR.drawFighter = function (ctx, f, showBoxes = false, tag = null, platforms = []) {
    const acting = f.state === 'special' ? f.action : null;
    const under = AR.physics.surfaceBelow(f.x, f.y, platforms);
    AR.draw.shadow(ctx, f.x, under, f.w, under - f.y);
    if (acting && acting.armor) drawAura(ctx, f);
    AR.drawAnimal(ctx, f);
    AR.drawFighterExtras(ctx, f, showBoxes, tag);
  };

  // Everything drawn over the animal: skill extras, poison, guard bar, tag and
  // (debug) boxes. The 3D mode draws these over its 3D animals too.
  AR.drawFighterExtras = function (ctx, f, showBoxes = false, tag = null) {
    const acting = f.state === 'special' ? f.action : null;
    if (acting && acting.skill.draw) acting.skill.draw(ctx, f, acting);
    if (f.poison) drawPoison(ctx, f);
    if (f.guard > 0 && f.state !== 'ko') drawGuard(ctx, f);
    if (tag && f.state !== 'ko') AR.draw.text(ctx, tag.text, f.x, f.y - f.h - 40, { size: 22, fill: tag.color });
    if (showBoxes) drawBoxes(ctx, f);
  };
})(window.AR = window.AR || {});

// ---- js/world/scenery.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Painting helpers shared by the stages (js/world/stages/): sky, hills, sun or
// moon, and the floor. Stages paint once onto a hidden canvas (js/world/arena.js),
// so these favour simple flat shapes. v is the view (js/core/view.js): on wide
// or tall screens a stage carries on past the 1280x720 game, from -v.x to W + v.x.
(function (AR) {
  'use strict';

  const { WIDTH: W, HEIGHT: H, GROUND_Y: G } = AR.config;
  const TAU = Math.PI * 2;

  // Fill one path in a flat colour (no outline: the outline is for fighters).
  function fill(ctx, color, build) {
    ctx.fillStyle = color;
    ctx.beginPath();
    build(ctx);
    ctx.fill();
  }

  AR.scenery = Object.freeze({
    fill,

    // A sky from the top of the game down to the floor. stops: [[0..1, colour], ...].
    // Above the game (tall screens) it carries on in the first colour.
    sky(ctx, v, stops) {
      ctx.fillStyle = stops[0][1];
      ctx.fillRect(-v.x, -v.y, v.w, v.y);
      const sky = ctx.createLinearGradient(0, 0, 0, G);
      for (const [at, color] of stops) sky.addColorStop(at, color);
      ctx.fillStyle = sky;
      ctx.fillRect(-v.x, 0, v.w, G);
    },

    // A sun or moon with a soft glow around it.
    disc(ctx, x, y, r, color, glow) {
      if (glow) fill(ctx, glow, (c) => c.arc(x, y, r * 1.75, 0, TAU));
      fill(ctx, color, (c) => c.arc(x, y, r, 0, TAU));
    },

    // Rolling hills across the whole view: `waves` humps over the game's width.
    hills(ctx, v, color, baseY, amp, waves) {
      fill(ctx, color, (c) => {
        c.moveTo(-v.x, G);
        for (let x = -v.x; x <= W + v.x + 20; x += 20) {
          c.lineTo(x, baseY - Math.sin((x / W) * Math.PI * waves) ** 2 * amp);
        }
        c.lineTo(W + v.x + 20, G);
      });
    },

    // Every `step` pixels across the view (for posts, trees, tiles...).
    across(v, step, start = 0) {
      const xs = [];
      for (let x = start - Math.ceil(v.x / step) * step; x < W + v.x; x += step) xs.push(x);
      return xs;
    },

    // The floor the fighters stand on: a gradient, a rim along its edge, and a
    // faint ring in the middle. Below the game (tall screens) it carries on.
    floor(ctx, v, { top, bottom, rim, ring = 'rgba(255, 230, 180, 0.25)' }) {
      const ground = ctx.createLinearGradient(0, G, 0, H);
      ground.addColorStop(0, top);
      ground.addColorStop(1, bottom);
      ctx.fillStyle = ground;
      ctx.fillRect(-v.x, G, v.w, H - G);
      ctx.fillStyle = bottom;
      ctx.fillRect(-v.x, H, v.w, v.y);
      ctx.fillStyle = rim;
      ctx.fillRect(-v.x, G, v.w, 6);
      ctx.strokeStyle = ring;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(W / 2, G + 55, 420, 38, 0, 0, TAU);
      ctx.stroke();
    },

    // The floating platforms (AR.config.PLATFORMS), in the stage's own style
    // (look.kind: planks, driftwood, ice, stone or coral) and colours: a slab with
    // a bright top edge, a darker underside and a dark outline so they read
    // clearly against any background, plus that style's details.
    platforms(ctx, look) {
      const { top, side, under, outline = '#2b0f15' } = look;
      for (const p of AR.config.PLATFORMS) {
        const w = p.x2 - p.x1;
        ctx.fillStyle = outline;
        ctx.fillRect(p.x1 - 3, p.y - 3, w + 6, 27);
        ctx.fillStyle = side;
        ctx.fillRect(p.x1, p.y, w, 21);
        ctx.fillStyle = top;
        ctx.fillRect(p.x1, p.y, w, 7);
        ctx.fillStyle = under;
        ctx.fillRect(p.x1, p.y + 15, w, 6);
        (PLATFORM_DETAILS[look.kind] || PLATFORM_DETAILS.planks)(ctx, p, look, outline);
      }
    },

    // A repeatable "random" number from 0 to 1 for item i (stars, snowflakes...),
    // so a stage looks the same every time it is painted.
    jitter: (i, salt = 1) => {
      const s = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
      return s - Math.floor(s);
    },

    // Wraps x into the view's width (things that drift across and come round again).
    wrap: (x, v, margin = 60) => {
      const span = v.w + margin * 2;
      return ((((x + v.x + margin) % span) + span) % span) - v.x - margin;
    },
  });

  // Each platform style's details, drawn on the plain slab (p: the platform).
  const PLATFORM_DETAILS = {
    planks(ctx, p, { under }) { // board gaps with a nail each side
      ctx.fillStyle = under;
      for (let x = p.x1 + 40; x < p.x2 - 20; x += 60) {
        ctx.fillRect(x, p.y + 7, 3, 8);
        ctx.fillRect(x - 8, p.y + 9, 2, 2);
        ctx.fillRect(x + 9, p.y + 9, 2, 2);
      }
    },
    driftwood(ctx, p, { side, under }, outline) { // rounded log ends and rope ties
      for (const x of [p.x1, p.x2]) AR.draw.circle(ctx, x, p.y + 10, 11, outline);
      for (const x of [p.x1, p.x2]) AR.draw.circle(ctx, x, p.y + 10, 8, side);
      ctx.fillStyle = under;
      for (const x of [p.x1 + 30, p.x2 - 36]) ctx.fillRect(x, p.y, 6, 21);
    },
    ice(ctx, p, { side }) { // icicles hanging under
      ctx.fillStyle = side;
      for (let x = p.x1 + 12, i = 0; x < p.x2 - 8; x += 26, i++) {
        ctx.beginPath();
        ctx.moveTo(x - 5, p.y + 21);
        ctx.lineTo(x + 5, p.y + 21);
        ctx.lineTo(x, p.y + 30 + (i % 3) * 6);
        ctx.fill();
      }
    },
    stone(ctx, p, { under }) { // block seams
      ctx.fillStyle = under;
      for (let x = p.x1 + 50; x < p.x2 - 20; x += 50) ctx.fillRect(x, p.y + 7, 3, 14);
    },
    coral(ctx, p, { top, under }) { // bumps on top and little branches under
      for (let x = p.x1 + 14, i = 0; x < p.x2 - 8; x += 34, i++) AR.draw.circle(ctx, x, p.y + 1, 6 + (i % 2) * 2, top);
      ctx.fillStyle = under;
      for (let x = p.x1 + 30; x < p.x2 - 20; x += 56) ctx.fillRect(x, p.y + 21, 4, 10);
    },
  };

  // Each stage file adds itself here; js/world/stages.js looks them up.
  AR.addStage = (stage) => { AR.STAGES = Object.freeze([...(AR.STAGES || []), Object.freeze(stage)]); };
})(window.AR = window.AR || {});

// ---- js/world/stages/farm.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Stage: Sunset Farm, the original barnyard at sunset.
(function (AR) {
  'use strict';

  const { WIDTH: W, GROUND_Y: G } = AR.config;
  const S = AR.scenery;

  function paintBarn(ctx, x, y) {
    ctx.fillStyle = '#5a1f2a';
    ctx.fillRect(x, y, 150, 110);
    S.fill(ctx, '#5a1f2a', (c) => { c.moveTo(x - 15, y); c.lineTo(x + 75, y - 60); c.lineTo(x + 165, y); }); // roof
    ctx.strokeStyle = '#2b0f15';
    ctx.lineWidth = 4;
    ctx.strokeRect(x + 50, y + 45, 50, 65); // door
    ctx.beginPath(); ctx.moveTo(x + 50, y + 45); ctx.lineTo(x + 100, y + 110); ctx.stroke();
  }

  function paintFence(ctx, v) {
    ctx.fillStyle = '#7a4a2a';
    for (const x of S.across(v, 90, 10)) ctx.fillRect(x, G - 90, 14, 90);
    ctx.fillRect(-v.x, G - 75, v.w, 10);
    ctx.fillRect(-v.x, G - 40, v.w, 10);
  }

  AR.addStage({
    id: 'farm',
    name: 'Sunset Farm',
    platform: { kind: 'planks', top: '#d9a066', side: '#9a5f33', under: '#5c3519' },
    paint(ctx, v) {
      S.sky(ctx, v, [[0, '#3b2a6b'], [0.55, '#e86a4a'], [1, '#ffc56b']]);
      S.disc(ctx, W * 0.7, G - 170, 80, '#fff0b8', 'rgba(255, 236, 170, 0.35)');
      S.hills(ctx, v, '#7c3f5e', G - 120, 90, 3);
      S.hills(ctx, v, '#4f6b3a', G - 60, 70, 2);
      paintBarn(ctx, 140, G - 200);
      paintFence(ctx, v);
      S.floor(ctx, v, { top: '#a5673a', bottom: '#5c3519', rim: '#6e4122' });
    },
  });
})(window.AR = window.AR || {});

// ---- js/world/stages/beach.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Stage: Sunny Beach. A palm tree, a striped umbrella and the sea, with clouds
// drifting by and the water sparkling.
(function (AR) {
  'use strict';

  const { WIDTH: W, GROUND_Y: G } = AR.config;
  const S = AR.scenery;
  const SEA_TOP = G - 150;
  const CLOUDS = [[0, 90, 1], [520, 150, 0.8], [900, 70, 1.2]]; // [x, y, size]

  function paintSea(ctx, v) {
    const sea = ctx.createLinearGradient(0, SEA_TOP, 0, G);
    sea.addColorStop(0, '#2a7fc9');
    sea.addColorStop(1, '#5cc6ec');
    ctx.fillStyle = sea;
    ctx.fillRect(-v.x, SEA_TOP, v.w, G - SEA_TOP);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.fillRect(-v.x, SEA_TOP, v.w, 3); // the horizon
    S.fill(ctx, '#3f8a5a', (c) => c.ellipse(W * 0.86, SEA_TOP + 2, 120, 26, 0, Math.PI, 0)); // a far island
  }

  function paintPalm(ctx, x) {
    ctx.strokeStyle = '#8a5a32';
    ctx.lineWidth = 24;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, G);
    ctx.quadraticCurveTo(x - 10, G - 150, x + 50, G - 270);
    ctx.stroke();
    for (const [dx, dy, rot] of [[-50, 10, -0.5], [60, 15, 0.5], [-20, -20, -1.2], [35, -22, 1.1], [5, 25, 0]]) {
      S.fill(ctx, '#3e9b4a', (c) => c.ellipse(x + 50 + dx, G - 270 + dy, 70, 16, rot, 0, Math.PI * 2));
    }
    for (const dx of [-8, 10]) S.fill(ctx, '#6b4423', (c) => c.arc(x + 50 + dx, G - 258, 9, 0, Math.PI * 2));
  }

  function paintUmbrella(ctx, x) {
    ctx.strokeStyle = '#efe6d8';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(x, G); ctx.lineTo(x + 20, G - 170); ctx.stroke();
    for (let i = 0; i < 6; i++) {
      S.fill(ctx, i % 2 ? '#fff5e8' : '#ef4b4b', (c) => {
        c.moveTo(x + 20, G - 190);
        c.arc(x + 20, G - 150, 90, Math.PI + (i * Math.PI) / 6, Math.PI + ((i + 1) * Math.PI) / 6);
      });
    }
  }

  function cloud(ctx, x, y, size) {
    for (const [dx, dy, r] of [[0, 0, 26], [28, -12, 32], [60, 0, 26], [30, 8, 24]]) {
      S.fill(ctx, 'rgba(255, 255, 255, 0.85)', (c) => c.arc(x + dx * size, y + dy * size, r * size, 0, Math.PI * 2));
    }
  }

  AR.addStage({
    id: 'beach',
    name: 'Sunny Beach',
    platform: { kind: 'driftwood', top: '#e8cfa4', side: '#b08a5e', under: '#7a5a38' },
    paint(ctx, v) {
      S.sky(ctx, v, [[0, '#2f8fe0'], [0.6, '#7cc8ff'], [1, '#d8f1ff']]);
      S.disc(ctx, W * 0.62, 200, 50, '#fff6c8', 'rgba(255, 250, 210, 0.4)');
      paintSea(ctx, v);
      paintPalm(ctx, 170);
      paintUmbrella(ctx, W - 200);
      S.floor(ctx, v, { top: '#f3d796', bottom: '#d4a55e', rim: '#e3bd76', ring: 'rgba(160, 110, 50, 0.25)' });
      for (const [x, y] of [[420, G + 70], [860, G + 95], [1020, G + 40]]) {
        S.fill(ctx, '#f7c6b8', (c) => c.ellipse(x, y, 9, 6, 0, 0, Math.PI * 2)); // shells
      }
    },
    // Clouds drift by; the sea sparkles.
    ambient(ctx, t, v) {
      for (const [x, y, size] of CLOUDS) cloud(ctx, S.wrap(x + t * 0.25 * size, v, 140), y, size);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      for (let i = 0; i < 14; i++) {
        if ((t + i * 23) % 90 > 45) continue;
        const x = S.wrap(S.jitter(i, 3) * W, v);
        ctx.fillRect(x, SEA_TOP + 12 + S.jitter(i, 4) * (G - SEA_TOP - 24), 18, 2);
      }
    },
  });
})(window.AR = window.AR || {});

// ---- js/world/stages/snow.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Stage: Snowy Peak. Snow-capped mountains and pine trees, with snow falling.
(function (AR) {
  'use strict';

  const { WIDTH: W, HEIGHT: H, GROUND_Y: G } = AR.config;
  const S = AR.scenery;
  const FLAKES = 70;

  // A mountain with a snowy cap: peak at (x, top), base half-width w.
  function mountain(ctx, x, top, w, color) {
    const base = G - 40;
    S.fill(ctx, color, (c) => { c.moveTo(x - w, base); c.lineTo(x, top); c.lineTo(x + w, base); });
    const cap = (base - top) * 0.28;
    const capW = (w * cap) / (base - top);
    S.fill(ctx, '#f4f8ff', (c) => {
      c.moveTo(x - capW, top + cap);
      c.lineTo(x, top);
      c.lineTo(x + capW, top + cap);
      c.lineTo(x + capW * 0.4, top + cap * 0.8);
      c.lineTo(x, top + cap * 1.05);
      c.lineTo(x - capW * 0.5, top + cap * 0.8);
    });
  }

  function pine(ctx, x, size) {
    ctx.fillStyle = '#6b4423';
    ctx.fillRect(x - 6 * size, G - 22 * size, 12 * size, 22 * size);
    for (let i = 0; i < 3; i++) {
      const y = G - 20 * size - i * 32 * size;
      const w = (46 - i * 10) * size;
      S.fill(ctx, '#2e5a48', (c) => { c.moveTo(x - w, y); c.lineTo(x, y - 52 * size); c.lineTo(x + w, y); });
      S.fill(ctx, '#f4f8ff', (c) => { c.moveTo(x - w * 0.3, y - 36 * size); c.lineTo(x, y - 52 * size); c.lineTo(x + w * 0.3, y - 36 * size); });
    }
  }

  AR.addStage({
    id: 'snow',
    name: 'Snowy Peak',
    platform: { kind: 'ice', top: '#ffffff', side: '#a9d4ef', under: '#6f9cc4' },
    paint(ctx, v) {
      S.sky(ctx, v, [[0, '#5d7fb8'], [0.6, '#b8d3f0'], [1, '#eaf4ff']]);
      S.disc(ctx, W * 0.6, 175, 38, '#fffbea', 'rgba(255, 255, 240, 0.35)');
      for (const x of S.across(v, 520, 160)) mountain(ctx, x, G - 400, 330, '#8ea3c4');
      for (const x of S.across(v, 460, 420)) mountain(ctx, x, G - 280, 260, '#6f86ab');
      S.hills(ctx, v, '#e6eef9', G - 30, 40, 4);
      for (const [i, x] of S.across(v, 230, 60).entries()) pine(ctx, x, 0.8 + S.jitter(i, 7) * 0.6);
      S.floor(ctx, v, { top: '#f4f8ff', bottom: '#c4d3ea', rim: '#d5e2f3', ring: 'rgba(110, 140, 190, 0.3)' });
    },
    // Snow falling, swaying a little.
    ambient(ctx, t, v) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      const fall = H + v.y * 2 + 20;
      for (let i = 0; i < FLAKES; i++) {
        const speed = 0.6 + S.jitter(i, 1) * 1.2;
        const y = ((S.jitter(i, 2) * fall + t * speed) % fall) - v.y - 10;
        const x = S.wrap(S.jitter(i, 5) * v.w + Math.sin(t / 40 + i) * 18, v, 10);
        const r = 1.5 + S.jitter(i, 6) * 2.5;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
    },
  });
})(window.AR = window.AR || {});

// ---- js/world/stages/temple.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Stage: Zodiac Temple. A pagoda under the full moon and the stars, red
// lanterns glowing, and a ring of the 12 zodiac signs on the stone floor.
// The Arcade boss is always fought here.
(function (AR) {
  'use strict';

  const { WIDTH: W, GROUND_Y: G } = AR.config;
  const S = AR.scenery;
  const TAU = Math.PI * 2;
  const STARS = 90;
  const LANTERN_Y = 300; // where the lantern string hangs lowest
  const lanternY = (x) => LANTERN_Y - Math.cos((x / W) * TAU) * 30;

  function pagoda(ctx, x) {
    let y = G - 40;
    for (let tier = 0; tier < 4; tier++) {
      const w = 120 - tier * 22;
      const h = 60 - tier * 6;
      ctx.fillStyle = '#3a1a2a';
      ctx.fillRect(x - w / 2, y - h, w, h);
      ctx.fillStyle = '#f2b544';
      ctx.fillRect(x - 10, y - h + 14, 20, h - 14); // a lit window
      y -= h;
      S.fill(ctx, '#b8323a', (c) => { // a roof with upturned tips
        c.moveTo(x - w / 2 - 40, y + 6);
        c.quadraticCurveTo(x - w / 2, y + 4, x - w / 2 + 10, y - 16);
        c.lineTo(x + w / 2 - 10, y - 16);
        c.quadraticCurveTo(x + w / 2, y + 4, x + w / 2 + 40, y + 6);
      });
      y -= 16;
    }
    ctx.fillStyle = '#f2b544';
    ctx.fillRect(x - 3, y - 50, 6, 50); // the spire
    S.fill(ctx, '#f2b544', (c) => c.arc(x, y - 52, 8, 0, TAU));
  }

  function railing(ctx, v) {
    ctx.fillStyle = '#8c2a2a';
    for (const x of S.across(v, 110, 30)) ctx.fillRect(x, G - 70, 16, 70);
    ctx.fillRect(-v.x, G - 74, v.w, 10);
    ctx.fillRect(-v.x, G - 34, v.w, 8);
  }

  // The 12 signs as gold marks round the ring on the floor.
  function zodiacRing(ctx) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      S.fill(ctx, 'rgba(242, 181, 68, 0.6)', (c) => c.arc(W / 2 + Math.cos(a) * 420, G + 55 + Math.sin(a) * 38, 6, 0, TAU));
    }
  }

  AR.addStage({
    id: 'temple',
    name: 'Zodiac Temple',
    platform: { kind: 'stone', top: '#f2b544', side: '#8a6a7c', under: '#4a3a50' },
    paint(ctx, v) {
      S.sky(ctx, v, [[0, '#0b0d2e'], [0.6, '#2a1850'], [1, '#5a2a5e']]);
      ctx.fillStyle = '#fff6d8';
      for (let i = 0; i < STARS; i++) {
        const r = S.jitter(i, 9) < 0.15 ? 2.5 : 1.3;
        ctx.fillRect(-v.x + S.jitter(i, 1) * v.w, -v.y + S.jitter(i, 2) * (v.y + G - 220), r, r);
      }
      S.disc(ctx, W * 0.36, 215, 52, '#fff4d6', 'rgba(255, 240, 200, 0.18)');
      S.hills(ctx, v, '#1c1238', G - 110, 90, 3);
      pagoda(ctx, W * 0.74);
      railing(ctx, v);
      ctx.strokeStyle = '#2b0f15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let x = -v.x; x <= W + v.x; x += 20) ctx.lineTo(x, lanternY(x) - 22); // the lantern string
      ctx.stroke();
      S.floor(ctx, v, { top: '#7a6a7c', bottom: '#3b2e40', rim: '#5a4a5e', ring: 'rgba(242, 181, 68, 0.45)' });
      ctx.fillStyle = 'rgba(43, 15, 21, 0.25)';
      for (const x of S.across(v, 160, 0)) ctx.fillRect(x, G, 3, 120); // stone tiles
      zodiacRing(ctx);
    },
    // Lanterns glow and flicker; fireflies drift.
    ambient(ctx, t, v) {
      for (const x of S.across(v, 200, 100)) {
        const y = lanternY(x);
        const glow = 0.25 + 0.1 * Math.sin(t / 12 + x);
        S.fill(ctx, `rgba(255, 170, 80, ${glow})`, (c) => c.arc(x, y, 34, 0, TAU));
        S.fill(ctx, '#d8343a', (c) => c.ellipse(x, y, 16, 20, 0, 0, TAU));
        ctx.fillStyle = '#f2b544';
        ctx.fillRect(x - 10, y - 22, 20, 5);
        ctx.fillRect(x - 10, y + 17, 20, 5);
      }
      for (let i = 0; i < 16; i++) {
        const x = S.wrap(S.jitter(i, 3) * v.w + Math.sin(t / 70 + i) * 60, v, 10);
        const y = G - 60 - S.jitter(i, 4) * 220 + Math.cos(t / 50 + i * 2) * 20;
        S.fill(ctx, `rgba(255, 240, 140, ${0.4 + 0.4 * Math.sin(t / 15 + i)})`, (c) => c.arc(x, y, 3, 0, TAU));
      }
    },
  });
})(window.AR = window.AR || {});

// ---- js/world/stages/reef.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Stage: Coral Reef, under the sea. Light shining down, corals and seaweed,
// bubbles rising and little fish swimming by.
(function (AR) {
  'use strict';

  const { GROUND_Y: G } = AR.config;
  const S = AR.scenery;
  const TAU = Math.PI * 2;
  const BUBBLES = 26;
  const FISH = [[0, 250, 1.2, '#ffd23c'], [400, 340, -0.9, '#ff7aa8'], [800, 220, 0.7, '#7af0ff']]; // [x, y, speed, colour]

  function rays(ctx, v) {
    for (let i = 0; i < 6; i++) {
      const x = -v.x + (i + 0.5) * (v.w / 6);
      S.fill(ctx, 'rgba(255, 255, 255, 0.07)', (c) => {
        c.moveTo(x - 30, -v.y); c.lineTo(x + 30, -v.y); c.lineTo(x + 140, G); c.lineTo(x + 20, G);
      });
    }
  }

  function branchCoral(ctx, x, color) {
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.lineWidth = 12;
    for (const [dx, h] of [[-30, 70], [0, 110], [28, 85]]) {
      ctx.beginPath();
      ctx.moveTo(x, G);
      ctx.quadraticCurveTo(x + dx * 0.3, G - h * 0.6, x + dx, G - h);
      ctx.stroke();
    }
  }

  function seaweed(ctx, x, h) {
    ctx.strokeStyle = '#2fa36b';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, G);
    ctx.bezierCurveTo(x - 25, G - h * 0.3, x + 25, G - h * 0.6, x, G - h);
    ctx.stroke();
  }

  function fish(ctx, x, y, dir, color) {
    S.fill(ctx, color, (c) => c.ellipse(x, y, 18, 10, 0, 0, TAU));
    S.fill(ctx, color, (c) => { c.moveTo(x - dir * 14, y); c.lineTo(x - dir * 30, y - 10); c.lineTo(x - dir * 30, y + 10); });
    S.fill(ctx, '#2b0f15', (c) => c.arc(x + dir * 9, y - 2, 2.5, 0, TAU));
  }

  AR.addStage({
    id: 'reef',
    name: 'Coral Reef',
    platform: { kind: 'coral', top: '#ffb3a8', side: '#e0706a', under: '#9a3f4a' },
    paint(ctx, v) {
      S.sky(ctx, v, [[0, '#4fd0e8'], [0.5, '#1b8fbf'], [1, '#0d5a8a']]);
      rays(ctx, v);
      S.hills(ctx, v, '#0f4c73', G - 90, 80, 3);
      for (const [i, x] of S.across(v, 260, 80).entries()) {
        seaweed(ctx, x, 120 + S.jitter(i, 2) * 80);
        if (i % 2) branchCoral(ctx, x + 110, i % 4 === 1 ? '#ff7aa8' : '#c68cff');
        else S.fill(ctx, '#ff9f43', (c) => c.ellipse(x + 120, G, 46, 34, 0, Math.PI, 0)); // brain coral
      }
      S.floor(ctx, v, { top: '#e8d49a', bottom: '#b39558', rim: '#cdb77c', ring: 'rgba(90, 70, 30, 0.25)' });
    },
    // Bubbles rise; fish swim across.
    ambient(ctx, t, v) {
      const rise = G + v.y + 20;
      for (let i = 0; i < BUBBLES; i++) {
        const y = G - ((S.jitter(i, 2) * rise + t * (0.5 + S.jitter(i, 1))) % rise);
        const x = S.wrap(S.jitter(i, 5) * v.w + Math.sin(t / 30 + i) * 8, v, 10);
        ctx.strokeStyle = 'rgba(220, 250, 255, 0.6)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, 3 + S.jitter(i, 6) * 5, 0, TAU);
        ctx.stroke();
      }
      for (const [x, y, speed, color] of FISH) {
        fish(ctx, S.wrap(x + t * speed, v, 40), y + Math.sin(t / 25 + x) * 8, Math.sign(speed), color);
      }
    },
  });
})(window.AR = window.AR || {});

// ---- js/world/stages.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The stages (each in js/world/stages/) and choosing one. Stages only change
// the look: the floor and the arena's size are the same everywhere, so every
// fight plays the same on any stage.
(function (AR) {
  'use strict';

  AR.STAGE_IDS = Object.freeze(AR.STAGES.map((s) => s.id));
  AR.BOSS_STAGE = 'temple'; // the Arcade boss fight

  // The title screen's Stage setting: Random, or one stage.
  AR.STAGE_CHOICES = Object.freeze(['random', ...AR.STAGE_IDS]);

  // Unknown ids fall back to the first stage (the farm).
  AR.stageById = (id) => AR.STAGES.find((s) => s.id === id) || AR.STAGES[0];

  AR.stageChoiceName = (choice) => (choice === 'random' ? 'Random' : AR.stageById(choice).name);

  // The stage for a fight. Random uses its own dice (Math.random by default),
  // never the CPU's or an online match's, since the look doesn't need to match.
  AR.pickStage = (choice, rand = Math.random) =>
    (choice === 'random' ? AR.STAGE_IDS[Math.floor(rand() * AR.STAGE_IDS.length)] : AR.stageById(choice).id);
})(window.AR = window.AR || {});

// ---- js/world/arena.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The arena: draws the current stage (js/world/stages/). A stage is painted
// once onto a hidden canvas, then copied each frame (much faster than redrawing
// every hill and fence post 60 times a second), and painted again only when the
// stage or the view's size changes. It fills the whole view (js/core/view.js):
// on wide or tall screens the stage carries on past the 1280x720 game. A
// stage's few moving things (snow, bubbles, lanterns) are drawn on top each frame.
// The floating platforms are painted with it, in the stage's colours.
(function (AR) {
  'use strict';

  AR.createArena = function (doc = document) {
    const layer = doc.createElement('canvas');
    let stage = AR.STAGES[0];
    let painted = null; // the stage and view size the layer was painted for
    let frame = 0;      // for the moving things

    function paint(v, key) {
      layer.width = v.w;
      layer.height = v.h;
      const ctx = layer.getContext('2d');
      ctx.translate(v.x, v.y);
      stage.paint(ctx, v);
      AR.scenery.platforms(ctx, stage.platform);
      painted = key;
    }

    return {
      get stage() { return stage.id; },
      // Show this stage from now on (unknown ids show the farm).
      use(id) { stage = AR.stageById(id); },
      draw(target) {
        const v = AR.view;
        const key = `${stage.id} ${v.w}x${v.h}`;
        if (painted !== key) paint(v, key);
        target.drawImage(layer, -v.x, -v.y);
        frame++;
        stage.ambient?.(target, frame, v);
      },
    };
  };
})(window.AR = window.AR || {});

// ---- js/world/effects.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Visual effects: spark bursts and flash rings where hits land, and pop-up
// words ("GUARD BREAK!", "FIRST HIT!"). Purely for looks: nothing here
// changes the fight. While `quiet` (online, replaying frames after a late
// button arrived: js/net/rollback.js) nothing new is shown and nothing moves.
(function (AR) {
  'use strict';

  const STYLES = Object.freeze({
    hit: { color: '#fff3b0', count: 9, speed: 6, ring: 34 },
    heavy: { color: '#ffd23c', count: 14, speed: 9, ring: 50 },
    block: { color: '#7fd8ff', count: 6, speed: 4, ring: 26 },
    break: { color: '#5ad8ff', count: 22, speed: 11, ring: 80 },
    ko: { color: '#ff8a5a', count: 30, speed: 13, ring: 110 },
    finisher: { color: '#ffd23c', count: 40, speed: 15, ring: 170 }, // its colour is the finisher's own
  });
  const SPARK_LIFE = 16;
  const RING_LIFE = 12;
  const LABEL_LIFE = 50;
  const LABEL_APART = 220; // labels closer than this across may overlap (stacked instead)

  AR.EFFECT_STYLES = STYLES;

  AR.createEffects = function (rand = Math.random) {
    let sparks = [];
    let rings = [];
    let labels = [];

    let quiet = false;
    return {
      get quiet() { return quiet; },
      set quiet(on) { quiet = Boolean(on); },
      get count() { return sparks.length + rings.length + labels.length; },

      // color: instead of the style's own colour.
      burst(x, y, style = 'hit', color = null) {
        if (quiet) return;
        const s = color ? { ...STYLES[style], color } : STYLES[style];
        for (let i = 0; i < s.count; i++) {
          const angle = rand() * Math.PI * 2;
          const speed = s.speed * (0.5 + rand() * 0.7);
          sparks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: SPARK_LIFE, color: s.color });
        }
        rings.push({ x, y, size: s.ring, life: RING_LIFE, color: s.color });
      },

      // Words that pop up, float and fade (e.g. GUARD BREAK!, FIRST HIT!).
      // A new one over a label still showing there goes just above it, so two can be read.
      label(x, y, text, { color = '#5ad8ff', size = 40 } = {}) {
        if (quiet) return;
        let top = y;
        const clash = () => labels.find((l) => Math.abs(l.x - x) < LABEL_APART && Math.abs(l.y - top) < (l.size + size) / 2);
        for (let l = clash(), n = 0; l && n < labels.length; l = clash(), n++) top = l.y - (l.size + size) / 2 - 4;
        labels.push({ x, y: top, text, color, size, life: LABEL_LIFE });
      },

      update() {
        if (quiet) return;
        for (const l of labels) { l.y -= 1; l.life--; }
        labels = labels.filter((l) => l.life > 0);
        for (const p of sparks) { p.x += p.vx; p.y += p.vy; p.vx *= 0.86; p.vy *= 0.86; p.life--; }
        for (const r of rings) r.life--;
        sparks = sparks.filter((p) => p.life > 0);
        rings = rings.filter((r) => r.life > 0);
      },

      clear() { sparks = []; rings = []; labels = []; },

      // Moves every effect dx along the fight's line (walking round in 3D slides the line).
      shift(dx) { for (const e of [...sparks, ...rings, ...labels]) e.x += dx; },

      draw(ctx) { this.drawEach(ctx, (x, y, drawIt) => drawIt()); },

      // Draws every effect through around(x, y, drawIt, kind): it calls drawIt()
      // to draw the effect at its place (x, y), after moving the picture there
      // (the first-person view shrinks far-away sparks). kind: 'ring', 'spark' or 'label'.
      drawEach(ctx, around) {
        ctx.lineCap = 'round';
        for (const r of rings) {
          around(r.x, r.y, () => {
            const t = 1 - r.life / RING_LIFE; // 0 -> 1 as it grows and fades
            ctx.globalAlpha = 1 - t;
            ctx.strokeStyle = r.color;
            ctx.lineWidth = 6 * (1 - t) + 1;
            ctx.beginPath();
            ctx.arc(r.x, r.y, r.size * (0.3 + t), 0, Math.PI * 2);
            ctx.stroke();
          }, 'ring');
        }
        for (const p of sparks) {
          around(p.x, p.y, () => {
            ctx.globalAlpha = p.life / SPARK_LIFE;
            ctx.strokeStyle = p.color;
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x - p.vx * 2, p.y - p.vy * 2); // streak along its path
            ctx.stroke();
          }, 'spark');
        }
        for (const l of labels) {
          around(l.x, l.y, () => {
            ctx.globalAlpha = Math.min(1, l.life / 15);
            AR.draw.text(ctx, l.text, l.x, l.y, { size: l.size, fill: l.color });
          }, 'label');
        }
        ctx.globalAlpha = 1;
      },
    };
  };
})(window.AR = window.AR || {});

// ---- js/core/battle.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// A battle moves two fighters and their projectiles one frame at a time and
// settles hits. It doesn't read input: the match decides what each fighter gets.
// It reports what happens through `events` (for sound) and shows hit sparks,
// combos (js/combat/combo.js), the round's first hit and a flash on a knockout.
(function (AR) {
  'use strict';

  const { overlaps } = AR.math;
  const KO_SLOWMO = 50; // frames of half-speed after a knockout
  const KO_SHAKE = 14;
  const BREAK_FREEZE = 12; // a longer freeze when a block is broken
  const BREAK_SHAKE = 8;
  const HEAVY_SHAKE = 4;   // a little shake for hits of 10+ damage
  const KO_FLASH = 10;     // frames of white flash on a knockout
  AR.KO_FLASH = KO_FLASH;
  const COMBO_SOUND_FROM = 3; // combos this long make a rising sound
  const FIRST_HIT_COLOR = '#ffd23c';
  const INJURY_COLOR = '#ff6b6b'; // HURT LEG!, CRACKED RIBS!, DAZED!
  const COUNTER_COLOR = '#ff9a3c';
  const FINISH_LABEL = '#ffe36b';
  const COUNTER_FREEZE = 4; // a counter hit freezes a little longer
  const FINISH_SHAKE = 20;

  // Centre of where two boxes overlap: where the hit visibly lands.
  function contact(a, b) {
    const x1 = Math.max(a.x, b.x);
    const x2 = Math.min(a.x + a.w, b.x + b.w);
    const y1 = Math.max(a.y, b.y);
    const y2 = Math.min(a.y + a.h, b.y + b.h);
    return { x: (x1 + x2) / 2, y: (y1 + y2) / 2 };
  }

  // platforms: the floating platforms (a match uses AR.config.PLATFORMS; none by default).
  AR.createBattle = function ({ fighters, events = AR.createEvents(), effects = AR.createEffects(), platforms = [] }) {
    const [a, b] = fighters;
    const tags = AR.config.PLAYER_COLORS.map((color, i) => ({ text: `P${i + 1}`, color }));
    const battle = { fighters, tags, events, effects, hitstop: 0, slowmo: 0, projectiles: [], banner: null, shake: 0,
      combos: AR.createComboTracker(), flash: 0, firstHit: false, platforms };

    // What a fighter's skills are allowed to do to the world.
    const worldFor = (self, opponent) => Object.freeze({
      opponent,
      platforms,
      spawn: (p) => {
        battle.projectiles.push(AR.createProjectile(p));
        events.emit('throw', { kind: p.kind });
      },
      shake: (amount) => { battle.shake = Math.max(battle.shake, amount); },
      announce: (text) => {
        battle.banner = { text, owner: self, frames: 90 };
        battle.hitstop = AR.config.ULT_FREEZE; // dramatic pause
        events.emit('ultimate', { name: text });
      },
    });
    const worlds = [worldFor(a, b), worldFor(b, a)];

    const freeze = (frames) => { battle.hitstop = Math.max(battle.hitstop, frames); };

    // Above the player tags, kept clear of the screen edges.
    const labelAt = (f, text, opts) => effects.label(AR.math.clamp(f.x, 200, AR.config.WIDTH - 200), f.y - f.h - 100, text, opts);

    // A landed hit (not a block): count the combo and the round's first hit.
    // before: the defender as it was just before the hit ({ stunned, hp }).
    function scored(def, before) {
      const i = def === b ? 0 : 1;
      const hits = battle.combos.hit(i, before.stunned, before.hp - def.hp);
      if (hits >= COMBO_SOUND_FROM) events.emit('combo', { hits });
      if (!battle.firstHit) {
        battle.firstHit = true;
        if (def.state !== 'ko') labelAt(def, 'FIRST HIT!', { color: FIRST_HIT_COLOR, size: 34 });
      }
    }

    // Sparks and a sound for every hit or block; a knockout or a broken block
    // gets the big version.
    function landed(result, hit, def, at, before) {
      if (!result) return;
      const heavy = hit.damage >= 10;
      if (result === 'counter') { // caught by a counter move (the Crab's pincers)
        effects.burst(at.x, at.y, 'block');
        labelAt(def, 'COUNTER!', { color: FIRST_HIT_COLOR, size: 34 });
        events.emit('hit', { result, heavy: false, ko: false });
        return;
      }
      if (result !== 'block') {
        scored(def, before);
        // The hit hurts the part it landed on, and may injure it (js/combat/injuries.js).
        const injured = AR.injuries.hurt(def, hit, before.hp - def.hp, at.y);
        if (injured) {
          labelAt(def, `${AR.INJURIES[injured].name}!`, { color: INJURY_COLOR, size: 30 });
          events.emit('injury', { injury: injured });
        }
      }
      if (def.state === 'ko') {
        effects.burst(at.x, at.y, 'ko');
        battle.shake = Math.max(battle.shake, KO_SHAKE);
        battle.slowmo = KO_SLOWMO;
        battle.flash = KO_FLASH;
      } else if (result === 'break') {
        effects.burst(at.x, at.y, 'break');
        labelAt(def, 'GUARD BREAK!');
        battle.shake = Math.max(battle.shake, BREAK_SHAKE);
      } else {
        effects.burst(at.x, at.y, result === 'block' ? 'block' : heavy ? 'heavy' : 'hit');
        if (heavy && result === 'hit') battle.shake = Math.max(battle.shake, HEAVY_SHAKE);
      }
      events.emit('hit', { result, heavy, ko: def.state === 'ko', counterHit: Boolean(hit.counterHit) });
    }

    // The match's finisher (js/combat/finishers.js): the winner (0 or 1) begins it.
    battle.finishOff = function (w) {
      AR.finishers.start(fighters[w], fighters[1 - w]);
      events.emit('finisher', { name: fighters[w].finish.move.name });
    };

    // Its moment: a burst in the winner's colour, and the loser sent flying.
    function finisherLands(winner, loser) {
      if (!AR.finishers.strike(winner)) return;
      const { move } = winner.finish;
      AR.finishers.fling(winner, loser);
      for (const dy of [0, -60, 60]) effects.burst(loser.x, loser.y - loser.h / 2 + dy, 'finisher', move.color);
      battle.shake = Math.max(battle.shake, FINISH_SHAKE);
      battle.flash = KO_FLASH;
      labelAt(winner, `${move.name.toUpperCase()}!`, { color: FINISH_LABEL, size: 40 }); // (bright on any sky: some finishers' colours are dark)
      events.emit('finisherHit');
    }

    function checkHit(att, def) {
      const hb = AR.combat.currentHitbox(att);
      if (!hb || hb.connected || def.state === 'down' || def.state === 'held') return; // knocked down or held: out of reach
      if (AR.combat.juggledOut(def)) return; // juggled enough: falls out of reach
      if (hb.hit.grab && !AR.combat.grabbable(def)) return; // a throw only catches a fighter on its feet
      const box = AR.combat.worldBox(att, hb.box);
      const hurt = AR.combat.hurtbox(def);
      if (!overlaps(box, hurt)) return;
      hb.connected = true; // one hitbox can only connect once
      // A throw's grab catches the foe (unless a counter move takes it): held up, thrown in a moment.
      if (hb.hit.grab && !(def.state === 'special' && def.action?.guarding)) {
        AR.throws.grab(att, def);
        events.emit('grab');
        effects.burst(def.x, def.y - def.h / 2, 'block');
        return;
      }
      const before = { stunned: def.state === 'hitstun', hp: def.hp };
      const counterHit = AR.combat.counterable(def); // caught mid-swing
      const hit = counterHit ? AR.combat.asCounter(hb.hit) : hb.hit;
      const result = AR.resolveHit(att, def, hit);
      if (result) freeze({ hit: (hit.hitstop || 6) + (counterHit ? COUNTER_FREEZE : 0), block: 4, break: BREAK_FREEZE, counter: 8 }[result]);
      landed(result, hit, def, contact(box, hurt), before);
      if (counterHit && result === 'hit' && def.state !== 'ko') labelAt(def, 'COUNTER HIT!', { color: COUNTER_COLOR, size: 30 });
    }

    // A hold that is over: the thrower hurls its foe.
    function throwNow(att) {
      if (!AR.throws.ready(att)) return;
      const { def, hit } = AR.throws.release(att);
      const before = { stunned: false, hp: def.hp };
      const result = AR.resolveHit(att, def, hit);
      if (result) freeze(hit.hitstop);
      landed(result, hit, def, { x: def.x, y: def.y - def.h / 2 }, before);
      if (result && def.state !== 'ko') labelAt(def, 'THROWN!', { color: FIRST_HIT_COLOR, size: 30 });
    }

    function updateProjectiles() {
      for (const p of battle.projectiles) {
        AR.updateProjectile(p);
        const target = p.owner === a ? b : a;
        if (p.dead || ['ko', 'down', 'held'].includes(target.state) || AR.combat.juggledOut(target) || !overlaps(AR.projectileBox(p), AR.combat.hurtbox(target))) continue;
        if (p.groundOnly && !target.grounded) continue; // runs underneath anyone in the air
        p.dead = true;
        const before = { stunned: target.state === 'hitstun', hp: target.hp };
        const result = AR.resolveHit(p.owner, target, p.hit);
        if (result) freeze(result === 'break' ? BREAK_FREEZE : 3);
        landed(result, p.hit, target, p, before);
      }
      battle.projectiles = battle.projectiles.filter((p) => !p.dead);
    }

    // Report state changes that make a sound: jumping, swinging, specials.
    function reportChanges(f, before) {
      if (f.state === before) return;
      if (f.state === 'air' && f.vy < 0) events.emit('jump');
      else if (f.state === 'dash') events.emit('dash');
      else if (f.state === 'attack') events.emit('swing', { heavy: f.attack.move.kind === 'kick' });
      else if (f.state === 'special' && !f.action.armor) events.emit('special', { skill: f.action.skill.name });
    }

    battle.reset = function () {
      Object.assign(battle, { hitstop: 0, slowmo: 0, projectiles: [], banner: null, shake: 0, flash: 0, firstHit: false });
      battle.combos.reset();
      effects.clear();
    };

    battle.update = function (inputs) {
      // Presses are remembered even through hit freezes, to come out when the fighter can act.
      fighters.forEach((f, i) => AR.inputBuffer.note(f, inputs[i]));
      effects.update(); // sparks keep moving during hit freezes
      battle.combos.update(fighters);
      if (battle.flash > 0) battle.flash--;
      if (battle.banner && --battle.banner.frames <= 0) battle.banner = null;
      battle.shake = battle.shake > 0.5 ? battle.shake * 0.88 : 0;
      // Hitstop: freeze for a few frames on impact so hits feel heavy.
      if (battle.hitstop > 0) { battle.hitstop--; return; }
      // After a knockout, play out in slow motion (every other frame).
      if (battle.slowmo > 0 && battle.slowmo-- % 2) return;
      const before = fighters.map((f) => f.state);
      AR.updateFighter(a, inputs[0], worlds[0]);
      AR.updateFighter(b, inputs[1], worlds[1]);
      fighters.forEach((f, i) => reportChanges(f, before[i]));
      if (a.state !== 'held' && b.state !== 'held') AR.physics.separate(a, b); // held up, it is in the thrower's arms
      throwNow(a);
      throwNow(b);
      finisherLands(a, b);
      finisherLands(b, a);
      checkHit(a, b);
      checkHit(b, a); // both checked, so two attacks can trade
      updateProjectiles();
    };

    battle.draw = function (ctx, showBoxes) {
      fighters.forEach((f, i) => AR.drawFighter(ctx, f, showBoxes, battle.tags[i], platforms));
      for (const p of battle.projectiles) AR.drawProjectile(ctx, p);
      effects.draw(ctx);
      if (battle.flash > 0) AR.draw.cover(ctx, `rgba(255, 255, 255, ${AR.comfort.flash((0.5 * battle.flash) / KO_FLASH)})`);
    };

    return battle;
  };
})(window.AR = window.AR || {});

// ---- js/core/match.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Rounds, timer and winner. Phases:
//   intro    - "ROUND 1... FIGHT!" (fighters frozen)
//   fight    - players in control, clock running
//   roundEnd - "KO!" or "TIME!" pause ("PERFECT!" too if the winner wasn't touched)
//   finish   - the match was won by a knockout: "FINISH IT!", the winner may
//              press Ultimate for its finisher (js/combat/finishers.js)
//   over     - someone won the match; punch to play again
(function (AR) {
  'use strict';

  const INTRO_FRAMES = 100;
  const ROUND_END_FRAMES = 150;
  const REMATCH_DELAY = 60;
  const STARTS = [[0.3, 1], [0.7, -1]]; // [x as share of width, facing] per player

  // events (optional): where to report 'round', 'fight', 'roundEnd' and 'matchOver' for sound.
  // platforms: the floating platforms (every real fight has them; [] for a flat floor).
  AR.createMatch = function ({ fighters, roundsToWin = 2, roundSeconds = 99, events = AR.createEvents(),
    platforms = AR.config.PLATFORMS }) {
    const battle = AR.createBattle({ fighters, events, platforms });
    const NO_INPUT = [AR.NO_INPUT, AR.NO_INPUT];
    const m = { battle, fighters, roundsToWin, wins: [0, 0], round: 0, timer: 0,
      phase: 'intro', phaseFrames: 0, endReason: null, roundWinner: null, perfect: false, winner: null, finisher: false };

    const setPhase = (p) => { m.phase = p; m.phaseFrames = 0; };

    function startRound() {
      m.round++;
      m.finisher = false;
      fighters.forEach((f, i) => AR.resetFighter(f, STARTS[i][0] * AR.config.WIDTH, STARTS[i][1]));
      m.timer = roundSeconds * 60;
      battle.reset();
      setPhase('intro');
      events.emit('round', { round: m.round, final: m.wins.every((w) => w === roundsToWin - 1) });
    }

    // Higher share of health left wins the round; equal is a draw (-1).
    function endRound(reason) {
      const [ra, rb] = fighters.map((f) => f.hp / f.maxHp);
      m.endReason = reason;
      m.roundWinner = ra === rb ? -1 : ra > rb ? 0 : 1;
      if (m.roundWinner === -1) m.wins = m.wins.map((w) => w + 1);
      else m.wins[m.roundWinner]++;
      // A perfect round: won without losing any health at all.
      m.perfect = m.roundWinner !== -1 && fighters[m.roundWinner].hp >= fighters[m.roundWinner].maxHp;
      if (m.roundWinner !== -1) fighters[m.roundWinner].cheer = 0; // the winner celebrates (js/animals/victory.js)
      setPhase('roundEnd');
      events.emit('roundEnd', { reason, perfect: m.perfect });
    }

    function finishRoundEnd() {
      const [doneA, doneB] = m.wins.map((w) => w >= roundsToWin);
      if (!doneA && !doneB) return startRound();
      m.winner = doneA && doneB ? -1 : doneA ? 0 : 1;
      setPhase('over');
      events.emit('matchOver', { winner: m.winner, name: m.winner >= 0 ? fighters[m.winner].name : null });
    }

    // This knockout won the match: time for "FINISH IT!".
    const wonByKo = () => m.endReason === 'KO' && m.roundWinner >= 0 && m.wins[m.roundWinner] >= roundsToWin;

    // "FINISH IT!": the winner's Ultimate starts its finisher; the match ends
    // once it has played (or when the chance is gone).
    function finishing(inputs) {
      if (!m.finisher && inputs[m.roundWinner]?.pressed.ultimate) {
        m.finisher = true;
        battle.finishOff(m.roundWinner);
      }
      if (m.finisher ? AR.finishers.done(fighters[m.roundWinner]) : m.phaseFrames >= AR.FINISH.window) finishRoundEnd();
    }

    m.restart = function () {
      m.wins = [0, 0];
      m.round = 0;
      m.winner = null;
      for (const f of fighters) f.meter = 0; // meter carries between rounds, not matches
      startRound();
    };

    // After a match: waiting for punch (rematch) or another choice.
    m.awaitingChoice = () => m.phase === 'over' && m.phaseFrames >= REMATCH_DELAY;

    m.update = function (inputs) {
      m.phaseFrames++;
      const live = m.phase === 'fight';
      battle.update(live ? inputs : NO_INPUT);
      for (const f of fighters) if (f.cheer != null) f.cheer++;

      if (m.phase === 'intro' && m.phaseFrames >= INTRO_FRAMES) { setPhase('fight'); events.emit('fight'); }
      else if (live && fighters.some((f) => f.state === 'ko')) endRound('KO');
      else if (live && --m.timer <= 0) endRound('TIME');
      else if (m.phase === 'roundEnd' && wonByKo() && m.phaseFrames >= AR.FINISH.after) { setPhase('finish'); events.emit('finishIt'); }
      else if (m.phase === 'roundEnd' && m.phaseFrames >= ROUND_END_FRAMES) finishRoundEnd();
      else if (m.phase === 'finish') finishing(inputs);
      else if (m.awaitingChoice() && inputs.some((i) => i.pressed.light)) m.restart();
    };

    m.restart();
    return m;
  };
})(window.AR = window.AR || {});

// ---- js/ui/hud.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Heads-up display: health and ultimate meters, skills with cooldowns, timer,
// round markers, announcer, ultimate banner, combo counters and help line.
(function (AR) {
  'use strict';

  const { WIDTH: W, HEIGHT: H, METER_MAX } = AR.config;
  const BAR_W = 500;
  const METER_W = 300;
  const HEALTH_COLOR = '#ffd23c';
  const METER_COLOR = '#5ad8ff';
  const READY = '#ffe9a8';
  const COOLING = '#9c8a80';
  // The help line along the bottom, for each control scheme (js/input/bindings.js).
  const HELP = Object.freeze({
    sideOn: 'A/D move (twice: dash)  W/Space jump  S/V block  W/S + hit: high/low  F punch  G kick  F+G throw  R/T specials  H ult',
    roam: 'W/S forward/back  A/D step round  Space jump  V block  W/S + hit: high/low  F punch  G kick  F+G throw  R/T specials  H ult',
  });
  const COMBO_Y = 250;
  const INJURY_COLOR = '#ff7a6b';
  const COMBO_COLOR = '#ffd23c';

  AR.OVER_HINT = 'Punch: play again     Kick: change animals'; // after the match, unless the mode has its own
  // overHint: what to press after the match (Arcade has its own), or null.
  function announcement(m, overHint) {
    const name = (i) => m.fighters[i].name;
    if (m.phase === 'intro') return m.phaseFrames < 55 ? [`ROUND ${m.round}`] : ['FIGHT!'];
    if (m.phase === 'roundEnd') return [m.endReason === 'KO' ? 'K.O.!' : 'TIME!', m.perfect ? 'PERFECT!' : null];
    if (m.phase === 'finish') return m.finisher ? [] : ['FINISH IT!', `${name(m.roundWinner)}: press Ultimate`];
    if (m.phase === 'over') {
      return [m.winner === -1 ? 'DRAW!' : `${name(m.winner)} WINS!`, overHint || AR.OVER_HINT];
    }
    return [];
  }

  // Lines listing a fighter's specials and ultimate, dimmed while unavailable.
  // keys: show this device's keys (false for the CPU, or the friend online).
  function skillLines(f, keys, touch) {
    const keyed = (slot, text) => (keys ? `${AR.controlLabel(slot, touch)}  ${text}` : text);
    const lines = ['special1', 'special2'].filter((s) => f.skills[s]).map((slot) => {
      const cd = f.cooldowns[slot];
      const name = AR.SPECIALS[f.skills[slot]].name;
      return { text: keyed(slot, `${name}${cd > 0 ? `  ${Math.ceil(cd / 60)}s` : ''}`), ready: cd <= 0 };
    });
    if (f.ultimate) {
      const ready = f.meter >= METER_MAX;
      lines.push({ text: keyed('ultimate', `${f.ultimate.name}${ready ? '  READY!' : ''}`), ready });
    }
    return lines;
  }

  // "5 HITS" and the damage under fighter i's skills while their combo runs,
  // fading once it ends. Grows a little with every hit.
  function drawCombo(ctx, m, i) {
    const c = m.battle.combos?.shown(i);
    if (!c) return;
    const right = i === 1;
    const edge = right ? W - 40 : 40;
    const align = right ? 'right' : 'left';
    ctx.globalAlpha = c.fade;
    AR.draw.text(ctx, `${c.hits} HITS`, edge, COMBO_Y, { size: Math.min(56, 34 + c.hits * 3), align, fill: COMBO_COLOR });
    AR.draw.text(ctx, `${Math.round(c.damage)} damage`, edge, COMBO_Y + 30, { size: 20, align });
    ctx.globalAlpha = 1;
  }

  AR.createHud = function () {
    const trail = [1, 1]; // lagging health shown in red behind the real health

    function drawSide(ctx, m, i, { keys, touch }) {
      const f = m.fighters[i];
      const ratio = f.hp / f.maxHp;
      trail[i] = ratio > trail[i] ? ratio : Math.max(ratio, trail[i] - 0.006);
      const right = i === 1;
      const edge = right ? W - 40 : 40;
      const align = right ? 'right' : 'left';

      AR.draw.bar(ctx, right ? edge - BAR_W : edge, 32, BAR_W, 30, ratio, { fill: HEALTH_COLOR, trail: trail[i], fromRight: right });
      AR.draw.bar(ctx, right ? edge - METER_W : edge, 74, METER_W, 10, f.meter / METER_MAX, { fill: METER_COLOR, fromRight: right });
      AR.draw.text(ctx, f.name, edge, 118, { size: 24, align });
      const lines = skillLines(f, keys[i], touch);
      const step = touch ? 26 : 22;
      lines.forEach((line, n) => {
        AR.draw.text(ctx, line.text, edge, 142 + n * step, { size: touch ? 20 : 15, align, fill: line.ready ? READY : COOLING });
      });
      // This round's injuries (js/combat/injuries.js), under the skills.
      const hurt = f.injury?.has.map((id) => AR.INJURIES[id].name).join('  ');
      if (hurt) AR.draw.text(ctx, hurt, edge, 142 + lines.length * step + 2, { size: touch ? 18 : 15, align, fill: INJURY_COLOR });

      for (let r = 0; r < m.roundsToWin; r++) {
        const px = right ? W / 2 + 90 + r * 30 : W / 2 - 90 - r * 30;
        AR.draw.circle(ctx, px, 92, 11, AR.draw.OUTLINE);
        AR.draw.circle(ctx, px, 92, 7, r < m.wins[i] ? HEALTH_COLOR : '#4a2a35');
      }
    }

    return {
      // keys: per side, whether to show this device's keys beside the skills.
      // note: a line under the help ("vs CPU (Hard)"), or null.
      // touch: touch controls are showing (keyboard help is hidden).
      // overHint: replaces "Punch: play again..." after the match, or null.
      // help: false hides the keys along the bottom (a replay has its own).
      draw(ctx, m, { keys = [true, false], note = null, touch = false, overHint = null, scheme = null, help: showHelp = true } = {}) {
        drawSide(ctx, m, 0, { keys, touch });
        drawSide(ctx, m, 1, { keys, touch });
        drawCombo(ctx, m, 0);
        drawCombo(ctx, m, 1);

        AR.draw.circle(ctx, W / 2, 50, 44, AR.draw.OUTLINE);
        AR.draw.text(ctx, String(Math.ceil(m.timer / 60)), W / 2, 66, { size: 44 });

        const banner = m.battle.banner;
        if (banner) {
          AR.draw.text(ctx, banner.owner.name, W / 2, H / 2 - 110, { size: 32 });
          AR.draw.text(ctx, `${banner.text}!`, W / 2, H / 2 - 40, { size: 84, fill: METER_COLOR });
        }

        const [big, small] = announcement(m, overHint);
        if (big) AR.draw.text(ctx, big, W / 2, H / 2 - 50, { size: 110 });
        if (small === 'PERFECT!') AR.draw.text(ctx, small, W / 2, H / 2 + 30, { size: 64, fill: COMBO_COLOR });
        else if (small) AR.draw.text(ctx, small, W / 2, H / 2 + 5, { size: 30 });

        const help = touch || !showHelp ? [] : [HELP[scheme === 'roam' ? 'roam' : 'sideOn'], note].filter(Boolean);
        help.forEach((line, i) => AR.draw.text(ctx, line, W / 2, H - 46 + i * 28, { size: 18 }));
      },
    };
  };
})(window.AR = window.AR || {});

// ---- js/ai/levels.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// CPU difficulty levels: pure data, tuned by playtesting.
//   reaction - frames before the CPU "sees" what you do (lower = sharper)
//   think    - frames between decisions (lower = busier)
//   block    - chance to block an attack it sees coming
//   attack   - chance to swing when you are in reach
//   special  - chance to use a ready special or ultimate when it would hit
//   jump     - chance to jump in while approaching
//   retreat  - chance to back off instead of pressing forward
//   dash     - chance to dash in (tap twice) when far away
//   highGround - chance (per match) that it likes standing up on platforms
//   sidestep - walking round in 3D: chance to step aside from a shot coming at it
//   circle   - walking round in 3D: chance each frame to start circling round the foe
//   combo    - chance to chain a kick after its punch lands, or a special after a kick
//   wake     - knocked down: chance to get up quickly or roll away
//   finish   - having won the match by a knockout: chance to do its finisher
(function (AR) {
  'use strict';

  AR.CPU_LEVELS = Object.freeze({
    easy: Object.freeze({ name: 'Easy', reaction: 26, think: 18, block: 0.15, attack: 0.45, special: 0.15, jump: 0.04, retreat: 0.25, dash: 0.03, highGround: 0, sidestep: 0.1, circle: 0, combo: 0.15, wake: 0.1, finish: 0.5 }),
    normal: Object.freeze({ name: 'Normal', reaction: 14, think: 10, block: 0.45, attack: 0.7, special: 0.35, jump: 0.06, retreat: 0.1, dash: 0.1, highGround: 0.35, sidestep: 0.35, circle: 0.004, combo: 0.5, wake: 0.4, finish: 0.85 }),
    hard: Object.freeze({ name: 'Hard', reaction: 6, think: 5, block: 0.8, attack: 0.9, special: 0.6, jump: 0.08, retreat: 0.05, dash: 0.2, highGround: 0.6, sidestep: 0.65, circle: 0.008, combo: 0.8, wake: 0.7, finish: 1 }),
  });

  AR.CPU_LEVEL_IDS = Object.freeze(Object.keys(AR.CPU_LEVELS));
})(window.AR = window.AR || {});

// ---- js/ai/cpu.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The CPU opponent. It plays through the same controller as a person:
// AR.createController(AR.createCpu({...})) gives it held/pressed buttons, so it
// follows exactly the same rules (cooldowns, meter, blocking) as a human.
// It reacts to what it saw `reaction` frames ago, like a person's reflexes,
// and makes a new decision every `think` frames. It stops blocking before its
// guard breaks, and throws (or grabs) a foe who hides behind their block. When
// its punch lands it may chain a kick after it, and a special after a kick
// (more often the harder it is: its level's `combo`). Some CPUs like
// the high ground (more often the harder they are): they climb a nearby
// platform when the foe is far off and shuffle along the top, and come down
// when hurt or after a while up there.
(function (AR) {
  'use strict';

  const { METER_MAX, GRAVITY } = AR.config;
  const CLOSE = 115;        // punching distance
  const THREAT_RANGE = 240; // block attacks started closer than this
  // Up close the CPU mixes its attacks: some low (ducking punches), some high,
  // and an uppercut or high kick for a foe jumping in.
  const AIM = Object.freeze({ low: 0.3, up: 0.1, antiAirRange: 130, antiAirAbove: 40, antiAir: 0.3 });
  const SHOT_RANGE = 260;   // block projectiles closer than this
  const WARY_FRAMES = 40;   // after seeing an attack, expect another for this long
  const GUARD_LIMIT = 0.6;  // stop blocking once the guard is this worn (it would break)
  const DASH_RANGE = 380;   // farther than this, it may dash in
  const THROW_RANGE = 105;  // throws a blocking foe this close (centre to centre)
  const THROW = 0.6;        // how often, as a share of its level's `attack`
  const HIGHER = 40;        // a foe standing this much higher is up on a platform
  const CHASE_UP = 220;     // jump up after a foe on a platform this close
  const CHASE_DOWN = 360;   // drop off a platform after a foe below this close
  const CHASE = 0.15;       // how often it follows a foe up or down (plus twice the level's jumpiness)
  const HIGH = Object.freeze({
    near: 260,  // climbs a platform at most this far away
    far: 230,   // only while the foe is at least this far off
    edge: 40,   // on top, steps back from an edge this close
    hold: 300,  // frames it stays up before coming down
    rest: 360,  // then frames before it climbs again
    hurt: 0.4,  // comes down below this much health
  });

  // Where a special works best against this foe (Mimic depends on what it copies).
  const reachOf = (skillId, foe) => AR.SPECIALS[skillId].reachAgainst?.(foe) ?? AR.SPECIALS[skillId].reach;
  const inReach = (skillId, dist, foe) => {
    const [min, max] = reachOf(skillId, foe);
    return dist >= min && dist <= max;
  };

  AR.createCpu = function ({ self, foe, battle, level = 'normal', rand = Math.random, likesHigh: forced }) {
    const L = AR.CPU_LEVELS[level];
    if (!L) throw new Error(`Unknown CPU level: ${level}`);
    const memory = []; // what the CPU has seen of its foe, oldest first
    let plan = { move: 0 };
    let tap = null;
    let script = []; // moves for the next few frames: a dash is let go, tap, let go, tap
    let frame = 0;
    let sinceAttack = Infinity; // frames since the CPU last saw its foe attack
    const chance = rand();
    const likesHigh = forced ?? chance < L.highGround; // decided once per match (or set, for tests)
    let upFor = 0;     // frames spent up on a platform
    let restFor = 0;   // frames before it may climb again
    let target = null; // the platform it is jumping up onto
    let judged = null; // its last attack that connected, once it has decided whether to chain
    let wake = undefined; // knocked down: how it gets up ('quick', 'roll' or null), once decided
    let finishing; // the foe knocked out: whether it does its finisher (once decided)
    const reach = (self.stats.jump ** 2) / (2 * GRAVITY) - self.stats.jump; // how high its jump rises (a little under)

    // The high ground, for a CPU that likes it: a plan, or null to fight as usual.
    function highGround(seen, dist, toward) {
      if (!likesHigh) return null;
      const hurt = self.hp < self.maxHp * HIGH.hurt;
      if (self.platform != null) {
        if (hurt || upFor > HIGH.hold) {
          restFor = HIGH.rest;
          return seen.y > self.y + HIGHER ? { move: 0, drop: true } : null;
        }
        if (dist < CLOSE * 1.5) return null; // the foe came to it: fight
        const p = battle.platforms[self.platform];
        const room = toward > 0 ? p.x2 - self.x : self.x - p.x1;
        if (room < HIGH.edge) return { move: rand() < 0.5 ? -toward : 0 }; // wait near the edge
        return { move: rand() < 0.6 ? toward : -toward }; // shuffle along the top
      }
      const centreOf = (p) => (p.x1 + p.x2) / 2;
      if (!self.grounded) return target ? { move: Math.sign(centreOf(target) - self.x) } : null; // steer onto it
      target = null;
      if (hurt || restFor > 0 || dist < HIGH.far) return null;
      const gap = (p) => Math.max(p.x1 - self.x, self.x - p.x2, 0);
      const above = battle.platforms.filter((p) => p.y < self.y - HIGHER && self.y - p.y < reach && gap(p) <= HIGH.near)
        .sort((a, b) => gap(a) - gap(b))[0];
      if (!above) return null;
      const centre = centreOf(above);
      if (gap(above) === 0 && Math.abs(self.x - centre) < (above.x2 - above.x1) / 2 - 20) {
        target = above;
        return { move: 0, tap: 'jump' };
      }
      return { move: Math.sign(centre - self.x) };
    }

    function see() {
      memory.push({ x: foe.x, y: foe.y, grounded: foe.grounded, attacking: foe.state === 'attack' || foe.state === 'special',
        blocking: foe.state === 'block' || foe.state === 'blockstun' });
      if (memory.length > L.reaction) memory.shift();
      sinceAttack = memory[0].attacking ? 0 : sinceAttack + 1;
      return memory[0];
    }

    // A punch or kick, aimed: held up or down with the button (js/combat/moves.js).
    function strike(seen) {
      const tap = rand() < 0.6 ? 'light' : 'heavy';
      if (!seen.grounded && seen.y < self.y - AIM.antiAirAbove) return { move: 0, tap, aim: 'up' };
      const r = rand();
      return { move: 0, tap, aim: r < AIM.low ? 'low' : r < AIM.low + AIM.up ? 'up' : null };
    }

    const shotIncoming = () => battle.projectiles.some((p) => p.owner === foe
      && Math.sign(self.x - p.x) === Math.sign(p.vx) && Math.abs(self.x - p.x) < SHOT_RANGE);

    function choose(seen) {
      const dist = Math.abs(seen.x - self.x);
      const toward = Math.sign(seen.x - self.x) || 1;
      // Blocks what it sees coming, and keeps its guard up against a foe who
      // has just been attacking (a fast punch is quicker than any reaction).
      const danger = (sinceAttack < WARY_FRAMES && dist < THREAT_RANGE) || shotIncoming();
      if (danger && rand() < L.block) {
        // A worn guard is about to break: back off instead of blocking.
        if (self.guard >= AR.GUARD.MAX * GUARD_LIMIT) return { move: -toward };
        return { move: 0, block: true };
      }

      const ult = self.ultimate;
      if (ult && self.meter >= METER_MAX && inReach(ult.steps[0].skill, dist, foe) && rand() < L.special) {
        return { move: 0, tap: 'ultimate' };
      }
      const ready = ['special1', 'special2']
        .filter((s) => self.skills[s] && self.cooldowns[s] <= 0 && inReach(self.skills[s], dist, foe));
      // A blocking foe gets grabbed if the CPU has a block-breaking special.
      const grabs = ready.filter((s) => AR.SPECIALS[self.skills[s]].breaksBlock);
      if (seen.blocking && grabs.length && rand() < L.special) return { move: 0, tap: grabs[0] };
      // Or throws them, up close (punch and kick together).
      if (seen.blocking && seen.grounded && self.grounded && dist < THROW_RANGE && rand() < L.attack * THROW) return { move: 0, tap: 'throw' };
      if (ready.length && rand() < L.special) return { move: 0, tap: ready[Math.floor(rand() * ready.length)] };
      // A ready ranged special (egg, venom...) but the foe is too close for it: step back into range.
      const backOff = ['special1', 'special2'].some((s) => self.skills[s] && self.cooldowns[s] <= 0
        && dist >= CLOSE && dist < reachOf(self.skills[s], foe)[0]);
      if (backOff && rand() < L.special) return { move: -toward };

      // A foe jumping in close gets an uppercut or high kick.
      if (self.grounded && !seen.grounded && seen.y < self.y - AIM.antiAirAbove && dist < AIM.antiAirRange
        && rand() < L.attack * AIM.antiAir) return strike(seen);

      const high = highGround(seen, dist, toward);
      if (high) return high;
      // Platforms: follow a foe up onto one, or drop down after a foe below.
      const chase = CHASE + L.jump * 2;
      if (self.grounded && seen.grounded && seen.y < self.y - HIGHER && dist < CHASE_UP && rand() < chase) {
        return { move: toward, tap: 'jump' };
      }
      if (self.platform != null && seen.y > self.y + HIGHER && dist < CHASE_DOWN && rand() < chase) {
        return { move: 0, drop: true };
      }

      if (dist < CLOSE) {
        if (rand() < L.attack) return strike(seen);
        return { move: rand() < L.retreat ? -toward : 0 };
      }
      if (dist > DASH_RANGE && rand() < L.dash) return { move: toward, dash: toward };
      if (rand() < L.jump) return { move: toward, tap: 'jump' };
      return { move: rand() < L.retreat ? -toward : toward };
    }

    // Its punch or kick just landed: maybe follow it with a kick, or a special
    // that reaches (a chain, js/fighters/actions.js). Decided once per attack.
    function chain() {
      const a = self.attack;
      if (self.state !== 'attack' || !a.hitbox.connected || judged === a || foe.state !== 'hitstun') return null;
      judged = a;
      if (rand() >= L.combo) return null;
      if (a.move.kind === 'punch') return 'heavy';
      const dist = Math.abs(foe.x - self.x);
      return ['special1', 'special2'].find((s) => self.skills[s] && self.cooldowns[s] <= 0 && inReach(self.skills[s], dist, foe)) || null;
    }

    // Knocked down: spring up, roll away from the foe, or just get up.
    function wakeUp() {
      if (self.state !== 'down') { wake = undefined; return null; }
      if (wake === undefined) wake = rand() < L.wake ? (rand() < 0.5 ? 'quick' : 'roll') : null;
      if (wake === 'quick') return { jump: true };
      const away = Math.sign(self.x - foe.x) || 1;
      return wake === 'roll' ? { left: away < 0, right: away > 0 } : {};
    }

    // Called once per frame by the controller.
    function readHeld() {
      const up = wakeUp();
      if (up) return up;
      // The foe knocked out (the match won): its finisher, now and then.
      // (It taps Ultimate on and off: only the match's "FINISH IT!" listens.)
      if (foe.state === 'ko' && self.state !== 'ko') {
        if (finishing === undefined) finishing = rand() < L.finish;
        return finishing && frame++ % 2 === 0 ? { ultimate: true } : {};
      }
      finishing = undefined;
      const seen = see();
      const next = chain();
      if (next) tap = next;
      upFor = self.platform != null ? upFor + 1 : 0;
      if (restFor > 0) restFor--;
      if (frame++ % L.think === 0) {
        plan = choose(seen);
        tap = plan.tap || null;
        // A dash is right, let go, right; a drop is down, let go, down (tapped twice).
        script = plan.dash ? [0, plan.dash, 0, plan.dash].map((move) => ({ move }))
          : plan.drop ? [{ down: true }, {}, { down: true }, {}] : [];
      }
      const step = script.length ? script.shift() : { move: plan.move, block: Boolean(plan.block) };
      const move = step.move || 0;
      const held = { left: move < 0, right: move > 0, down: Boolean(step.down), block: Boolean(step.block) };
      if (tap) { // a tap is held for one frame only, with its aim (up or down) if any
        if (tap === 'throw') Object.assign(held, { light: true, heavy: true });
        else held[tap] = true;
        if (plan.aim === 'up') held.up = true;
        if (plan.aim === 'low') held.down = true;
        tap = null;
      }
      return held;
    }
    readHeld.likesHigh = likesHigh;
    return readHeld;
  };
})(window.AR = window.AR || {});

// ---- js/ai/cpu-dodge.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The CPU sidestepping, when walking round in 3D (js/render3d/roam-3d.js):
// seeing the player's straight shot coming at it, it may step aside for a
// moment to dodge it, more often the harder it is (its level's `sidestep`).
// A homing shot follows, and a trap lying on the ground isn't coming, so it
// lets those be. Each shot is judged once, when it first comes near.
// Now and then (on Normal and Hard: its level's `circle`) it also circles
// round the player for a moment, to come at them from a new side.
//   AR.createCpuDodge({ self, foe, battle, level, rand }) -> { strafe() }
//     strafe(): this frame's sidestep for the CPU (-1, 0 or 1)
(function (AR) {
  'use strict';

  const DODGE = Object.freeze({ near: 320, frames: 30 }); // reacts to a shot this near; steps this long
  const CIRCLE = Object.freeze({ near: 140, far: 520, frames: 50 }); // circles only this far from the foe, this long
  const CIRCLE_STATES = new Set(['idle', 'walk']);

  AR.createCpuDodge = function ({ self, foe, battle, level = 'normal', rand = Math.random }) {
    const { sidestep: chance, circle } = AR.CPU_LEVELS[level];
    const judged = new WeakSet();
    let dir = 0;
    let left = 0; // frames of sidestepping still to go

    // A shot of the foe's flying at the CPU, near enough to worry about.
    const coming = (p) => p.owner === foe && !p.chase && !p.dead && p.vx
      && Math.sign(p.vx) === Math.sign(self.x - p.x) && Math.abs(self.x - p.x) < DODGE.near;

    return {
      strafe() {
        if (left > 0) { left--; return dir; }
        for (const p of battle.projectiles) {
          if (judged.has(p) || !coming(p)) continue;
          judged.add(p);
          if (rand() >= chance) continue;
          dir = rand() < 0.5 ? -1 : 1;
          left = DODGE.frames - 1;
          return dir;
        }
        const gap = Math.abs(self.x - foe.x);
        if (circle && CIRCLE_STATES.has(self.state) && gap > CIRCLE.near && gap < CIRCLE.far && rand() < circle) {
          dir = rand() < 0.5 ? -1 : 1;
          left = CIRCLE.frames - 1;
          return dir;
        }
        return 0;
      },
    };
  };
})(window.AR = window.AR || {});

// ---- js/ai/cpu-play.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The vs-CPU mode of the fight screen (see js/scenes/fight.js): player 1 on
// this device (keyboard / touch), player 2 is the CPU at the given level.
// Arcade mode (js/arcade/arcade-play.js) builds on this.
(function (AR) {
  'use strict';

  AR.createCpuPlay = function (director, match, picks, level = director.env.settings.level) {
    const cpu = AR.createController(AR.createCpu({
      self: match.fighters[1], foe: match.fighters[0], battle: match.battle, level, rand: director.env.rand,
    }));
    // Walking round in 3D, it can also sidestep the player's shots (js/ai/cpu-dodge.js).
    const dodge = AR.createCpuDodge({ self: match.fighters[1], foe: match.fighters[0], battle: match.battle, level, rand: director.env.rand });
    match.battle.tags[1].text = 'CPU';
    return {
      me: 0, // the fighter played on this device
      pauseItems: [{ id: 'resume', label: 'Resume' }, { id: 'select', label: 'Change animals' },
        { id: 'title', label: 'Title screen' }],
      pauseStops: true,
      keys: [true, false],
      tags: ['', '(CPU)'],
      note: `vs CPU (${AR.CPU_LEVELS[level].name})`,
      // The CPU only plays during the fight itself (and its finisher), so it never presses rematch.
      frame: (inputs) => [inputs[0], match.phase === 'fight' || match.phase === 'finish' ? cpu.poll() : AR.NO_INPUT],
      // Walking round in 3D: the CPU's sidestep this frame (-1, 0 or 1).
      strafe: () => (match.phase === 'fight' ? dodge.strafe() : 0),
      played() {},
      problem: () => null,
      waiting: () => false,
      toSelect: () => director.go('select', { picks }),
      leave: () => director.go('title'),
    };
  };
})(window.AR = window.AR || {});

// ---- js/menus/options.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The title screen's menu, as pages of buttons. The main page shows the kinds
// of play (vs the CPU, online, how to play, the Fusion Dex); choosing a kind
// opens its page, with its modes, its settings and a BACK button. SETTINGS
// opens volume, music, calm effects and the keys page (change which key does what:
// the title screen listens for the new key, see menu.listening).
// Arrows move between buttons, punch presses one, kick (or Esc) goes back;
// touch and mouse press a button directly. Settings are changed in place
// (`settings` lives in director.env, so every screen sees it). No drawing here:
// js/scenes/title.js draws the buttons where they are laid out below.
(function (AR) {
  'use strict';

  AR.MODES = Object.freeze([
    Object.freeze({ id: 'cpu', name: 'QUICK FIGHT' }),
    Object.freeze({ id: 'rumble3d', name: '3D RUMBLE' }),
    Object.freeze({ id: 'firstPerson', name: 'FIRST PERSON' }),
    Object.freeze({ id: 'thirdPerson', name: 'THIRD PERSON' }),
    Object.freeze({ id: 'arcade', name: 'ARCADE' }),
    Object.freeze({ id: 'training', name: 'TRAINING' }),
    Object.freeze({ id: 'tutorial', name: 'HOW TO PLAY' }),
    Object.freeze({ id: 'online', name: 'PLAY ONLINE' }),
    Object.freeze({ id: 'dex', name: 'FUSION DEX' }),
  ]);

  AR.defaultSettings = () => ({ mode: 'cpu', level: 'normal', stage: 'random', sound: true,
    volume: 0.75, music: true, calm: AR.prefersCalm(), keys: {} });
  AR.VOLUMES = Object.freeze([0, 0.25, 0.5, 0.75, 1]);
  // The keys page's rows, in order.
  AR.KEY_ROWS = Object.freeze([
    ['light', 'Punch'], ['heavy', 'Kick'], ['special1', 'Special 1'], ['special2', 'Special 2'],
    ['ultimate', 'Ultimate'], ['jump', 'Jump'], ['block', 'Block'],
  ].map(([action, name]) => Object.freeze({ action, name })));

  // Layout, in game pixels: two columns of big buttons, a row of small ones under them.
  const COL = [330, 650];
  const BIG = { w: 300, h: 92 };
  const MODE = { h: 80 };
  const THIRD = { w: 200, gap: 10 }; // three mode buttons across the same width as two
  const third = (i) => COL[0] + (THIRD.w + THIRD.gap) * i; // where the i-th of three starts
  const SMALL = { h: 46 };
  const rect = (x, y, w, h) => Object.freeze({ x, y, w, h });
  const button = (kind, target, r, about, more = {}) => Object.freeze({ kind, target, ...r, about, ...more });
  const freezeAll = (list) => Object.freeze(list.map(Object.freeze));

  // kind: 'page' opens a page, 'start' starts a mode, 'setting' changes a setting, 'back' goes back.
  AR.TITLE_PAGES = Object.freeze({
    main: Object.freeze({
      title: null,
      buttons: freezeAll([
        button('page', 'cpu', rect(COL[0], 300, BIG.w, BIG.h), 'Fight the computer: quick, arcade, training, or in 3D: side-on, first or third person.',
          { label: 'FIGHT THE CPU', sub: 'Quick, 3D, Arcade, more' }),
        button('page', 'online', rect(COL[1], 300, BIG.w, BIG.h), 'Play a friend over the internet, with a room code or quick play.',
          { label: 'ONLINE', sub: 'Play a friend' }),
        button('start', 'tutorial', rect(COL[0], 410, BIG.w, BIG.h), 'Learn the moves in short lessons.',
          { label: 'HOW TO PLAY', sub: 'Learn the moves' }),
        button('start', 'dex', rect(COL[1], 410, BIG.w, BIG.h), 'Every fusion you have found, with its moves.',
          { label: 'FUSION DEX', sub: 'dex' }),
        button('setting', 'sound', rect(455, 520, 180, SMALL.h), 'Sound on or off (the M key does it too).'),
        button('page', 'settings', rect(645, 520, 180, SMALL.h), 'Volume, music, calmer effects and your keys.',
          { label: 'SETTINGS', small: true }),
      ]),
    }),
    settings: Object.freeze({
      title: 'SETTINGS',
      buttons: freezeAll([
        button('setting', 'volume', rect(COL[0], 312, BIG.w, SMALL.h), 'How loud the sounds and music are.'),
        button('setting', 'music', rect(COL[1], 312, BIG.w, SMALL.h), 'Music in the menus and fights, on or off.'),
        button('setting', 'calm', rect(COL[0], 372, BIG.w, SMALL.h),
          'Calm: no screen shaking, and knockouts tint the screen instead of flashing it white.'),
        button('page', 'keys', rect(COL[1], 372, BIG.w, SMALL.h), 'Choose which keys punch, kick, jump and so on.',
          { label: 'KEYS', small: true }),
        button('back', 'main', rect(COL[0] + 160, 432, 300, SMALL.h), 'Back to the main menu.'),
      ]),
    }),
    keys: Object.freeze({
      title: 'KEYS',
      parent: 'settings',
      buttons: freezeAll([
        ...AR.KEY_ROWS.map((row, i) => button('key', row.action, rect(COL[i % 2], 300 + Math.floor(i / 2) * 52, BIG.w, 44),
          `Press to choose a new key for ${row.name}. (Moving stays on W A S D and the arrows.)`)),
        button('setting', 'resetKeys', rect(COL[1], 300 + 3 * 52, BIG.w, 44), 'Put every key back as it was.'),
        button('back', 'settings', rect(COL[0] + 160, 300 + 4 * 52 + 6, 300, SMALL.h), 'Back to the settings.'),
      ]),
    }),
    cpu: Object.freeze({
      title: 'FIGHT THE CPU',
      buttons: freezeAll([
        // The top row: side-on fights; the row under it: the three ways to fight in 3D.
        button('start', 'cpu', rect(third(0), 312, THIRD.w, MODE.h), 'One match against the computer. Pick your fusion and fight.',
          { sub: 'One match' }),
        button('start', 'arcade', rect(third(1), 312, THIRD.w, MODE.h), 'Beat 6 rivals in a row. They get tougher as you go.',
          { sub: 'Beat 6 rivals' }),
        button('start', 'training', rect(third(2), 312, THIRD.w, MODE.h), 'Practise your moves on a dummy that never runs out of health.',
          { sub: 'On a dummy' }),
        button('start', 'rumble3d', rect(third(0), 402, THIRD.w, MODE.h), 'The same fight, drawn in 3D (on devices that can show 3D).',
          { sub: 'The fight in 3D' }),
        button('start', 'firstPerson', rect(third(1), 402, THIRD.w, MODE.h),
          'See the fight through your animal\'s eyes, in 3D. W walks at the foe, A and D step round it.',
          { sub: 'Through its eyes' }),
        button('start', 'thirdPerson', rect(third(2), 402, THIRD.w, MODE.h),
          'Fight from just behind your animal, in 3D. W walks at the foe, A and D step round it.',
          { sub: 'From behind it' }),
        button('setting', 'level', rect(330, 500, 175, SMALL.h), 'How well the computer fights, in every mode against it but Arcade.'),
        button('setting', 'stage', rect(515, 500, 280, SMALL.h), 'Where you fight (Arcade picks its own).'),
        button('back', 'main', rect(805, 500, 145, SMALL.h), 'Back to the main menu.'),
      ]),
    }),
    online: Object.freeze({
      title: 'ONLINE',
      buttons: freezeAll([
        button('start', 'online', rect(COL[0], 312, 620, MODE.h), 'Quick play with anyone, or share a room code with a friend.',
          { sub: 'Quick play or a room code' }),
        button('setting', 'stage', rect(330, 412, 315, SMALL.h), 'Where you fight.'),
        button('back', 'main', rect(655, 412, 295, SMALL.h), 'Back to the main menu.'),
      ]),
    }),
  });

  // Which main-page button holds each mode.
  const HOME = { cpu: 'cpu', rumble3d: 'cpu', firstPerson: 'cpu', thirdPerson: 'cpu', arcade: 'cpu', training: 'cpu', online: 'online', tutorial: 'tutorial', dex: 'dex' };

  const cycle = (list, value, dir) => list[(list.indexOf(value) + dir + list.length) % list.length];
  const centre = (b) => [b.x + b.w / 2, b.y + b.h / 2];
  const inside = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

  // A button's words. dexText: the Fusion Dex's count ("12/176 found").
  AR.titleButtonText = function (b, settings, dexText = '') {
    if (b.kind === 'key') {
      const row = AR.KEY_ROWS.find((r) => r.action === b.target);
      return `${row.name}: ${AR.codeName(AR.keyOf(b.target))}`;
    }
    if (b.small) return b.label;
    if (b.kind === 'setting') {
      if (b.target === 'sound') return `Sound: ${settings.sound ? 'On' : 'Off'}`;
      if (b.target === 'volume') return `Volume: ${Math.round((settings.volume ?? 1) * 100)}%`;
      if (b.target === 'music') return `Music: ${settings.music !== false ? 'On' : 'Off'}`;
      if (b.target === 'calm') return `Effects: ${settings.calm ? 'Calm' : 'Full'}`;
      if (b.target === 'resetKeys') return 'Reset keys';
      if (b.target === 'stage') return `Stage: ${AR.stageChoiceName(settings.stage ?? 'random')}`;
      return `CPU: ${AR.CPU_LEVELS[settings.level].name}`;
    }
    if (b.kind === 'back') return 'BACK';
    const label = b.label || AR.MODES.find((m) => m.id === b.target).name;
    return { label, sub: b.sub === 'dex' ? dexText : b.sub };
  };

  // The nearest button from `from` in direction (dx, dy), or null at the edge.
  // Buttons that overlap it across that direction (the same row or column) come first.
  function neighbour(buttons, from, dx, dy) {
    const [fx, fy] = centre(from);
    const inLine = (b) => (dx ? b.y < from.y + from.h && from.y < b.y + b.h : b.x < from.x + from.w && from.x < b.x + b.w);
    let best = null;
    let bestScore = Infinity;
    for (const b of buttons) {
      const [bx, by] = centre(b);
      const along = (bx - fx) * dx + (by - fy) * dy;
      if (b === from || along <= 0) continue;
      const score = along + Math.abs((bx - fx) * dy - (by - fy) * dx) * 2 + (inLine(b) ? 0 : 10000);
      if (score < bestScore) { best = b; bestScore = score; }
    }
    return best;
  }

  AR.createOptionsMenu = function (settings) {
    const menu = { page: 'main', focus: 0 };
    const buttons = () => AR.TITLE_PAGES[menu.page].buttons;
    const indexOf = (kind, target) => buttons().findIndex((b) => b.kind === kind && b.target === target);

    menu.buttons = buttons;
    menu.focused = () => buttons()[menu.focus];

    // Opens a page, with the button for the current mode picked (or the first one).
    function open(page, focusTarget = settings.mode) {
      menu.page = page;
      const kinds = page === 'main' ? ['page', 'start'] : ['start'];
      const target = page === 'main' ? HOME[focusTarget] || focusTarget : focusTarget;
      const found = Math.max(...kinds.map((k) => indexOf(k, target)));
      menu.focus = Math.max(0, found);
    }
    open('main');

    // Goes back a page (to the one it was opened from). Returns false on the main page (nowhere to go).
    menu.back = function () {
      if (menu.page === 'main') return false;
      const from = menu.page;
      const to = AR.TITLE_PAGES[from].parent || 'main';
      menu.page = to;
      menu.focus = Math.max(0, indexOf('page', from));
      return true;
    };

    // The keys page: the action waiting for its new key (null: none).
    menu.listening = null;
    // A key was pressed while listening (Escape: keep the old one). Returns 'change' or 'back'.
    menu.takeKey = function (code) {
      const action = menu.listening;
      menu.listening = null;
      if (!action || code === 'Escape' || !AR.keyAllowed(code)) return 'back';
      settings.keys = AR.remapKey(settings.keys || {}, action, code);
      AR.useKeys(settings.keys);
      return 'change';
    };

    // Presses a button. Returns what happened: { start: mode }, 'open', 'back', 'change' or null.
    function press(b) {
      if (b.kind === 'start') { settings.mode = b.target; return { start: b.target }; }
      if (b.kind === 'page') { open(b.target); return 'open'; }
      if (b.kind === 'back') return menu.back() ? 'back' : null;
      if (b.kind === 'key') { menu.listening = b.target; return 'listen'; }
      if (b.target === 'sound') settings.sound = !settings.sound;
      if (b.target === 'volume') settings.volume = cycle(AR.VOLUMES, settings.volume ?? 1, 1);
      if (b.target === 'music') settings.music = settings.music === false;
      if (b.target === 'calm') settings.calm = !settings.calm;
      if (b.target === 'resetKeys') { settings.keys = {}; AR.useKeys({}); }
      if (b.target === 'level') settings.level = cycle(AR.CPU_LEVEL_IDS, settings.level, 1);
      if (b.target === 'stage') settings.stage = cycle(AR.STAGE_CHOICES, settings.stage ?? 'random', 1);
      return 'change';
    }

    // Keys: returns the same as press(), or 'move' when the highlight moved.
    menu.handle = function (pressed) {
      if (pressed.light) return press(menu.focused());
      if (pressed.heavy) return menu.back() ? 'back' : null;
      const dx = (pressed.right ? 1 : 0) - (pressed.left ? 1 : 0);
      const dy = (pressed.down ? 1 : 0) - (pressed.up ? 1 : 0);
      if (!dx && !dy) return null;
      const next = neighbour(buttons(), menu.focused(), dx, dy);
      if (!next) return null;
      menu.focus = buttons().indexOf(next);
      return 'move';
    };

    // Touch or mouse at (x, y): presses the button there, if any.
    menu.tap = function (x, y) {
      const i = buttons().findIndex((b) => inside(b, x, y));
      if (i < 0) return null;
      menu.focus = i;
      return press(buttons()[i]);
    };

    return menu;
  };
})(window.AR = window.AR || {});

// ---- js/menus/saved-settings.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Remembers the title-screen settings (mode, CPU difficulty, stage, sound, and
// from Settings: volume, music, calm effects and changed keys) between
// visits, in the browser's own storage on this device. Nothing else is stored
// and nothing is sent anywhere. Saved values are checked before use: anything
// unknown or damaged falls back to the default.
(function (AR) {
  'use strict';

  const KEY = 'anirumble.settings';

  // Only these values are ever accepted back.
  const VALID = {
    mode: (v) => AR.MODES.some((m) => m.id === v),
    level: (v) => AR.CPU_LEVEL_IDS.includes(v),
    stage: (v) => AR.STAGE_CHOICES.includes(v),
    sound: (v) => typeof v === 'boolean',
    volume: (v) => AR.VOLUMES.includes(v),
    music: (v) => typeof v === 'boolean',
    calm: (v) => typeof v === 'boolean',
    // Changed keys: only known actions, each with a key it may have, no key twice.
    keys: (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v)
      && Object.entries(v).every(([a, code]) => Object.hasOwn(AR.REMAPPABLE, a) && AR.keyAllowed(code))
      && new Set(Object.values({ ...AR.REMAPPABLE, ...v })).size === Object.keys(AR.REMAPPABLE).length,
  };
  const SAVED = Object.freeze(Object.keys(VALID));

  // storage: window.localStorage, or null when the browser blocks it.
  AR.createSavedSettings = function (storage) {
    let last = null; // what was saved last, so unchanged settings aren't rewritten

    return {
      load() {
        const settings = AR.defaultSettings();
        try {
          const text = storage?.getItem(KEY);
          // A first visit (storage works, nothing saved yet) starts on How to play;
          // finishing it switches to vs CPU, which is then saved.
          if (storage && text === null) settings.mode = 'tutorial';
          const saved = JSON.parse(text || '{}');
          for (const [name, ok] of Object.entries(VALID)) if (ok(saved?.[name])) settings[name] = saved[name];
        } catch { /* damaged or blocked storage: use the defaults */ }
        last = JSON.stringify(Object.fromEntries(SAVED.map((k) => [k, settings[k]])));
        return settings;
      },

      // Call any time; writes only when something changed.
      save(settings) {
        const now = JSON.stringify(Object.fromEntries(SAVED.map((k) => [k, settings[k]])));
        if (now === last) return;
        last = now;
        try {
          storage?.setItem(KEY, now);
        } catch { /* storage full or blocked: settings still work for this visit */ }
      },
    };
  };

  // The browser's storage, or null if it is blocked (some privacy modes).
  AR.browserStorage = () => {
    try {
      return window.localStorage;
    } catch {
      return null;
    }
  };
})(window.AR = window.AR || {});

// ---- js/progress/progress.js ----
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

// ---- js/progress/skin-unlocks.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// How colour skins are earned, from the Fusion Dex progress (js/progress/progress.js),
// for each animal as the BODY of a fusion:
//   Classic - always
//   Shadow  - win a match with it
//   Frost   - win with 5 different fusions on it
//   Golden  - clear Arcade mode with it
// Nothing extra is saved: unlocks follow from the Dex, so they can't get out of step.
(function (AR) {
  'use strict';

  const FROST_FUSIONS = 5;

  // Over every fusion with this body: how many have won, and whether any cleared Arcade.
  function record(progress, id) {
    const keys = AR.ROSTER.map((a) => AR.fusionOf(id, a.id).key);
    return { won: keys.filter((k) => progress.wins(k) > 0).length, cleared: keys.some((k) => progress.clears(k) > 0) };
  }

  AR.SKIN_RULES = Object.freeze({
    classic: Object.freeze({ hint: 'Always yours', earned: () => true }),
    shadow: Object.freeze({ hint: 'Win a match with it as the body', earned: (r) => r.won >= 1 }),
    frost: Object.freeze({ hint: `Win with ${FROST_FUSIONS} fusions on this body`, earned: (r) => r.won >= FROST_FUSIONS }),
    golden: Object.freeze({ hint: 'Clear Arcade with it as the body', earned: (r) => r.cleared }),
  });

  // The skin ids this animal has unlocked, in order (Classic first).
  AR.unlockedSkins = function (progress, id) {
    if (!AR.animalById(id)) return ['classic'];
    const r = record(progress, id);
    return AR.SKIN_IDS.filter((s) => AR.SKIN_RULES[s].earned(r));
  };

  // A skin to actually use: the one asked for if it's unlocked, else Classic.
  AR.usableSkin = (progress, id, skin) => (AR.unlockedSkins(progress, id).includes(skin) ? skin : 'classic');

  // Runs record() (a win or an Arcade clear) for this body animal. Returns
  // { result: what record() returned, earned: names of skins it unlocked (usually none) }.
  AR.skinsEarnedBy = function (progress, id, record) {
    const before = AR.unlockedSkins(progress, id);
    const result = record();
    const earned = AR.unlockedSkins(progress, id).filter((s) => !before.includes(s)).map((s) => AR.skinById(s).name);
    return { result, earned };
  };
})(window.AR = window.AR || {});

// ---- js/progress/skin-chooser.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Choosing a colour skin on a select screen (vs CPU, Arcade, Training and
// online): for the body animal on show in a picker, only skins this device has
// unlocked (js/progress/skin-unlocks.js) come up. Used by js/scenes/select.js
// and js/scenes/online-select.js.
(function (AR) {
  'use strict';

  // start: the skin asked for last time (kept if the body has it unlocked).
  AR.createSkinChooser = function (progress, picker, start = 'classic') {
    let skin = start || 'classic';

    // The picker's body animal on show, if it's a real one (not "?").
    const body = () => {
      const id = picker.preview().base;
      return AR.animalById(id) ? id : null;
    };
    const now = () => (body() ? AR.usableSkin(progress, body(), skin) : 'classic');

    return {
      now,
      // The next unlocked skin for the body on show. Returns true if it changed.
      next() {
        const id = body();
        if (!id) return false;
        const list = AR.unlockedSkins(progress, id);
        if (list.length < 2) return false;
        skin = list[(list.indexOf(now()) + 1) % list.length];
        return true;
      },
      // What the colour line on the card says (null: no animal on show).
      line() {
        const id = body();
        if (!id) return null;
        return { name: AR.skinById(now()).name, have: AR.unlockedSkins(progress, id).length, total: AR.SKINS.length };
      },
    };
  };
})(window.AR = window.AR || {});

// ---- js/arcade/ladder.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Arcade mode's ladder: six CPU rivals in a row, each harder than the last,
// ending with a boss (a tougher, stronger fusion). Losing costs a "continue"
// and the same fight starts again: there is no limit, the results just show
// how many were used, and the total fight time. Each rival is fought on a
// stage of its own; the boss always at the Zodiac Temple.
(function (AR) {
  'use strict';

  // The CPU level of each rival, in order. The last rival is the boss.
  AR.ARCADE_LEVELS = Object.freeze(['easy', 'easy', 'normal', 'normal', 'hard', 'hard']);

  // A random order of items (Fisher-Yates), using rand() for every choice.
  function shuffled(items, rand) {
    const out = [...items];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  // pick: the player's fusion { base, extra }. Every rival has a different body.
  AR.createArcadeRun = function ({ pick, rand = Math.random }) {
    const bodies = shuffled(AR.ROSTER.map((a) => a.id), rand).slice(0, AR.ARCADE_LEVELS.length);
    const last = AR.ARCADE_LEVELS.length - 1;
    const drafts = bodies.map((base, i) => {
      const other = AR.ROSTER[Math.floor(rand() * AR.ROSTER.length)].id;
      return { base, extra: other === base ? null : other, level: AR.ARCADE_LEVELS[i], boss: i === last };
    });
    const places = shuffled(AR.STAGE_IDS.filter((id) => id !== AR.BOSS_STAGE), rand);
    const rivals = drafts.map((r, i) => Object.freeze({ ...r, stageId: r.boss ? AR.BOSS_STAGE : places[i % places.length] }));

    const run = {
      pick: { base: pick.base, extra: pick.extra ?? null, skin: pick.skin ?? 'classic' },
      rivals: Object.freeze(rivals),
      stage: 0,       // the rival being fought (0-5); 6 = cleared
      continues: 0,   // fights lost and tried again
      frames: 0,      // fight time so far (1/60 s each)
      lost: false,    // the last fight was lost: try again or give up
      get rival() { return rivals[run.stage] || null; },
      get cleared() { return run.stage >= rivals.length; },
      // The result of a fight against the current rival.
      result(won) {
        if (run.cleared) return;
        if (won) { run.stage++; run.lost = false; } else run.lost = true;
      },
      // After a loss: the same fight again, costing a continue.
      retry() {
        if (!run.lost) return;
        run.lost = false;
        run.continues++;
      },
    };
    return run;
  };

  // Fight time as "m:ss".
  AR.formatTime = (frames) => {
    const s = Math.floor(frames / 60);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };
})(window.AR = window.AR || {});

// ---- js/arcade/arcade-play.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The Arcade mode of the fight screen (see js/scenes/fight.js): a fight
// against the run's current rival (js/arcade/ladder.js), at its CPU level.
// No rematch: after the match, punch or kick goes back to the ladder screen.
(function (AR) {
  'use strict';

  AR.createArcadePlay = function (director, match, picks, run) {
    const rival = run.rival;
    const play = AR.createCpuPlay(director, match, picks, rival.level);
    const total = run.rivals.length;
    if (rival.boss) match.battle.tags[1].text = 'BOSS';

    return Object.assign(play, {
      pauseItems: [{ id: 'resume', label: 'Resume' }, { id: 'title', label: 'Give up' }],
      tags: ['', rival.boss ? '(BOSS)' : '(CPU)'],
      note: `Arcade: fight ${run.stage + 1} of ${total}${rival.boss ? ' - BOSS' : ''} (${AR.CPU_LEVELS[rival.level].name})`,
      // Only fight time counts towards the run's time.
      played() { if (match.phase === 'fight') run.frames++; },
      overHint: (winner) => (winner === 0 ? 'Punch: next' : 'Punch: continue'),
      afterMatch(winner) {
        run.result(winner === 0);
        director.go('arcade', { run });
      },
      toSelect: () => play.afterMatch(match.winner),
    });
  };
})(window.AR = window.AR || {});

// ---- js/training/practice.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Practice rules, shared by Training (js/training/training-play.js) and How to
// play (js/tutorial/tutorial-play.js): nobody can be knocked out, the clock
// stands still, and health refills once a combo is over. The second fighter is
// the DUMMY. The match never ends, so practice wins never reach the Fusion Dex.
(function (AR) {
  'use strict';

  const REFILL_AFTER = 60; // frames after the dummy recovers before health refills

  AR.createPractice = function (match) {
    const dummy = match.fighters[1];
    const fullTime = match.timer;
    let calm = 0;       // frames since the dummy last reeled from a hit
    let lastHit = null; // damage of the last hit on the dummy
    let hp = dummy.hp;
    for (const f of match.fighters) f.keepAlive = true; // health never drops below 1
    match.battle.tags[1].text = 'DUMMY';

    return {
      get lastHit() { return lastHit; },
      // Every frame of the fight: keep the clock still, note the last hit, and
      // refill health once a combo is over.
      played() {
        match.timer = fullTime;
        if (dummy.hp < hp) lastHit = Math.round(hp - dummy.hp);
        hp = dummy.hp;
        calm = dummy.state === 'hitstun' ? 0 : calm + 1;
        if (calm < REFILL_AFTER) return;
        for (const f of match.fighters) { f.hp = f.maxHp; f.poison = null; }
        hp = dummy.hp;
      },
    };
  };
})(window.AR = window.AR || {});

// ---- js/training/input-log.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Training's input display: the buttons you pressed lately, newest at the
// top, each line with how many frames it was held (60 frames a second). It
// shows what the game really got, to check timing (a combo's links, a throw's
// punch and kick together).
//   AR.createInputLog() -> { add(input), lines, draw(ctx, x, y) }
(function (AR) {
  'use strict';

  const SHOWN = 14; // lines kept
  const LINE = 22;  // pixels between lines
  // The direction held, as an arrow (· for none).
  const ARROWS = { '-1,-1': '↖', '0,-1': '↑', '1,-1': '↗', '-1,0': '←', '0,0': '·', '1,0': '→', '-1,1': '↙', '0,1': '↓', '1,1': '↘' };
  // Buttons, in this order, with short names.
  const NAMES = Object.freeze([['light', 'P'], ['heavy', 'K'], ['special1', 'S1'], ['special2', 'S2'], ['ultimate', 'U'], ['jump', 'J'], ['block', 'B']]);

  // How an input reads: an arrow and the buttons held.
  AR.inputText = (held) => {
    const x = (held.right ? 1 : 0) - (held.left ? 1 : 0);
    const y = (held.down ? 1 : 0) - (held.up ? 1 : 0);
    const buttons = NAMES.filter(([b]) => held[b]).map(([, n]) => n).join(' ');
    const arrow = ARROWS[`${x},${y}`];
    if (!buttons) return arrow;
    return x || y ? `${arrow} ${buttons}` : buttons; // (no direction: just the buttons)
  };

  AR.createInputLog = function () {
    const lines = []; // newest first: { text, frames }

    return {
      get lines() { return lines; },

      // Every frame of the fight: player 1's input.
      add(input) {
        const text = AR.inputText(input.held);
        const top = lines[0];
        if (top && top.text === text && !Object.values(input.pressed).some(Boolean)) {
          top.frames = Math.min(top.frames + 1, 99);
          return;
        }
        lines.unshift({ text, frames: 1 });
        if (lines.length > SHOWN) lines.pop();
      },

      draw(ctx, x, y) {
        AR.draw.panel(ctx, x - 10, y - 24, 120, SHOWN * LINE + 16, 'rgba(29, 10, 16, 0.6)');
        lines.forEach((line, i) => {
          const fill = i === 0 ? '#ffffff' : '#c9b8a8';
          AR.draw.text(ctx, String(line.frames).padStart(2), x, y + i * LINE, { size: 15, align: 'left', fill: '#5ad8ff' });
          AR.draw.text(ctx, line.text, x + 30, y + i * LINE, { size: 16, align: 'left', fill });
        });
      },
    };
  };
})(window.AR = window.AR || {});

// ---- js/training/frame-meter.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Training's frame data: after each move you do, how fast it was (startup:
// frames before it can hit) and who could move first once it was over
// ("+3": you, by 3 frames, so you can attack first; "-5": the dummy, so a
// fast enough move from it would hit you first). A minus move on block is
// "unsafe" when the foe's quickest punch would land first. 60 frames = 1 second.
//   AR.createFrameMeter(me, dummy) -> { tick(), last }
//   last: { name, startup (or null), result: 'hit' | 'block' | 'miss', advantage (or null) }
(function (AR) {
  'use strict';

  // States in which a fighter can act again.
  const FREE = new Set(['idle', 'walk', 'block', 'dash']);
  const MOVE_NAMES = Object.freeze({ light: 'Punch', heavy: 'Kick', uppercut: 'Uppercut', lowPunch: 'Low jab',
    highKick: 'High kick', sweep: 'Sweep', throw: 'Throw' });
  const nameOf = (f) => (f.attack ? MOVE_NAMES[f.attack.move.name] || f.attack.move.name : f.action?.skill?.name || 'Special');

  AR.createFrameMeter = function (me, dummy) {
    let frame = 0;
    let move = null;     // the move being watched: { name, startup, result, at, meFree, foeFree }
    let last = null;     // the last move's numbers
    let seen = { attack: null, action: null };
    let foeWas = dummy.state;

    const free = (f) => FREE.has(f.state) && f.grounded;

    return {
      get last() { return last; },

      // Every frame of the fight, after it has run.
      tick() {
        frame++;
        const started = (me.attack && me.attack !== seen.attack) || (me.action && me.action !== seen.action);
        seen = { attack: me.attack, action: me.action };
        if (started) move = { name: nameOf(me), startup: me.attack ? me.attack.move.startup : null, result: null, at: frame, meFree: null, foeFree: null };
        if (move && !move.result) {
          if (dummy.state === 'hitstun' && foeWas !== 'hitstun') move.result = 'hit';
          else if (dummy.state === 'blockstun' && foeWas !== 'blockstun') move.result = 'block';
          else if (dummy.state === 'held') move.result = 'hit'; // a throw's grab
        }
        foeWas = dummy.state;
        if (!move) return;
        if (!move.result) {
          if (free(me) && frame - move.at > 1) { last = { name: move.name, startup: move.startup, result: 'miss', advantage: null }; move = null; }
          return;
        }
        if (move.meFree === null && free(me)) move.meFree = frame;
        if (move.foeFree === null && free(dummy)) move.foeFree = frame;
        if (move.meFree !== null && move.foeFree !== null) {
          last = { name: move.name, startup: move.startup, result: move.result, advantage: move.foeFree - move.meFree };
          move = null;
        }
      },
    };
  };

  // How the last move reads on screen: [text, colour].
  AR.frameMeterText = (last) => {
    if (!last) return ['Do a move to see its frame data', '#c9b8a8'];
    const startup = last.startup !== null ? `startup ${last.startup}f   ` : '';
    if (last.result === 'miss') return [`${last.name}: ${startup}missed`, '#c9b8a8'];
    const adv = last.advantage;
    const sign = adv > 0 ? `+${adv}` : `${adv}`;
    // Unsafe: the foe's quickest punch lands before you can block it.
    const verdict = last.result !== 'block' ? '' : adv >= 0 ? '  (safe)' : -adv >= AR.MOVES.light.startup ? '  (unsafe)' : '  (a little minus)';
    return [`${last.name}: ${startup}on ${last.result} ${sign}${verdict}`, adv >= 0 ? '#7fe07f' : '#ff7a6b'];
  };
})(window.AR = window.AR || {});

// ---- js/training/dummy-recorder.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Training's dummy recording: you play the dummy for up to 10 seconds (your
// own fighter stands still), then the dummy does it again and again, to
// practise against something exact (a blocked combo to punish, a jump-in to
// counter). Left and right are kept as towards or away from you, so it plays
// the same whichever side the dummy is on.
//   AR.createDummyRecorder() -> { recording, has, start(), stop(), record(input, facing), next(facing) }
(function (AR) {
  'use strict';

  const MAX = 600;  // frames recorded at most (10 seconds)
  const GAP = 30;   // frames of nothing between two goes

  // An input with left and right swapped (for a fighter facing left).
  const mirror = ({ held, pressed }) => {
    const flip = (b) => ({ ...b, left: Boolean(b.right), right: Boolean(b.left) });
    return { held: flip(held), pressed: flip(pressed) };
  };
  // Inputs are kept as if facing right.
  const turned = (input, facing) => (facing < 0 ? mirror(input) : { held: { ...input.held }, pressed: { ...input.pressed } });

  AR.DUMMY_RECORDING_FRAMES = MAX;

  AR.createDummyRecorder = function () {
    let tape = [];
    let recording = false;
    let at = 0;

    return {
      get recording() { return recording; },
      get has() { return tape.length > 0; },
      get secondsLeft() { return Math.ceil((MAX - tape.length) / 60); },

      start() { tape = []; recording = true; at = 0; },
      stop() { recording = false; at = 0; },

      // While recording, every frame: the dummy's input (from you). Stops by itself when full.
      record(input, facing) {
        if (!recording) return;
        tape.push(turned(input, facing));
        if (tape.length >= MAX) this.stop();
      },

      // Playing back, every frame: the dummy's next input.
      next(facing) {
        if (!tape.length) return AR.NO_INPUT;
        const i = at++ % (tape.length + GAP);
        return i < tape.length ? turned(tape[i], facing) : AR.NO_INPUT;
      },
    };
  };
})(window.AR = window.AR || {});

// ---- js/training/training-play.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The Training mode of the fight screen (see js/scenes/fight.js): practise on
// a dummy, under the practice rules (js/training/practice.js: nobody is
// knocked out, the clock stands still, health refills). The pause menu sets
// what the dummy does (stand, block, jump, punch over and over, fight back like
// a Normal CPU, or play back what you recorded: js/training/dummy-recorder.js),
// can keep your ultimate meter full, and shows or hides the input display
// (js/training/input-log.js) and frame data (js/training/frame-meter.js).
(function (AR) {
  'use strict';

  const { METER_MAX } = AR.config;
  const JUMP_EVERY = 70;   // the jumping dummy hops this often (frames)
  const HOLD_BLOCK = Object.freeze({ held: Object.freeze({ block: true }), pressed: Object.freeze({}) });
  const HOP = Object.freeze({ held: Object.freeze({ jump: true }), pressed: Object.freeze({ jump: true }) });
  const JAB = Object.freeze({ held: Object.freeze({ light: true }), pressed: Object.freeze({ light: true }) });
  const JAB_EVERY = 45;    // the punching dummy jabs this often: hit it as it starts for a counter hit
  const LOG_AT = Object.freeze({ x: 30, y: 200 }); // the input display, down the left side

  AR.DUMMY_ACTIONS = Object.freeze([
    Object.freeze({ id: 'stand', name: 'Stand' }),
    Object.freeze({ id: 'block', name: 'Block' }),
    Object.freeze({ id: 'jump', name: 'Jump' }),
    Object.freeze({ id: 'punch', name: 'Punch' }),
    Object.freeze({ id: 'fight', name: 'Fight back' }),
    Object.freeze({ id: 'replay', name: 'Your recording' }), // (only once something is recorded)
  ]);

  AR.createTrainingPlay = function (director, match, picks) {
    // Kept for this visit (in director.env), so "Change animals" keeps the same set-up.
    const options = director.env.training
      || (director.env.training = { dummy: 'stand', fullMeter: false, tools: true, recorder: AR.createDummyRecorder() });
    const { recorder } = options;
    const log = AR.createInputLog();
    const [me, dummy] = match.fighters;
    const cpu = AR.createController(AR.createCpu({ self: dummy, foe: me, battle: match.battle, level: 'normal', rand: director.env.rand }));
    const practice = AR.createPractice(match);
    const meter = AR.createFrameMeter(me, dummy);

    const actionName = () => AR.DUMMY_ACTIONS.find((a) => a.id === options.dummy).name;
    const cycle = () => {
      const ids = AR.DUMMY_ACTIONS.map((a) => a.id).filter((id) => id !== 'replay' || recorder.has);
      options.dummy = ids[(ids.indexOf(options.dummy) + 1) % ids.length];
    };

    function dummyInput(frame) {
      if (match.phase !== 'fight') return AR.NO_INPUT;
      if (options.dummy === 'block') return HOLD_BLOCK;
      if (options.dummy === 'jump') return frame % JUMP_EVERY === 0 ? HOP : AR.NO_INPUT;
      if (options.dummy === 'punch') return frame % JAB_EVERY === 0 ? JAB : AR.NO_INPUT;
      if (options.dummy === 'replay') return recorder.next(dummy.facing);
      if (options.dummy === 'fight') return cpu.poll();
      return AR.NO_INPUT;
    }

    let frames = 0;
    return {
      me: 0,
      get pauseItems() {
        return [{ id: 'resume', label: 'Resume' },
          { id: 'dummy', label: `Dummy: ${actionName()}` },
          { id: 'record', label: recorder.recording ? 'Stop recording' : 'Record the dummy (10 s)' },
          { id: 'meter', label: `Ultimate meter: ${options.fullMeter ? 'Always full' : 'Normal'}` },
          { id: 'tools', label: `Inputs & frame data: ${options.tools ? 'On' : 'Off'}` },
          { id: 'select', label: 'Change animals' },
          { id: 'title', label: 'Title screen' }];
      },
      pauseStops: true,
      keys: [true, false],
      tags: ['', '(DUMMY)'],
      note: 'Training: Esc for options.  Knocked down? Jump springs up, hold away rolls.',
      // A training option was chosen in the pause menu: true if it was one of ours.
      choose(id) {
        if (id === 'dummy') cycle();
        else if (id === 'meter') options.fullMeter = !options.fullMeter;
        else if (id === 'tools') options.tools = !options.tools;
        else if (id === 'record') {
          if (!recorder.recording) { recorder.start(); return 'close'; } // straight back to the fight, to record
          recorder.stop();
          if (recorder.has) options.dummy = 'replay';
        } else return false;
        return true;
      },
      frame(inputs) {
        // Recording: you play the dummy; your own fighter stands still.
        if (recorder.recording && match.phase === 'fight') {
          recorder.record(inputs[0], dummy.facing);
          if (!recorder.recording && recorder.has) options.dummy = 'replay'; // full: play it back
          return [AR.NO_INPUT, inputs[0]];
        }
        if (match.phase === 'fight') log.add(inputs[0]);
        return [inputs[0], dummyInput(frames++)];
      },
      // Every frame: the practice rules, and top up the meter if asked.
      played() {
        if (match.phase !== 'fight') return;
        practice.played();
        meter.tick();
        if (options.fullMeter && me.state !== 'special') me.meter = METER_MAX;
      },
      // A line under the timer: what the dummy does and the last hit's damage.
      info: () => (recorder.recording ? `RECORDING: you are the dummy   ${recorder.secondsLeft}s left   (Esc to stop)`
        : `TRAINING   Dummy: ${actionName()}${practice.lastHit === null ? '' : `   Last hit: ${practice.lastHit}`}`),
      // The input display and the last move's frame data.
      drawOver(ctx) {
        if (!options.tools || recorder.recording) return;
        log.draw(ctx, LOG_AT.x, LOG_AT.y);
        const [text, fill] = AR.frameMeterText(meter.last);
        AR.draw.text(ctx, text, AR.config.WIDTH / 2, 152, { size: 18, fill });
      },
      problem: () => null,
      waiting: () => false,
      toSelect: () => director.go('select', { picks }),
      leave: () => director.go('title'),
    };
  };
})(window.AR = window.AR || {});

// ---- js/tutorial/lessons.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The lessons of How to play, in order: pure data. Each lesson:
//   title - its name on the lesson panel
//   say   - (k, touch) -> one or two lines to show. k(action) names the control
//           as the player sees it: a key ('F'), or a touch button ('PUNCH').
//   stat, goal - done once the player has done `stat` `goal` times (see the
//           counts in js/tutorial/tutorial-play.js); walked is in pixels
//   dummy - 'attack': the dummy walks up and punches (else it stands still)
//   fullMeter - the ultimate meter is kept full for this lesson
//   final - the last lesson: punch to go and pick animals
(function (AR) {
  'use strict';

  const lesson = (l) => Object.freeze(l);

  // The player is a fusion, so both specials can be tried: the Lion with the Chicken fused in.
  AR.TUTORIAL_PICKS = Object.freeze([
    Object.freeze({ base: 'lion', extra: 'chicken', skin: 'classic' }),
    Object.freeze({ base: 'pig', extra: null, skin: 'classic' }),
  ]);

  AR.LESSONS = Object.freeze([
    lesson({
      title: 'Move', stat: 'walked', goal: 300,
      say: (k, touch) => [touch ? 'Push the stick left and right to walk.' : `Walk with ${k('left')} and ${k('right')} (or the arrow keys).`],
    }),
    lesson({
      title: 'Dash', stat: 'dashes', goal: 2,
      say: (k, touch) => (touch ? ['Flick the stick the same way twice, quickly, to dash.']
        : [`Tap ${k('right')} twice, quickly, to dash.`, `${k('left')} twice dashes back, away from danger.`]),
    }),
    lesson({
      title: 'Jump', stat: 'jumps', goal: 2,
      say: (k, touch) => [touch ? 'Tap JUMP to jump.' : `Press ${k('jump')} (or W) to jump.`, 'In the air, press it again if you can double jump.'],
    }),
    lesson({
      title: 'Platforms', stat: 'platforms', goal: 1,
      say: () => ['Jump up onto a floating platform.', 'You jump up through it from below, and land on top.'],
    }),
    lesson({
      title: 'Drop down', stat: 'drops', goal: 1,
      say: (k, touch) => [touch ? 'On a platform, pull the stick down twice, quickly, to drop through it.'
        : `On a platform, tap ${k('down')} twice, quickly, to drop through it.`, 'Or just walk off the end.'],
    }),
    lesson({
      title: 'Punch', stat: 'punches', goal: 3,
      say: (k) => [`Walk up to the dummy and punch it with ${k('light')}.`, 'Punches are quick.'],
    }),
    lesson({
      title: 'Kick', stat: 'kicks', goal: 2,
      say: (k) => [`Kick with ${k('heavy')}.`, 'Slower than a punch, but it hits harder and reaches farther.'],
    }),
    lesson({
      title: 'High and low', stat: 'aimed', goal: 2,
      say: (k, touch) => [touch ? 'Hold the stick up or down as you punch or kick.' : `Hold ${k('up')} or ${k('down')} as you punch or kick.`,
        'Up: uppercut or high kick. Down: crouch and hit low.'],
    }),
    lesson({
      title: 'Block', stat: 'blocks', goal: 3, dummy: 'attack',
      say: (k, touch) => ['The dummy fights back now!',
        touch ? 'Hold BLOCK to block its punches.' : `Hold ${k('block')} (or S) to block its punches.`],
    }),
    lesson({
      title: 'Special move', stat: 'special1', goal: 1,
      say: (k) => [`Press ${k('special1')} for your special move.`, 'Specials need a moment to recharge after each use.'],
    }),
    lesson({
      title: 'Fusion', stat: 'special2', goal: 1,
      say: (k) => ['You are a FUSION: a Lion with a Chicken fused in.',
        `So you have the Chicken's special too: press ${k('special2')}.`],
    }),
    lesson({
      title: 'Ultimate', stat: 'ultimates', goal: 1, fullMeter: true,
      say: (k) => ['Landing hits fills your ultimate meter (under your health).', `It is full now: press ${k('ultimate')}!`],
    }),
    lesson({
      title: 'Your turn', final: true,
      say: (k) => ['Pick a BODY animal, then a second animal to fuse in.', `Press ${k('light')} to choose your own fusion!`],
    }),
  ]);
})(window.AR = window.AR || {});

// ---- js/tutorial/tutorial-play.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The How to play mode of the fight screen (see js/scenes/fight.js): a guided
// first fight against a dummy, one lesson at a time (js/tutorial/lessons.js).
// Each lesson counts what the player really does (walking, dashing, blocking,
// specials...) and moves on once it's done. Practice rules apply: nobody is
// knocked out (js/training/practice.js). The last lesson goes on to pick
// animals, and makes vs CPU the title screen's mode from then on.
(function (AR) {
  'use strict';

  const { METER_MAX, WIDTH: W } = AR.config;
  const D = AR.draw;
  const NICE_FRAMES = 50;   // "NICE!" shows this long before the next lesson
  const PUNCH_REACH = 110;  // the attacking dummy walks up to here...
  const PUNCH_EVERY = 50;   // ...and punches this often (frames)
  const PANEL = Object.freeze({ x: W / 2 - 340, y: 172, w: 680, h: 118 });

  const press = (b) => Object.freeze({ held: Object.freeze({ [b]: true }), pressed: Object.freeze({ [b]: true }) });
  const PUNCH = press('light');
  const WALK = Object.freeze({ [-1]: { held: { left: true }, pressed: {} }, 1: { held: { right: true }, pressed: {} } });

  // What the player has done in this lesson.
  const fresh = () => ({ walked: 0, dashes: 0, jumps: 0, platforms: 0, drops: 0, punches: 0, kicks: 0, aimed: 0, blocks: 0,
    special1: 0, special2: 0, ultimates: 0 });

  AR.createTutorialPlay = function (director, match) {
    const practice = AR.createPractice(match);
    const [me, dummy] = match.fighters;
    let step = 0;
    let counts = fresh();
    let nice = 0;  // frames of "NICE!" left
    let frame = 0;
    const now = () => ({ state: me.state, x: me.x, dummyHp: dummy.hp, platform: me.grounded ? me.platform : null });
    let was = now();

    const lesson = () => AR.LESSONS[step];
    const touch = () => Boolean(director.env.touch?.active);
    const k = (action) => AR.controlLabel(action, touch());
    const done = () => lesson().goal !== undefined && counts[lesson().stat] >= lesson().goal;

    function next() {
      if (step >= AR.LESSONS.length - 1) return;
      step++;
      counts = fresh();
      nice = 0;
    }

    // The end: pick your own animals, and play vs CPU from now on.
    function finish() {
      director.env.settings.mode = 'cpu';
      director.go('select');
    }

    // Counts what the player did this frame.
    function count() {
      const entered = me.state !== was.state ? me.state : null;
      if (me.state === 'walk') counts.walked += Math.abs(me.x - was.x);
      if (entered === 'dash') counts.dashes++;
      if (entered === 'air' && me.vy < 0) counts.jumps++;
      if (me.grounded && me.platform != null && was.platform == null) counts.platforms++; // landed on one
      if (was.platform != null && me.drop > 0) counts.drops++; // dropped through it on purpose
      if (entered === 'blockstun') counts.blocks++;
      if (entered === 'special') {
        const skill = me.action.skill;
        if (me.action.armor) counts.ultimates++; // ultimates can't be knocked out of
        else if (skill === AR.SPECIALS[me.skills.special1]) counts.special1++;
        else if (skill === AR.SPECIALS[me.skills.special2]) counts.special2++;
      }
      if (dummy.hp < was.dummyHp && me.state === 'attack') {
        counts[me.attack.move.kind === 'punch' ? 'punches' : 'kicks']++;
        if (me.attack.move.aim !== 'mid') counts.aimed++; // an uppercut, high kick, crouch jab or sweep
      }
    }

    // The dummy stands still, except in the Block lesson: it walks up and punches.
    function dummyInput() {
      if (match.phase !== 'fight' || lesson().dummy !== 'attack') return AR.NO_INPUT;
      const gap = me.x - dummy.x;
      if (Math.abs(gap) > PUNCH_REACH) return WALK[Math.sign(gap)];
      return frame % PUNCH_EVERY === 0 ? PUNCH : AR.NO_INPUT;
    }

    return {
      me: 0,
      get lesson() { return step; },
      get pauseItems() {
        const skip = lesson().final ? [] : [{ id: 'skip', label: `Skip lesson (${step + 1}/${AR.LESSONS.length})` }];
        return [{ id: 'resume', label: 'Resume' }, ...skip, { id: 'title', label: 'Title screen' }];
      },
      pauseStops: true,
      keys: [true, false],
      tags: ['', '(DUMMY)'],
      note: 'How to play: Esc for the menu',
      choose(id) {
        if (id !== 'skip') return false;
        next();
        return true;
      },
      frame(inputs) {
        frame++;
        if (lesson().final && inputs[0].pressed.light) { finish(); return null; }
        return [inputs[0], dummyInput()];
      },
      played() {
        if (match.phase !== 'fight') return;
        if (nice && --nice === 0) next();
        else if (!nice) {
          count();
          if (done()) { nice = NICE_FRAMES; director.emit('menuPick'); }
        }
        if (lesson().fullMeter && !counts.ultimates && me.state !== 'special') me.meter = METER_MAX;
        practice.played();
        was = now();
      },
      // The lesson panel under the timer: what to do, and how far along.
      drawOver(ctx) {
        if (match.phase !== 'fight') return;
        const l = lesson();
        const { x, y, w, h } = PANEL;
        D.panel(ctx, x, y, w, h);
        D.text(ctx, `HOW TO PLAY  ${step + 1}/${AR.LESSONS.length}:  ${l.title}`, W / 2, y + 28, { size: 18, fill: '#5ad8ff' });
        l.say(k, touch()).forEach((line, i) => D.text(ctx, line, W / 2, y + 60 + i * 26, { size: 20 }));
        if (nice) D.text(ctx, 'NICE!', x + w - 70, y + 30, { size: 26, fill: '#ffd23c' });
        else if (l.goal) D.bar(ctx, x + 40, y + h - 16, w - 80, 8, Math.min(1, counts[l.stat] / l.goal), { fill: '#ffd23c' });
      },
      problem: () => null,
      waiting: () => false,
      toSelect: finish,
      leave: () => director.go('title'),
    };
  };
})(window.AR = window.AR || {});

// ---- js/net/protocol.js ----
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
  // 13: rollback: the friend's buttons are guessed and corrected instead of
  //    waited for (older games cannot join).
  const VERSION = 13;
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

// ---- js/net/room-codes.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Room codes, and the names the rooms go by in PeerJS's "phone book"
// (js/net/transport.js). A code is 5 characters with no look-alikes (no 0/O,
// no 1/I), like K7QX2, made with the browser's secure random numbers.
//   private room:  anirumble-vN-room-K7QX2     (a new host after a migration: ...-K7QX2-1)
//   quick play:    anirumble-vN-arena-1 ... -arena-5
//   a guest:       anirumble-vN-p-<random>   (a throwaway name: nothing about the player)
// The game version is in every name, so different versions never meet.
(function (AR) {
  'use strict';

  const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const GUEST_ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789';
  const LENGTH = 5;
  const CODE_RE = new RegExp(`^[${ALPHABET}]{${LENGTH}}$`);
  const prefix = () => `anirumble-v${AR.net.VERSION}`;

  // A secure random whole number from 0 to n - 1.
  function secureInt(n) {
    const buf = new Uint32Array(1);
    window.crypto.getRandomValues(buf);
    return buf[0] % n;
  }

  const pick = (alphabet, length, randInt) => Array.from({ length }, () => alphabet[randInt(alphabet.length)]).join('');

  AR.ROOM_CODES = Object.freeze({
    ALPHABET,
    LENGTH,
    QUICK_ARENAS: 5,   // quick play arenas 1 to 5
    MAX_GEN: 3,        // a room can move to a new host this many times (generations 0, 1, 2)

    make: (randInt = secureInt) => pick(ALPHABET, LENGTH, randInt),

    // Tidies what someone typed (" k7qx2" -> "K7QX2"); null if it can't be a code.
    normalize(raw) {
      const code = String(raw ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      return CODE_RE.test(code) ? code : null;
    },

    roomId: (code, gen = 0) => `${prefix()}-room-${code}${gen ? `-${gen}` : ''}`,
    arenaId: (n) => `${prefix()}-arena-${n}`,
    guestId: (randInt = secureInt) => `${prefix()}-p-${pick(GUEST_ALPHABET, 14, randInt)}`,

    // The link that opens the game straight into joining this room.
    joinLink: (code, place) => `${place.origin}${place.pathname}#join=${code}`,
    // The code in a "#join=K7QX2" link, or null.
    fromHash(hash) {
      const m = /^#join=([A-Za-z0-9]{1,10})$/.exec(String(hash ?? ''));
      return m ? AR.ROOM_CODES.normalize(m[1]) : null;
    },
  });
})(window.AR = window.AR || {});

// ---- js/net/transport.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The ONLY file that talks to the internet, and only once a player goes online.
// PeerJS's free public server (0.peerjs.com) is a "phone book": a browser
// registers under a name (js/net/room-codes.js) and others ask to be put
// through to that name. Once introduced, the two browsers talk directly
// (WebRTC): the game data never goes through that server.
// PeerJS (js/vendor/peerjs/, MIT licence) is loaded from this site only when needed.
//
// Privacy: the PeerJS server sees each player's IP address and room name, and
// the two players' browsers can see each other's public IP address. The lobby
// asks players to agree to this first. Only STUN servers are used (they tell a
// browser its own public address); no relay server.
//
//   host(id)          -> { onGuest(link), close() }   register as a room; guests arrive as links
//   join(hostId, myId) -> link                         connect to a room
//   link: { listen({ message(text), close() }), send(text), close() }
// Errors carry a `kind`: 'taken' (name in use), 'unavailable' (nobody has that
// name), 'blocked' (no direct connection formed), 'network' or 'other'.
(function (AR) {
  'use strict';

  const SERVER = Object.freeze({ host: '0.peerjs.com', port: 443, path: '/', secure: true });
  AR.ICE_SERVERS = Object.freeze([
    Object.freeze({ urls: 'stun:stun.l.google.com:19302' }),
    Object.freeze({ urls: 'stun:stun.cloudflare.com:3478' }),
  ]);
  const LIBRARY = 'js/vendor/peerjs/peerjs.min.js';
  const SERVER_TIMEOUT = 12000; // ms to reach the phone book
  const JOIN_TIMEOUT = 25000;   // ms for the direct connection (slow on mobile data)
  const EARLY_LIMIT = 200;      // messages kept before anyone listens

  const KIND = Object.freeze({ 'unavailable-id': 'taken', 'peer-unavailable': 'unavailable', network: 'network',
    'server-error': 'network', 'socket-error': 'network', 'socket-closed': 'network', 'browser-incompatible': 'unsupported' });
  const fail = (kind, message) => Object.assign(new Error(message), { kind });
  const SAYS = Object.freeze({
    taken: 'That room name is already in use.',
    unavailable: 'Nobody is in that room.',
    network: 'Could not reach the online service. Check your connection and try again.',
    unsupported: 'This browser cannot play online. Try an up-to-date Chrome, Edge, Firefox or Safari.',
    other: 'Online play hit a problem. Please try again.',
  });
  // A PeerJS error as one of ours, in plain words.
  const failFrom = (err) => {
    const kind = KIND[err?.type] || 'other';
    return fail(kind, SAYS[kind]);
  };

  let loading = null;
  function loadPeerJs() {
    if (window.Peer) return Promise.resolve(window.Peer);
    loading ||= new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = LIBRARY;
      s.addEventListener('load', () => (window.Peer ? resolve(window.Peer) : reject(fail('other', 'Online play could not start.'))));
      s.addEventListener('error', () => { loading = null; reject(fail('network', 'Online play could not load. Check your connection.')); });
      document.head.append(s);
    });
    return loading;
  }

  // Registers this browser in the phone book under `id`.
  async function openPeer(id) {
    if (typeof window.RTCPeerConnection !== 'function') throw fail('unsupported', SAYS.unsupported);
    const Peer = await loadPeerJs();
    return new Promise((resolve, reject) => {
      const peer = new Peer(id, { ...SERVER, config: { iceServers: AR.ICE_SERVERS.map((s) => ({ ...s })) }, debug: 0 });
      const timer = setTimeout(() => { peer.destroy(); reject(fail('network', SAYS.network)); }, SERVER_TIMEOUT);
      peer.once('open', () => { clearTimeout(timer); resolve(peer); });
      peer.once('error', (err) => { clearTimeout(timer); peer.destroy(); reject(failFrom(err)); });
    });
  }

  // One open connection to the other player, text only. ownsPeer: closing it
  // also leaves the phone book (a guest's throwaway name).
  function makeLink(conn, peer, ownsPeer) {
    let handlers = null;
    const early = [];
    let ended = false;
    const end = () => {
      if (ended) return;
      ended = true;
      try { conn.close(); } catch { /* already closed */ }
      if (ownsPeer) peer.destroy();
      handlers?.close();
    };
    conn.on('data', (data) => {
      if (typeof data !== 'string' || ended) return;
      if (handlers) handlers.message(data);
      else if (early.length < EARLY_LIMIT) early.push(data);
    });
    conn.on('close', end);
    conn.on('error', end);
    return {
      listen(h) {
        handlers = h;
        for (const text of early.splice(0)) h.message(text);
        if (ended) h.close();
      },
      send(text) { if (!ended && conn.open) conn.send(text); },
      close: end,
    };
  }

  AR.transport = Object.freeze({
    async host(id) {
      const peer = await openPeer(id);
      let closed = false;
      const room = {
        onGuest: null,
        close() { closed = true; peer.destroy(); },
      };
      peer.on('connection', (conn) => {
        if (closed) { conn.close(); return; }
        conn.on('open', () => (closed || !room.onGuest ? conn.close() : room.onGuest(makeLink(conn, peer, false))));
      });
      // Lost the line to the phone book: keep playing, and register again for new guests.
      peer.on('disconnected', () => { if (!closed && !peer.destroyed) peer.reconnect(); });
      peer.on('error', () => {});
      return room;
    },

    async join(hostId, myId) {
      const peer = await openPeer(myId);
      return new Promise((resolve, reject) => {
        const conn = peer.connect(hostId, { serialization: 'raw', reliable: true });
        let open = false;
        const give = (err) => {
          if (open) return;
          open = true; // settled
          clearTimeout(timer);
          peer.destroy();
          reject(err);
        };
        // The room answered but no direct connection formed in time (or the browser gave up).
        const timer = setTimeout(() => give(fail('blocked', 'No direct connection.')), JOIN_TIMEOUT);
        conn.on('iceStateChanged', (state) => { if (state === 'failed') give(fail('blocked', 'No direct connection.')); });
        peer.on('error', (err) => give(failFrom(err)));
        conn.on('open', () => {
          if (open) return;
          open = true;
          clearTimeout(timer);
          resolve(makeLink(conn, peer, true));
        });
      });
    },
  });
})(window.AR = window.AR || {});

// ---- js/net/rooms.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Online rooms on top of the phone book (js/net/transport.js):
//   create(transport)        a private room with a fresh code (a new code if it's taken)
//   join(transport, code)    the private room with that code; if its host moved,
//                            the newest host (generation 1, 2) is found too
//   quick(transport, from)   quick play: join arena 1 (or `from`); nobody hosting
//                            it: become its host; busy: try the next one
//   takeOver(transport, room) the host left a private room: the guest hosts it
//                            next (same code, next generation), so the friend can rejoin
// A room is for two players. Its host takes the first guest; anyone else who
// comes while they play is told the room is full. A room outlives the screens
// it's used on, so it's kept on the session (session.room).
(function (AR) {
  'use strict';

  const C = AR.ROOM_CODES;
  const NEW_CODE_TRIES = 5;
  const FULL_GOODBYE_MS = 300; // let the "full" message go before hanging up

  const fail = (kind, message) => Object.assign(new Error(message), { kind });

  // fields: { kind: 'private' | 'quick', code, arena, gen, role, hosting }
  function makeRoom(fields) {
    const room = { session: null, guests: [], closed: false, ...fields };
    room.busy = () => Boolean(room.session && room.session.status !== 'closed');
    // A guest waiting to start a session with (host only), or null.
    room.nextGuest = () => (room.busy() ? null : room.guests.shift() || null);
    room.close = () => {
      if (room.closed) return;
      room.closed = true;
      for (const link of room.guests.splice(0)) link.close();
      room.hosting?.close();
    };
    return room;
  }

  async function hostAs(transport, id, fields) {
    const hosting = await transport.host(id);
    const room = makeRoom({ ...fields, role: 'host', hosting });
    hosting.onGuest = (link) => {
      if (room.closed || room.busy() || room.guests.length) {
        link.send(AR.net.format('full'));
        setTimeout(link.close, FULL_GOODBYE_MS);
        return;
      }
      room.guests.push(link);
      room.onGuestWaiting?.(); // so the screen can answer at once (even while its page is in the background)
    };
    return room;
  }

  // The other player's link in a room as its guest.
  const asGuest = (link, fields) => ({ room: makeRoom({ ...fields, role: 'guest' }), link });

  AR.rooms = Object.freeze({
    async create(transport, randInt) {
      for (let i = 0; i < NEW_CODE_TRIES; i++) {
        const code = C.make(randInt);
        try {
          return await hostAs(transport, C.roomId(code), { kind: 'private', code, gen: 0 });
        } catch (e) {
          if (e.kind !== 'taken') throw e;
        }
      }
      throw fail('other', 'Could not make a room code. Please try again.');
    },

    // Returns { room, link }.
    async join(transport, code, randInt) {
      for (let gen = 0; gen < C.MAX_GEN; gen++) {
        try {
          return asGuest(await transport.join(C.roomId(code, gen), C.guestId(randInt)), { kind: 'private', code, gen });
        } catch (e) {
          if (e.kind !== 'unavailable') throw e;
        }
      }
      throw fail('unavailable', `No room ${code} was found. Check the code with your friend.`);
    },

    // Returns { room, link } (joined an arena) or { room } (hosting one, waiting for a guest).
    async quick(transport, from = 1, randInt) {
      let blocked = null;
      for (let arena = from; arena <= C.QUICK_ARENAS; arena++) {
        const id = C.arenaId(arena);
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            return asGuest(await transport.join(id, C.guestId(randInt)), { kind: 'quick', arena, gen: 0 });
          } catch (e) {
            if (e.kind === 'blocked') { blocked = e; break; } // there but unreachable: try the next arena
            if (e.kind !== 'unavailable') throw e; // no service, or this browser can't: say so
          }
          try {
            return { room: await hostAs(transport, id, { kind: 'quick', arena, gen: 0 }) };
          } catch (e) {
            if (e.kind !== 'taken') throw e; // someone became its host first: join them instead
          }
        }
      }
      // Unreachable arenas and nowhere to host: most likely this network blocks direct connections.
      throw blocked || fail('busy', 'Every quick play arena is busy. Try again soon, or make a private room.');
    },

    async takeOver(transport, room) {
      for (let gen = room.gen + 1; gen < C.MAX_GEN; gen++) {
        try {
          return await hostAs(transport, C.roomId(room.code, gen), { kind: 'private', code: room.code, gen });
        } catch (e) {
          if (e.kind !== 'taken') throw e;
        }
      }
      throw fail('other', 'The room has closed.');
    },
  });
})(window.AR = window.AR || {});

// ---- js/net/session.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Two players' games talking, on top of a link (js/net/transport.js):
//   - checks both games are the same version (hello)
//   - measures the connection's delay (ping / pong), for the input delay
//   - checks every incoming message (AR.net.parse) and queues the good ones
// The host is player 1 (left), the guest is player 2 (right).
// status: 'waiting' -> 'ready' (connected, same version) -> 'closed'
// room: the room it's in (js/net/rooms.js), kept for after the friend leaves.
(function (AR) {
  'use strict';

  const MAX_QUEUED = 3000;   // messages waiting for a screen to take them
  const PING_EVERY = 30;     // frames
  const MAX_BAD = 100;       // this many broken messages: something is wrong, hang up
  const HELLO_FRAMES = 60 * 30; // no hello in 30 s: the other game isn't answering (a phone may be slow to wake)

  // role: 'host' or 'guest'. link: the open connection. now is swappable for tests.
  AR.createSession = function ({ role, link, room = null, now = () => performance.now() }) {
    const queue = [];
    let bad = 0;
    let frames = 0;
    let unanswered = 0;

    const s = {
      role,
      me: role === 'host' ? 0 : 1,
      status: 'waiting',
      rtt: null,        // round trip in ms, once measured
      reason: '',       // why the connection closed, for the player
      full: false,      // the room was already full
      leftBehind: false, // closed by the other side (they left, or the line dropped), not by us
      room,
      link,
      send: (t, data) => link.send(AR.net.format(t, data)),
    };

    function close(reason) {
      if (s.status === 'closed') return;
      s.reason = s.reason || reason;
      s.status = 'closed';
      link.close();
    }

    function receive(text) {
      const msg = AR.net.parse(text);
      if (!msg) {
        if (++bad > MAX_BAD) close('The connection sent bad data.');
        return;
      }
      if (msg.t === 'hello') { if (s.status === 'waiting') s.status = 'ready'; return; }
      if (msg.t === 'ping') return s.send('pong', { n: msg.n });
      if (msg.t === 'pong') {
        const rtt = Math.max(0, now() - msg.n);
        s.rtt = s.rtt === null ? rtt : s.rtt * 0.8 + rtt * 0.2;
        return;
      }
      if (msg.t === 'bye') { s.leftBehind = true; return close('Your friend left the room.'); }
      if (msg.t === 'full') {
        s.full = true;
        return close('That room is full: two players are already in it.');
      }
      queue.push(msg);
      if (queue.length > MAX_QUEUED) queue.shift();
    }

    link.listen({
      message: (text) => {
        // A hello from a different version fails the check: explain instead of ignoring.
        if (s.status === 'waiting' && /"t":"hello"/.test(text) && !AR.net.parse(text)) {
          return close('Your friend has a different version of AniRumble. Both refresh the page and try again.');
        }
        receive(text);
      },
      close: () => { if (s.status !== 'closed') s.leftBehind = true; close('The connection was lost.'); },
    });
    s.send('hello', { v: AR.net.VERSION });

    // Once per frame: keep measuring the delay, and give up on a game that never answers.
    s.tick = () => {
      if (s.status === 'waiting' && ++unanswered > HELLO_FRAMES) close('The other game did not answer.');
      if (s.status === 'ready' && frames++ % PING_EVERY === 0) s.send('ping', { n: Math.floor(now()) });
    };

    // Take (and remove) the queued messages that pass `wanted(msg)`, oldest first.
    // The rest stay queued for the screen they belong to.
    s.take = (wanted) => {
      const taken = [];
      for (let i = 0; i < queue.length;) {
        if (wanted(queue[i])) taken.push(...queue.splice(i, 1));
        else i++;
      }
      return taken;
    };

    // Leave the room politely.
    s.leave = () => {
      if (s.status === 'ready') s.send('bye');
      close('You left the room.');
    };

    // Leaves for the lobby: returns its args { reason, room }. The room is kept
    // (to wait for the friend, or take it over) only if the other side went
    // away and `keep` allows it; otherwise it is closed here.
    s.handOff = (reason, keep = true) => {
      const kept = keep && s.leftBehind && s.room && !s.room.closed ? s.room : null;
      s.leave();
      if (!kept) s.room?.close();
      return { reason, room: kept };
    };

    return s;
  };
})(window.AR = window.AR || {});

// ---- js/net/snapshot.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Snapshots of a fight, for rollback (js/net/rollback.js): save() copies
// everything the rules use (the match, the battle, both fighters, projectiles,
// the combo counts) and load() puts it back exactly, so the frames after it
// can be played again with the right buttons. Shared definitions (moves,
// skills, anything frozen) are kept as they are, not copied; a fighter
// mentioned inside the state (who holds whom, whose banner) is kept as "fighter
// 0 or 1", so after load() it is the real fighter again.
// Sparks and labels on screen, and sounds, are not part of it: they are only shown.
//   AR.createSnapshots(match) -> { save() -> state, load(state) }
(function (AR) {
  'use strict';

  // Fields that are not state: what the battle and match are made of.
  const BATTLE_PARTS = new Set(['fighters', 'tags', 'events', 'effects', 'combos', 'platforms']);
  const MATCH_PARTS = new Set(['battle', 'fighters']);

  class FighterRef { constructor(i) { this.i = i; } }

  AR.createSnapshots = function (match) {
    const { fighters, battle } = match;

    // A deep copy, with fighters as references and frozen things shared.
    function copy(v, seen) {
      if (v === null || typeof v !== 'object') return v; // numbers, text, functions
      const i = fighters.indexOf(v);
      if (i >= 0) return new FighterRef(i);
      if (Object.isFrozen(v)) return v;
      if (seen.has(v)) return seen.get(v);
      if (Array.isArray(v)) {
        const out = [];
        seen.set(v, out);
        for (const x of v) out.push(copy(x, seen));
        return out;
      }
      const out = {};
      seen.set(v, out);
      for (const k of Object.keys(v)) out[k] = copy(v[k], seen);
      return out;
    }

    // The copy back, references turned into the real fighters (a fresh copy each
    // time, so one snapshot can be loaded again and again).
    function back(v, seen) {
      if (v instanceof FighterRef) return fighters[v.i];
      if (v === null || typeof v !== 'object' || Object.isFrozen(v)) return v;
      if (seen.has(v)) return seen.get(v);
      if (Array.isArray(v)) {
        const out = [];
        seen.set(v, out);
        for (const x of v) out.push(back(x, seen));
        return out;
      }
      const out = {};
      seen.set(v, out);
      for (const k of Object.keys(v)) out[k] = back(v[k], seen);
      return out;
    }

    // The data fields of an object (not its parts or its functions).
    const dataOf = (obj, parts, seen) => Object.fromEntries(Object.keys(obj)
      .filter((k) => !parts.has(k) && typeof obj[k] !== 'function').map((k) => [k, copy(obj[k], seen)]));

    return {
      save() {
        const seen = new Map();
        return {
          match: dataOf(match, MATCH_PARTS, seen),
          battle: dataOf(battle, BATTLE_PARTS, seen),
          fighters: fighters.map((f) => Object.fromEntries(Object.keys(f).map((k) => [k, copy(f[k], seen)]))),
          combos: battle.combos.save(),
        };
      },

      load(state) {
        const seen = new Map();
        Object.assign(match, back(state.match, seen));
        Object.assign(battle, back(state.battle, seen));
        fighters.forEach((f, i) => {
          const saved = state.fighters[i];
          for (const k of Object.keys(f)) if (!(k in saved)) delete f[k]; // fields added since: gone
          for (const k of Object.keys(saved)) f[k] = back(saved[k], seen);
        });
        battle.combos.load(state.combos);
      },
    };
  };
})(window.AR = window.AR || {});

// ---- js/net/rollback.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Rollback for online fights: instead of freezing while the friend's buttons
// are on their way, the game guesses them (the friend keeps doing what they
// were doing) and plays on. When the real buttons arrive and the guess was
// wrong, it goes back to that frame (a snapshot, js/net/snapshot.js), plays
// the frames since again with the right buttons, quietly (no sparks or sounds
// twice), and carries on. Both games end up with exactly the same fight; a
// wrong guess only shows as a small jump. The guessing goes at most
// MAX_GUESS frames ahead (past that it waits), and only during play: rounds
// ending and FINISH IT! wait for the real buttons (sent further ahead then,
// so the wait is short). Every second both games compare a fingerprint of the same settled
// frame; if they ever differ the fight stops ("out of sync").
//   AR.createRollbackFeed({ session, fight, delay, match }) -> { next(held), played(), waiting, outOfSync, rollbacks }
//   AR.rollbackDelay(rttMs) -> frames each player's buttons are sent ahead
//   AR.fightFingerprint(fighters) -> a number both games must agree on
(function (AR) {
  'use strict';

  const MAX_GUESS = 8;     // frames played on a guess at most, before waiting
  const MAX_AHEAD = 600;   // buttons claimed for frames this far ahead are ignored (bad data)
  const CHECK_EVERY = 60;  // frames between fingerprint checks
  const WAIT_NOTICE = 20;  // frames of waiting before telling the player
  const GUESSING_PHASES = new Set(['intro', 'fight']);
  AR.ROLLBACK = Object.freeze({ MAX_GUESS, CHECK_EVERY });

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

  // A little delay still helps: fewer wrong guesses. Half the one-way lag, 1 to 3 frames.
  AR.rollbackDelay = (rttMs) => AR.math.clamp(Math.ceil(rttMs / 2 / (1000 / 60) / 2), 1, 3);

  // Buttons newly down: held now, not held the frame before.
  const pressedFrom = (held, before) => Object.fromEntries(AR.BUTTONS.map((b) => [b, Boolean(held[b] && !before[b])]));

  AR.createRollbackFeed = function ({ session, fight, delay, match }) {
    const me = session.me;
    const them = 1 - me;
    const snaps = AR.createSnapshots(match);
    const held = [new Map(), new Map()]; // per player: frame -> buttons (bits) known for sure
    // frame -> the friend's buttons it was played with, [the frame before, this frame]
    // (both count: a button down now and not before is a press). Maybe guesses.
    const used = new Map();
    const saved = new Map();  // frame -> the fight just before it
    const ours = new Map();   // frame -> our fingerprint, theirs -> theirs
    const theirs = new Map();
    let frame = 0;            // the next frame to play
    let nextOwn = delay;      // the next frame our buttons are for
    let settled = delay - 1;  // every frame up to here has the friend's real buttons
    let back = null;          // the earliest frame played on a wrong guess
    let checked = 0;          // fingerprints sent up to here
    let waited = 0;
    let outOfSync = false;
    let rollbacks = 0;
    for (let f = 0; f < delay; f++) { held[0].set(f, 0); held[1].set(f, 0); } // nobody presses anything at first

    // The friend's buttons at frame f: known, or guessed (the same as the last known).
    const theirsAt = (f) => (held[them].has(f) ? held[them].get(f) : held[them].get(settled) ?? 0);
    const bitsAt = (p, f) => (f < 0 ? 0 : p === me ? held[me].get(f) ?? 0 : theirsAt(f));

    // Both players' inputs for frame f, noting the friend's buttons they came from.
    function inputsAt(f) {
      used.set(f, [bitsAt(them, f - 1), bitsAt(them, f)]);
      return [0, 1].map((p) => {
        const now = AR.net.fromBits(bitsAt(p, f));
        return { held: now, pressed: pressedFrom(now, AR.net.fromBits(bitsAt(p, f - 1))) };
      });
    }

    function compare(f) {
      if (!ours.has(f) || !theirs.has(f)) return;
      if (ours.get(f) !== theirs.get(f)) outOfSync = true;
      ours.delete(f);
      theirs.delete(f);
    }

    // The friend's messages for this fight (leftovers from earlier fights are thrown away).
    function receive() {
      for (const m of session.take((msg) => (msg.t === 'in' || msg.t === 'sum') && msg.s <= fight)) {
        if (m.s !== fight) continue;
        if (m.t === 'sum') { theirs.set(m.f, m.h); compare(m.f); continue; }
        if (m.f < 0 || m.f >= frame + MAX_AHEAD || held[them].has(m.f)) continue;
        held[them].set(m.f, m.b);
        // Frames played on a wrong guess: this one, and the next (its presses).
        for (const [f, i] of [[m.f, 1], [m.f + 1, 0]]) {
          if (used.has(f) && used.get(f)[i] !== m.b) back = back === null ? f : Math.min(back, f);
        }
      }
      while (held[them].has(settled + 1)) settled++;
    }

    // Back to the first wrongly guessed frame, and play up to now again, quietly.
    function rollBack() {
      const from = back;
      back = null;
      if (from === null || from >= frame) return;
      rollbacks++;
      snaps.load(saved.get(from));
      const { events, effects } = match.battle;
      events.quiet = true;
      effects.quiet = true;
      try {
        for (let f = from; f < frame; f++) {
          if (f > from) saved.set(f, snaps.save());
          match.update(inputsAt(f));
        }
      } finally {
        events.quiet = false;
        effects.quiet = false;
      }
    }

    // Fingerprints of settled frames (the same frames on both games), then forget what is no longer needed.
    function settle() {
      for (let f = checked + CHECK_EVERY; f <= Math.min(settled + 1, frame - 1); f += CHECK_EVERY) {
        if (!saved.has(f)) break;
        const h = AR.fightFingerprint(saved.get(f).fighters);
        ours.set(f, h);
        session.send('sum', { s: fight, f, h });
        compare(f);
        checked = f;
      }
      const keep = Math.min(settled, checked); // (a snapshot is kept until its fingerprint is sent)
      for (const map of [saved, used]) for (const f of map.keys()) if (f < keep) map.delete(f);
      for (const map of held) for (const f of map.keys()) if (f < keep - 1) map.delete(f);
    }

    return {
      get waiting() { return waited > WAIT_NOTICE; },
      get outOfSync() { return outOfSync; },
      get rollbacks() { return rollbacks; },
      get frame() { return frame; },

      // localHeld: this player's buttons right now. Returns both players'
      // inputs for the next frame, or null while waiting for the friend.
      next(localHeld) {
        receive();
        // Our buttons, sent `delay` frames ahead. While not guessing (a round
        // ending) they go further ahead, so the friend already has them and
        // neither game crawls; that slack is used up in the next round's intro.
        const ahead = GUESSING_PHASES.has(match.phase) ? delay : delay + MAX_GUESS;
        if (nextOwn <= frame + ahead) {
          const bits = AR.net.toBits(localHeld);
          held[me].set(nextOwn, bits);
          session.send('in', { s: fight, f: nextOwn, b: bits });
          nextOwn++;
        }
        rollBack();
        const known = held[them].has(frame);
        const guess = GUESSING_PHASES.has(match.phase) && frame - settled <= MAX_GUESS;
        if (!held[me].has(frame) || (!known && !guess)) {
          waited++;
          return null;
        }
        waited = 0;
        saved.set(frame, snaps.save());
        const inputs = inputsAt(frame);
        frame++;
        return inputs;
      },

      // After the frame was played: fingerprints and tidying up.
      played() { settle(); },
    };
  };
})(window.AR = window.AR || {});

// ---- js/net/online-play.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The online mode of the fight screen (see js/scenes/fight.js): this player
// uses player 1's keys (or touch) on their own device; the friend's buttons
// come over the connection, frame by frame (rollback, js/net/rollback.js).
// online: { session, fight (this fight's number), delay (frames buttons are sent ahead) }.
(function (AR) {
  'use strict';

  AR.createOnlinePlay = function (director, match, picks, { session, fight, delay }) {
    const me = session.me;
    const feed = AR.createRollbackFeed({ session, fight, delay, match });
    match.battle.tags[me].text = 'YOU';
    let left = false;

    const play = {
      me, // the fighter played on this device
      pauseItems: [{ id: 'resume', label: 'Back to the fight' }, { id: 'title', label: 'Leave room' }],
      pauseStops: false, // the friend is still playing
      keys: me ? [false, true] : [true, false],
      tags: me ? ['(FRIEND)', ''] : ['', '(FRIEND)'],
      note: 'Online match',
      frame(inputs) {
        session.tick();
        return feed.next(inputs[0].held);
      },
      played: () => feed.played(),
      // Something went wrong: the message to show, or null.
      problem() {
        if (session.status === 'closed') return session.reason || 'The connection was lost.';
        if (feed.outOfSync) return 'The two games got out of sync.';
        return null;
      },
      waiting: () => feed.waiting,
      toSelect: () => director.go('onlineSelect', { session, picks, fight }),
      // Back to the lobby, saying why.
      leave() {
        if (left) return;
        left = true;
        const reason = play.problem() || 'You left the room.';
        director.go('online', session.handOff(reason, !feed.outOfSync)); // out of sync: both start afresh
      },
    };
    return play;
  };
})(window.AR = window.AR || {});

// ---- js/render3d/shapes-3d.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The 3D mode's building blocks, as plain data (no Three.js here, so models
// can be checked by the tests). A model is a list of simple shapes, like
// modelling clay; js/render3d/three-build.js turns each into a Three.js mesh.
// Units are the 2D game's pixels, facing right: x forward, y UP from the feet
// (the 2D drawings use y down), z towards the camera (+) or away (-).
// Every shape: { shape, color, bone ('body' unless said), ... }
//   ball  { at, r: number or [rx, ry, rz], rot? [x, y, z] }   a (squashed) sphere
//   cone  { at (base centre), r, h, dir [x, y, z] }           tip at at + dir * h
//   tube  { path: [[x, y, z], ...], r }                       a rounded tube through the points
//   box   { at (centre), size: [w, h, d], rot? }
//   ring  { at, r, tube, axis [x, y, z] }                     a doughnut around that axis
//   fin   { pts: [[x, y], ...], z, depth }                    a flat shape, `depth` thick, at z
//         or { pts (about `at`), at, rot?, depth }            the same, placed at `at` and turned by rot
// Optional: soft: no outline (tufts of fur); show: 'tongue' (only now and then); face [x, y, z]: a flat shape's thin side
// (its z) turned to lie against a surface facing that way; eye / shine: part of an eye
// (js/render3d/face-3d.js); ink: false for no outline; sway, root, side, gain: a loose
// part that swings on a spring (see swing below).
(function (AR) {
  'use strict';

  // The shared skeleton (the 2D one in js/animals/draw-animal.js, y up).
  const RIG = Object.freeze({
    body: Object.freeze({ x: 0, y: 72, rx: 34, ry: 42, rz: 34 }), // chubby: as deep as it is wide
    head: Object.freeze({ x: 10, y: 128, r: 30 }),
    hipY: 38,
    hipZ: 13,
    shoulder: Object.freeze([6, 96]),
    shoulderZ: 24,
  });
  const OUTLINE = '#2b0f15';
  const WHITE = '#ffffff';

  const freeze = (s) => Object.freeze(s);
  const S = {
    ball: (at, r, color, more = {}) => freeze({ shape: 'ball', at, r, color, ...more }),
    cone: (at, r, h, dir, color, more = {}) => freeze({ shape: 'cone', at, r, h, dir, color, ...more }),
    tube: (path, r, color, more = {}) => freeze({ shape: 'tube', path, r, color, ...more }),
    box: (at, size, color, more = {}) => freeze({ shape: 'box', at, size, color, ...more }),
    ring: (at, r, tube, axis, color, more = {}) => freeze({ shape: 'ring', at, r, tube, axis, color, ...more }),
    fin: (pts, z, depth, color, more = {}) => freeze({ shape: 'fin', pts, z, depth, color, ...more }),
  };
  // A flat shape placed at `at`, its points about it, turned by rot ([x, y, z] radians).
  const flat = (at, pts, depth, color, rot = null, more = {}) => S.fin(pts, at[2], depth, color, { at, ...(rot ? { rot } : {}), ...more });

  // A single feather, from its base [x, y, z] (y up) pointing at `angle` (radians,
  // 0 = forward, PI/2 = up), `len` long and `width` wide: a pointed vane with a
  // nick in one edge, and the pale shaft down its middle.
  const VANE = Object.freeze([[0, 0], [0.12, 0.3], [0.45, 0.5], [0.8, 0.38], [1, 0], [0.84, -0.3], [0.62, -0.42], [0.58, -0.24], [0.53, -0.44], [0.15, -0.32]]);
  function feather(base, angle, len, width, color, more = {}) {
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const pts = VANE.map(([t, w]) => [t * len * c - w * width * s, t * len * s + w * width * c]);
    const tip = (t) => [base[0] + t * len * c, base[1] + t * len * s, base[2]];
    return [
      flat(base, pts, 2, color, null, { coat: 'vane', ...more }),
      S.tube([tip(0.02), tip(0.9)], 1.1, darker(color, 1.25), { ink: false, ...more }),
    ];
  }

  // A point on the head, from the 2D drawings' offsets (dx forward, dy DOWN, as in 2D).
  const onHead = (dx, dy, z = 0) => [RIG.head.x + dx, RIG.head.y - dy, z];
  // A point from the 2D drawings' coordinates (x, y down) at depth z.
  const at2d = (x, y, z = 0) => [x, -y, z];

  // A point just on the head's skin, from the 2D drawings' offsets (dx forward,
  // dy down), on side `side` (+1 near the camera, -1 far): for stripes and slits.
  const onHeadSkin = (dx, dy, side = 1) => onHead(dx, dy, side * Math.sqrt(Math.max(0, (RIG.head.r + 0.6) ** 2 - dx * dx - dy * dy)));
  // A flat patch lying on the head's skin there (eardrums, markings).
  const onHeadPatch = (dx, dy, side, r, color) => {
    const at = onHeadSkin(dx, dy, side);
    return S.ball(at, r, color, { face: [at[0] - RIG.head.x, at[1] - RIG.head.y, at[2]], ink: false });
  };
  // Thin dark lines (whiskers, mouths) and tiny dark dots (nostrils), with no outline.
  const line = (pts, r = 0.9) => S.tube(pts, r, OUTLINE, { ink: false });
  const dot = (at, r = 1.3) => S.ball(at, r, OUTLINE, { ink: false });
  // n directions spread evenly round a sphere (a golden-angle spiral), for tufts of fur.
  const spread = (n) => Array.from({ length: n }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / n;
    const r = Math.sqrt(1 - y * y);
    return [Math.cos(i * 2.39996) * r, y, Math.sin(i * 2.39996) * r];
  });
  // A tuft of fur: a short, many-sided cone from `at`, pointing along dir.
  // Soft: no outline, so a coat of tufts looks soft rather than spiky (it still wears the fur coat).
  const tuft = (at, r, h, dir, color, more = {}) => S.cone(at, r, h, dir, color, { seg: 8, soft: true, ...more });
  // The way a tuft of fur lies on skin facing `out`: mostly along the skin,
  // combed down and back (like shingles), only lifting a little off it.
  function lie(out, comb = [-0.35, -1, 0]) {
    const dot = out.reduce((s, v, i) => s + v * comb[i], 0);
    const along = comb.map((v, i) => v - out[i] * dot); // the comb, flat on the skin
    const len = Math.hypot(...along) || 1;
    return along.map((v, i) => v / len + out[i] * 0.45);
  }
  // A fluffy clump: a soft ball (radius r) with tufts of fur sticking out all round it.
  const fluffy = (at, r, color, more = {}, tufts = 12) => [
    S.ball(at, r, color, more),
    ...spread(tufts).map((d) => tuft(at.map((v, i) => v + d[i] * r * 0.85), r * 0.36, r * 0.55, lie(d), color, more)),
  ];
  // A bushy tail: a fluffy clump at each point of `path` ([x, y, z], y up) with
  // the radius in `radii`, the last clump (the tip) in tipColor.
  const bushy = (path, radii, color, tipColor = color, more = {}) =>
    path.flatMap((p, i) => fluffy(p, radii[i], i === path.length - 1 ? tipColor : color, more, 10));
  // A long tail of hair (horses, unicorns): seven strands from `root` [x, y]
  // (y up) arching back and falling `len` down, fanned out front to back,
  // every third in `alt`, each ending in a wisp.
  const hairTail = (root, len, color, alt = color) => Array.from({ length: 7 }, (_, i) => {
    const off = i - 3;
    const [x, y, z] = [root[0], root[1], off * 2.8];
    const end = [x - 36 + off * 5, y - len + Math.abs(off) * 5, z * 1.8];
    const col = i % 3 === 1 ? alt : color;
    return [
      S.tube([[x, y, z * 0.3], [x - 28 - Math.abs(off), y - 2, z], end], 3.4 - Math.abs(off) * 0.35, col),
      tuft(end, 2.6, 9, [-0.2, -1, off * 0.1], col),
    ];
  }).flat();
  // A colour made darker (k < 1) or lighter (k > 1): for nose pads, wrinkles and tips.
  const darker = (color, k) => AR.color.adjust(color, (h) => ({ ...h, l: Math.min(1, h.l * k) }));

  // How far out the body's surface is at (x, y), on side `side` (+1 near, -1 far).
  function bodySurfaceZ(x, y, side = 1) {
    const B = RIG.body;
    const k = 1 - ((x - B.x) / B.rx) ** 2 - ((y - B.y) / B.ry) ** 2;
    return side * B.rz * Math.sqrt(Math.max(0, k));
  }
  // The body's half-width (towards the camera) at height y, for bands around it.
  const bodyRadiusAt = (y) => Math.sqrt(Math.max(0, 1 - ((y - RIG.body.y) / RIG.body.ry) ** 2)) * RIG.body.rx;

  // Both sides: build(side) runs for side +1 (near the camera) and -1 (far).
  const pair = (build) => [...build(1), ...build(-1)];

  // A band around the body at height y (snake stripes, armour, tiger stripes), tilted by `tilt`.
  const band = (y, tube, color, tilt = 0) =>
    S.ring([RIG.body.x, y, 0], bodyRadiusAt(y) * 0.99, tube, [Math.sin(tilt), Math.cos(tilt), 0], color);

  // A loose part (js/animals/sway.js): its shapes turn together on `kind`'s
  // spring (tail, ear, whisker, hair, trunk, antenna, fin) about `root`, a
  // point in the model; side +1 / -1 for one of a pair (so ears tip outwards);
  // gain: the share of the spring's swing it takes (big, heavy parts move less).
  const swing = (kind, root, shapes, side = 0, gain = 1) => shapes.map((s) => freeze({ ...s, sway: kind, root, side, gain }));

  // Fins (sharks, dolphins, fish), swaying from their bases: one standing up
  // from the back and swept back behind the head, and one lying flat against
  // each side (so a fin still shows when a big mane hides the back).
  const backFin = (pts, color, depth = 7) => swing('fin', [-24, 100, 0], [S.fin(pts, 0, depth, color)]);
  const SIDE_FIN = Object.freeze([[2, 84], [-12, 90], [-44, 62], [-28, 64], [-14, 72]]);
  const sideFins = (color) => pair((s) => swing('fin', [2, 84, s * 31], [S.fin(SIDE_FIN, s * 31, 4, color)], s));

  // A flowing mane down the back of the head (horses, unicorns): locks of hair
  // from a forelock on the crown to the neck, in turn in each of `colors`.
  const MANE = Object.freeze([[6, -32, 0.5], [-6, -34, 0.1], [-18, -28, -0.3], [-28, -16, -0.6], [-34, 0, -0.9], [-34, 16, -1.1], [-30, 30, -1.3]]);
  // Each lock ends in a pointed tip of hair, swept back and down.
  const maneLocks = (colors) => swing('hair', onHead(-14, -22), MANE.flatMap(([dx, dy, rot], i) => {
    const out = [dx / Math.hypot(dx, dy), -dy / Math.hypot(dx, dy)];
    const color = colors[i % colors.length];
    return [
      S.ball(onHead(dx, dy), [9 + (i % 2) * 2, 17, 10], color, { rot: [0, 0, rot] }),
      tuft(onHead(dx + out[0] * 6, dy - out[1] * 6, (i % 2 ? 3 : -3)), 6, 15, [out[0] - 0.5, out[1] - 0.5, 0], color),
    ];
  }), 0, 0.6);

  AR.shapes3d = Object.freeze({ ...S, RIG, OUTLINE, WHITE, onHead, onHeadSkin, onHeadPatch, line, dot, darker, flat, feather, spread, tuft, lie, fluffy, bushy, hairTail, at2d, bodySurfaceZ, bodyRadiusAt, pair, band, swing, backFin, sideFins, maneLocks });
})(window.AR = window.AR || {});

// ---- js/render3d/face-3d.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Cute 3D faces, as plain shapes (js/render3d/shapes-3d.js):
//   eyes   - shiny beads set INTO the head, so only a little shows, each
//            with a white sparkle, on a coloured iris lying flat on the head
//            (amber for cats, icy blue for the wolf...; birds keep plain
//            black beads), under a slanted, determined brow (as in 2D).
//            Some animals have their own kind:
//            goats and rams a golden eye with a sideways bar pupil, snakes
//            and dragons a golden eye with a slit. (Big white cartoon eyes
//            with big pupils stick out of the face and look scary.)
//   cheeks - rosy ovals lying flat on the sides of the face
//   smile  - a small curve, unless a beak, snout or muzzle is over the mouth
// Eye shapes carry `eye` (the eye's centre: they blink by squashing there,
// js/render3d/rig-3d.js) and the sparkle `shine` (hidden while eyes are shut).
(function (AR) {
  'use strict';

  const { ball, tube, RIG, OUTLINE, WHITE } = AR.shapes3d;

  const BEAD = Object.freeze({ r: 5.2, inset: 2.2, color: '#22141c' });
  const IRIS = Object.freeze({ r: 5.6, color: '#f2c14e' });
  const SHINE_R = 1.5;
  const CHEEK = Object.freeze({ size: [6, 3.8, 1.2], color: '#ff8fa8' });
  const SMILE_R = 1.3;
  const EYE_DIR = Object.freeze([0.69, 0.16, 0.69]);   // where the eyes look out of the head (near side)
  const CHEEK_DIR = Object.freeze([0.62, -0.3, 0.72]);
  // Iris colours by animal (a flat ring around the bead); animals not listed keep a plain bead.
  AR.IRIS_3D = Object.freeze({
    lion: '#e9a83b', tiger: '#e9a83b', wolf: '#8fd0e6', dog: '#8b5a2b', monkey: '#8b5a2b', porcupine: '#8b5a2b',
    pig: '#8a5a44', horse: '#6b4026', ox: '#6b4026', unicorn: '#b07ce8', rabbit: '#d86a8a', rat: '#d9465c',
    elephant: '#7a5a3a', shark: '#5aa0b8', dolphin: '#4a7ad0', fish: '#3a3a3a', turtle: '#c08a2a',
  });
  const IRIS_RING = Object.freeze({ r: 6.9, flat: 1.4 });
  const BROW = Object.freeze({ r: 1.7, lift: [0.3, 0.42], spread: 0.2 });

  // Each animal's own kind of eye (the rest have beads).
  AR.EYE_KINDS_3D = Object.freeze({ goat: 'bar', ram: 'bar', snake: 'slit', dragon: 'slit' });
  // Face parts over the mouth: no smile drawn under them.
  const COVERS_MOUTH = new Set(['snout', 'beak', 'hookBeak', 'bentBeak', 'wideMouth', 'trunk', 'fishLips', 'dolphinBeak',
    'wolfSnout', 'dogSnout', 'snakeSnout', 'longMuzzle', 'tigerMuzzle', 'unicornMuzzle', 'ramFace', 'monkeyFace',
    'dragonSnout', 'lionMuzzle', 'turtleBeak', 'ratSnout', 'sharkSnout']);
  // Parts with eyes of their own. The crab's eyes are on stalks; an animal that
  // borrows the stalks keeps its own eyes too.
  const OWN_EYES = new Set(['bigEyes', 'monkeyFace']);

  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const times = (v, k) => [v[0] * k, v[1] * k, v[2] * k];
  const unit = (v) => times(v, 1 / Math.hypot(...v));

  // A surface to put a face on: a (squashed) ball, { at, r: [rx, ry, rz] }.
  const HEAD = Object.freeze({ at: [RIG.head.x, RIG.head.y, 0], r: [RIG.head.r, RIG.head.r, RIG.head.r] });
  const surface = (at, r) => ({ at, r: Array.isArray(r) ? r : [r, r, r] });

  // The point where direction `dir` from the centre meets the surface, moved `inset` inwards.
  function onSurface(s, dir, inset = 0) {
    const d = unit(dir);
    const k = 1 / Math.hypot(d[0] / s.r[0], d[1] / s.r[1], d[2] / s.r[2]);
    return add(s.at, times(d, k - inset));
  }
  // The way straight out of the surface at that point.
  function outward(s, dir) {
    const p = onSurface(s, dir);
    return unit([0, 1, 2].map((i) => (p[i] - s.at[i]) / s.r[i] ** 2));
  }

  // One eye looking out along `dir` (side +1 near the camera, -1 far).
  function eye(s, dir, kind = 'bead', size = 1) {
    const out = unit(dir);
    const at = onSurface(s, dir, BEAD.inset * size);
    const tag = { eye: at, bone: 'head' };
    const shine = ball(add(at, times(unit([out[0] * 0.4, 0.75, out[2]]), (kind === 'bead' ? BEAD.r : IRIS.r) * size * 0.8)),
      SHINE_R * size, WHITE, { ...tag, shine: true });
    if (kind === 'bead') return [ball(at, BEAD.r * size, BEAD.color, tag), shine];
    if (kind.startsWith('#')) { // a bead on a coloured iris (kind is the iris colour)
      const ring = ball(onSurface(s, dir, -0.2), [IRIS_RING.r * size, IRIS_RING.r * size, IRIS_RING.flat], kind, { ...tag, face: outward(s, dir) });
      return [ring, ball(at, BEAD.r * size, BEAD.color, tag), shine];
    }
    const pupil = kind === 'bar' ? [3.8, 1.3, 1] : [1.2, 3.8, 1];
    return [
      ball(at, IRIS.r * size, IRIS.color, tag),
      ball(add(at, times(out, IRIS.r * size * 0.92)), times(pupil, size), OUTLINE, { ...tag, face: out }),
      shine,
    ];
  }

  // A pair of eyes on a surface (both sides).
  const eyes = (s = HEAD, { kind = 'bead', size = 1, dir = EYE_DIR } = {}) =>
    [1, -1].flatMap((side) => eye(s, [dir[0], dir[1], dir[2] * side], kind, size));

  // A slanted brow above each eye, lower at the front: a determined look.
  const brows = (s = HEAD, dir = EYE_DIR) => [1, -1].map((side) => {
    const [front, back] = [[dir[0] + BROW.spread, dir[1] + BROW.lift[0], dir[2] * 0.75], [dir[0] - BROW.spread, dir[1] + BROW.lift[1], dir[2] * 1.2]]
      .map((d) => onSurface(s, [d[0], d[1], d[2] * side], -0.6));
    return tube([front, back], BROW.r, OUTLINE, { bone: 'head', ink: false });
  });

  const cheeks = (s = HEAD) => [1, -1].map((side) => {
    const dir = [CHEEK_DIR[0], CHEEK_DIR[1], CHEEK_DIR[2] * side];
    return ball(onSurface(s, dir, -0.2), CHEEK.size, CHEEK.color, { bone: 'head', face: outward(s, dir) });
  });

  // A small smile across the front, curving down in the middle.
  const smile = (s = HEAD, { y = -0.42, width = 0.3 } = {}) => [tube([-1, -0.5, 0, 0.5, 1].map((t) => {
    const dy = y - 0.08 * (1 - t * t);
    const dz = t * width;
    return onSurface(s, [Math.sqrt(1 - dy * dy - dz * dz), dy, dz], -0.3);
  }), SMILE_R, OUTLINE, { bone: 'head' })];

  // The face for a fighter's look: eyes (unless a part brings its own), cheeks and a smile.
  AR.face3d = function (look) {
    const parts = ['back', 'mid', 'face'].flatMap((layer) => look.layers[layer]).map((p) => p.name);
    const kind = AR.EYE_KINDS_3D[look.animal] || AR.IRIS_3D[look.animal] || 'bead';
    const ownEyes = parts.some((p) => OWN_EYES.has(p)) || look.animal === 'crab';
    return [
      ...(ownEyes ? [] : [...eyes(HEAD, { kind }), ...brows()]),
      ...cheeks(),
      ...(parts.some((p) => COVERS_MOUTH.has(p)) ? [] : smile()),
    ];
  };

  AR.faceKit3d = Object.freeze({ HEAD, BEAD, surface, onSurface, outward, eye, eyes, brows, cheeks, smile });
})(window.AR = window.AR || {});

// ---- js/render3d/fur-3d.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Fur that stands out from the skin: soft tufts (js/render3d/shapes-3d.js tuft,
// no outline, wearing the fur coat) spread evenly over a furry animal, so the
// whole animal looks equally furry: all over the body (pale on its chest),
// over the back and sides of the head (never the face), and round its wrists
// and ankles. How shaggy depends on the animal, and is the same everywhere on
// it: a wolf's thick coat, with a ruff on its cheeks; a horse's short sleek one.
// The spots it grows from are shared with the feathers (js/render3d/feathers-3d.js)
// and a porcupine's quills (js/render3d/parts-3d.js).
//   AR.skinSpots3d(n)           -> spots spread evenly over the skin: [{ at, out, bone, pale }]
//   AR.fur3d(look)              -> tufts on the body and head (none without fur)
//   AR.furCuffs(look, end, r)   -> tufts round a wrist or ankle ('hand' / 'foot'), limb radius r
//   AR.FUR_FLUFF[animal]        -> how shaggy (0..1)
(function (AR) {
  'use strict';

  const { tuft, lie, onHead, pair, spread, RIG } = AR.shapes3d;

  // How shaggy each furry animal is (0: sleek, 1: very). Others have no fur to show.
  const FLUFF = Object.freeze({
    wolf: 1, dog: 0.8, rabbit: 0.8, goat: 0.7, monkey: 0.7, rat: 0.6, porcupine: 0.6,
    tiger: 0.6, lion: 0.6, ox: 0.4, horse: 0.25, unicorn: 0.25,
  });
  AR.FUR_FLUFF = FLUFF;
  const RUFF = 0.6; // this shaggy or more: a ruff of longer fur on the cheeks
  const BELLY = Object.freeze({ at: [RIG.body.x + 14, RIG.body.y - 6, 0], r: [22, 30, 25] }); // as in animal-model.js
  // The head, as drawn (scaled up 1.25 about the neck: js/render3d/rig-3d.js).
  const HEAD_DRAWN = Object.freeze({ at: [RIG.head.x, 104 + (RIG.head.y - 104) * 1.25, 0], r: RIG.head.r * 1.25 });

  const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
  // On an ellipsoid (centre, radii) in direction d: the point (sunk a little) and the way out.
  const onEllipsoid = (at, r, d, sink = 2.5) => {
    const out = norm(d.map((v, i) => v / r[i]));
    return { at: at.map((v, i) => v + d[i] * r[i] - out[i] * sink), out };
  };
  const inside = (p, at, r) => p.reduce((sum, v, i) => sum + ((v - at[i]) / r[i]) ** 2, 0) < 1;
  // One animal's tuft size: [radius, length].
  const sizeOf = (k) => [2.5 + 2.5 * k, 5 + 8 * k];

  // Spots spread evenly over the skin that shows, n = { body, belly, head } of them:
  // all over the body (not under the belly patch, the head or between the legs),
  // the front of the chest and belly (pale), and the back, top and sides of the
  // head (never the face, nor under the chin). out: the way out of the skin there.
  AR.skinSpots3d = function (n) {
    const B = RIG.body;
    const spots = [];
    for (const d of spread(n.body)) {
      if (d[1] < -0.72) continue; // between the legs
      const p = onEllipsoid([B.x, B.y, 0], [B.rx, B.ry, B.rz], d);
      if (inside(p.at, BELLY.at, BELLY.r) || Math.hypot(...p.at.map((v, i) => v - HEAD_DRAWN.at[i])) < HEAD_DRAWN.r) continue;
      spots.push({ ...p, bone: 'body', pale: false });
    }
    for (const d of spread(n.belly)) {
      if (d[0] < 0.35 || d[1] < -0.8) continue; // only its front shows
      spots.push({ ...onEllipsoid(BELLY.at, BELLY.r, d), bone: 'body', pale: true });
    }
    const R = RIG.head.r - 2;
    for (const d of spread(n.head)) {
      if (d[0] > 0.2 || d[1] < -0.6) continue;
      spots.push({ at: onHead(d[0] * R, -d[1] * R, d[2] * R), out: d, bone: 'head', pale: false });
    }
    return spots;
  };

  AR.fur3d = function (look) {
    const k = FLUFF[look.animal] || 0;
    if (!k) return [];
    const c = look.colors;
    const [r, h] = sizeOf(k);
    const spots = AR.skinSpots3d({ body: Math.round(30 + 40 * k), belly: Math.round(14 + 20 * k), head: Math.round(16 + 22 * k) });
    const shapes = spots.map((s) => {
      const size = s.bone === 'head' ? 0.9 : 1; // a little finer on the head
      return tuft(s.at, r * size, h * size, lie(s.out), s.pale ? c.belly : c.body, { bone: s.bone });
    });
    // A ruff of longer fur on the cheeks, combed back and down like the rest.
    if (k >= RUFF) {
      const headR = RIG.head.r;
      shapes.push(...pair((side) => [[-12, 16], [-20, 6], [-4, 22], [-22, -6]].map(([dx, dy]) => {
        const z = side * Math.sqrt(Math.max(0, (headR - 2) ** 2 - dx * dx - dy * dy));
        const out = norm([dx, -dy, z]);
        return tuft(onHead(dx, dy, z), r * 1.15, h * 1.2, lie(out, [-1, -0.8, 0]), c.body, { bone: 'head' });
      })));
    }
    return shapes;
  };

  // Tufts round the wrist (a hand) or the ankle (a foot, just above it), so the
  // limbs are as furry as the body. r: the limb's radius.
  AR.furCuffs = function (look, end, limbR) {
    const k = FLUFF[look.animal] || 0;
    if (!k) return [];
    const [r, h] = sizeOf(k);
    const y = end === 'foot' ? 9 : 5;
    return Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2;
      const out = [Math.cos(a), 0, Math.sin(a)];
      return tuft([out[0] * (limbR - 1), y, out[2] * (limbR - 1)], r * 0.85, h * 0.8, [out[0], -0.7, out[2]], look.colors.body);
    });
  };
})(window.AR = window.AR || {});

// ---- js/render3d/feathers-3d.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Body feathers: a bird's whole body covered evenly in small rounded feathers
// lying flat on the skin, overlapping like roof tiles and pointing back and
// down, as its wings and tail are (js/render3d/parts-3d.js), so the bird looks
// feathered all over rather than smooth with feathered wings. They grow from
// the same spots as fur (js/render3d/fur-3d.js AR.skinSpots3d): over the body,
// pale on the breast, and over the back and top of the head (never the face).
//   AR.feathers3d(look)   -> the feathers (none for an animal without feathers)
//   AR.PLUMAGE[animal]    -> how big its body feathers are: { len, wide }
(function (AR) {
  'use strict';

  const { ball, lie, darker } = AR.shapes3d;

  const PLUMAGE = Object.freeze({
    chicken: Object.freeze({ len: 11, wide: 7.5 }),  // plump and fluffy
    parrot: Object.freeze({ len: 9, wide: 6 }),
    flamingo: Object.freeze({ len: 9, wide: 5.5 }),  // sleek
  });
  AR.PLUMAGE = PLUMAGE;
  const COUNT = Object.freeze({ body: 70, belly: 26, head: 26 });
  const HEAD_SIZE = 0.65;   // finer on the head
  const LIFT = 0.3;         // how far a feather's tip lifts off the skin
  const COMB = [-1, -0.45, 0]; // the way feathers point: back and down
  const SHADE = 0.9;        // every third feather a shade darker (lightness x 0.9), so the rows show

  const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  // The turn (x, y, z radians, as Three.js applies them) that brings a shape's
  // y axis to `y` and its z axis to `z` (both unit, at right angles).
  function turnTo(y, z) {
    const x = cross(y, z);
    const m = (r, c) => [x, y, z][c][r]; // the turn as a matrix: its columns are the new axes
    const sy = Math.max(-1, Math.min(1, m(0, 2)));
    const ry = Math.asin(sy);
    if (Math.abs(sy) < 0.9999) return [Math.atan2(-m(1, 2), m(2, 2)), ry, Math.atan2(-m(0, 1), m(0, 0))];
    return [Math.atan2(m(2, 1), m(1, 1)), ry, 0];
  }
  AR.turnTo3d = turnTo;

  // One feather from a spot on the skin: a flat oval, its base on the skin, its tip lifting a little.
  function feather(spot, size, color) {
    const flatOn = lie(spot.out, COMB);
    const along = norm(flatOn.map((v, i) => v - spot.out[i] * 0.45)); // back along the skin
    const y = norm(along.map((v, i) => v + spot.out[i] * LIFT));       // tilted up off it
    const z = norm(cross(cross(y, spot.out), y));                       // the feather's face, outwards
    const len = size.len * (spot.bone === 'head' ? HEAD_SIZE : 1);
    const wide = size.wide * (spot.bone === 'head' ? HEAD_SIZE : 1);
    const at = spot.at.map((v, i) => v + y[i] * len * 0.5 + spot.out[i] * 1.2);
    return ball(at, [wide / 2, len / 2, 1.3], color, { rot: turnTo(y, z), soft: true, bone: spot.bone });
  }

  AR.feathers3d = function (look) {
    const size = PLUMAGE[look.animal];
    if (!size) return [];
    const c = look.colors;
    return AR.skinSpots3d(COUNT).map((spot, i) => {
      const color = spot.pale ? c.belly : c.body;
      return feather(spot, size, i % 3 === 0 ? darker(color, SHADE) : color);
    });
  };
})(window.AR = window.AR || {});

// ---- js/render3d/parts-3d.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The 3D look of each body part (the 2D ones are in js/animals/parts.js, with
// the same names, so fusions borrow them the same way). Each is
// (c) -> shapes (js/render3d/shapes-3d.js), where c is the colours of the
// animal the part came from. Parts on the head move with it; tails and
// wings have their own "bones" so they can wag and flap.
// Each part is made big and bold enough to read at a glance, even borrowed
// into a fusion: fins stand up behind the head, ears stand clear of manes.
// Loose parts (ears, whiskers, manes, combs, trunks, fins) are marked with
// swing (js/render3d/shapes-3d.js), so they sway as if they had weight.
(function (AR) {
  'use strict';

  const { ball, cone, tube, ring, fin, onHead, onHeadSkin, onHeadPatch, at2d, pair, bodySurfaceZ, swing, backFin, sideFins, darker, line, dot, feather, fluffy, lie, OUTLINE, WHITE, RIG } = AR.shapes3d;
  const { surface, eye, onSurface, outward } = AR.faceKit3d;
  const BODY = surface([RIG.body.x, RIG.body.y, 0], [RIG.body.rx, RIG.body.ry, RIG.body.rz]);
  // A flat patch lying on the body's skin, in direction dir from its middle.
  const BELLY = surface([RIG.body.x + 14, RIG.body.y - 6, 0], [22, 30, 25]);
  // The turtle's shell, as a dome over the back.
  const SHELL_AT = [-18, 78, 0];
  const SHELL_R = [30, 46, 36];
  const SHELL = surface(SHELL_AT, SHELL_R);
  const QUILL_TIP = '#f1e4c8'; // a porcupine quill's pale tip
  // A shell plate lying on the dome, lifted clear of it (a flat disc on a curve would sink in at its edges).
  const plate = (dir, r, color, lift) => ball(onSurface(SHELL, dir, -lift), r, color, { face: outward(SHELL, dir), ink: false });
  const onBody = (dir, r, color, s = BODY) => ball(onSurface(s, dir, -0.6), r, color, { face: outward(s, dir), ink: false });
  // A part whose shapes all hang off `bone` (unless a shape says otherwise).
  AR.part3d = (bone, build) => (c) => Object.freeze(build(c).map((s) => (s.bone ? s : Object.freeze({ ...s, bone }))));
  const P = AR.part3d;

  // Tail feathers fanned out from `base` [x, y] (y up): one per angle, the
  // middle ones longest, spread a little front to back so the fan has depth.
  const fan = (base, angles, len, width, colors) => angles.flatMap((a, i) => {
    const off = i - (angles.length - 1) / 2;
    return feather([base[0], base[1], off * 3], a, len - Math.abs(off) * 4, width, colors[i % colors.length]);
  });
  // A bird's wing on each side: long flight feathers fanning back from the
  // wrist, the shorter coverts over their roots, and a rounded shoulder.
  const wing = (c, s) => {
    const bone = s > 0 ? 'wingNear' : 'wingFar';
    const z = s * 32;
    const layer = (i) => z + s * (i * 0.7); // each feather a hair nearer the outside than the last
    return [
      ...[[-6, 100, 1.95, 50], [-10, 97, 2.15, 52], [-14, 94, 2.35, 50], [-19, 91, 2.55, 46], [-24, 89, 2.75, 40]]
        .flatMap(([x, y, a, len], i) => feather([x, y, layer(i)], a, len, 13, i % 2 ? darker(c.body, 0.92) : c.body, { bone })),
      ...[[-8, 112, 2.0], [-14, 110, 2.3], [-20, 107, 2.6]].flatMap(([x, y, a], i) => feather([x, y, layer(6 + i)], a, 26, 12, c.belly, { bone })),
      ball([-10, 120, z + s * 3], [11, 14, 6], c.belly, { rot: [s * 0.25, 0, 0.45], bone }), // the shoulder
    ];
  };

  AR.PARTS_3D = Object.freeze({
    // --- Pig ---
    // A corkscrew tail: a springy coil out of the rump, tightening to its tip.
    curlyTail: P('tail', (c) => [
      tube(Array.from({ length: 25 }, (_, i) => {
        const t = i / 24;              // 0 at the rump, 1 at the tip
        const a = t * Math.PI * 2 * 2.2; // two and a bit turns
        const r = 8 * (1 - t * 0.45);
        return [-28 - t * 26, 64 + (1 - Math.cos(a)) * r, Math.sin(a) * r]; // round the tail's line, so it shows from either side
      }), 3, c.accent),
    ]),
    // Ears that flop forward at the tips, pink inside.
    pigEars: P('head', (c) => pair((s) => swing('ear', onHead(-4, -22, s * 13), [
      cone(onHead(-4, -22, s * 13), 12, 26, [0.45, 1, s * 0.5], c.accent),
      cone(onHead(-2, -23, s * 15), 6, 16, [0.45, 1, s * 0.5], c.detail),
    ], s))),
    // A big round nose disc with a raised rim and two oval nostrils, and heavy jowls below.
    snout: P('head', (c) => [
      ball(onHead(27, 10), [10, 12, 14], c.accent),
      ring(onHead(35, 10), 10, 2.2, [1, 0, 0], darker(c.accent, 0.88)),
      ...pair((s) => [
        ball(onHead(36, 10, s * 4.5), [2, 4, 2.6], OUTLINE),
        ball(onHead(14, 19, s * 13), [11, 7, 9], c.body), // a jowl
      ]),
    ]),

    // --- Chicken ---
    // A rooster's tail: broad feathers fanned up, and two long sickle feathers arching over them.
    tailFeathers: P('tail', (c) => [
      ...fan([-28, 66], [1.7, 1.95, 2.2, 2.45, 2.7], 46, 14, [c.body, darker(c.body, 0.9)]),
      ...pair((s) => [tube([[-28, 70, s * 3], [-44, 116, s * 4], [-66, 112, s * 4], [-74, 90, s * 3]], 3, darker(c.body, 0.85))]),
    ]),
    comb: P('head', (c) => swing('hair', onHead(2, -28), [[-12, 28, 9], [-2, 36, 11], [10, 34, 10], [20, 26, 8]]
      .map(([dx, dy, r]) => ball(onHead(dx, -dy), [r, r * 1.1, 5], c.detail)))),
    wings: (c) => Object.freeze(pair((s) => wing(c, s))),
    beak: P('head', (c) => [
      cone(onHead(22, 3), 8, 26, [1, -0.1, 0], c.accent),
      cone(onHead(22, 9), 5, 18, [1, -0.35, 0], c.accent), // the lower half
      ...pair((s) => [dot(onHead(29, 1, s * 4), 1.1)]), // nostrils
    ]),
    // Two fleshy lobes hanging under the beak.
    wattle: P('head', (c) => swing('hair', onHead(24, 12), pair((s) => [ball(onHead(25, 21, s * 3.5), [5, 10, 4], c.detail)]))),

    // --- Lion ---
    lionTail: P('tail', (c) => [
      tube([at2d(-28, -50), at2d(-54, -44), at2d(-66, -66), at2d(-64, -88)], 3.5, c.body),
      ...fluffy(at2d(-64, -96), 10, c.accent, {}, 12), // the tuft of hair on the end
    ]),
    // A shaggy ring of pointed tufts around the face (as in 2D), on a round
    // mane, with a gap on top for the ears to stand up through.
    mane: P('head', (c) => swing('hair', onHead(-8, 0), [
      ball(onHead(-10, 4), [22, 38, 40], c.accent),
      ...Array.from({ length: 11 }, (_, i) => {
        const a = 0.6 + (i / 10) * (Math.PI * 2 - 1.2);
        const [y, z] = [Math.cos(a), Math.sin(a)];
        return cone(onHead(-12, -y * 32 + 4, z * 32), 12, 22, [-0.35, y, z], c.accent);
      }),
    ], 0, 0.4)),
    // A lion's muzzle: two whisker pads dotted with whisker roots, and a dark nose.
    lionMuzzle: P('head', (c) => [
      ...pair((s) => [
        ball(onHead(25, 12, s * 7), [10, 8, 9], c.belly),
        ...[[22, 10], [27, 13], [24, 16]].map(([dx, dy]) => ball(onHead(dx + 6, dy, s * 13), 1.2, OUTLINE, { ink: false })),
      ]),
      cone(onHead(35, 1), 7, 8, [0, -1, 0], c.detail, { seg: 3 }),
      ball(onHead(32, 18), [7, 5, 7], c.belly), // the chin
    ]),
    catEars: P('head', (c) => pair((s) => swing('ear', onHead(-4, -24, s * 15), [
      ball(onHead(-4, -28, s * 15), [10, 12, 5], c.body),
      ball(onHead(-3, -28, s * 18), [5, 7, 2], c.belly),
    ], s, 0.6))),

    // --- Turtle ---
    turtleTail: P('tail', (c) => [cone(at2d(-28, -40), 6, 24, [-1, 0.1, 0], c.body)]),
    // A turtle's horny beak: the upper half hooked down over the lower.
    turtleBeak: P('head', (c) => [
      ball(onHead(24, 8), [12, 9, 12], c.detail),
      cone(onHead(30, 6), 7, 12, [0.6, -1, 0], c.detail),
      ball(onHead(23, 16), [9, 4, 9], AR.color.adjust(c.detail, (h) => ({ ...h, l: h.l * 0.8 }))),
      ...pair((s) => [ball(onHead(32, 1, s * 4), 1.5, OUTLINE, { ink: false })]),
    ]),
    // A domed shell over the back, its rim showing round the edge, covered in
    // plates (as in 2D): brown plates parted by pale tan grooves, in rows over the dome.
    shell: P('body', (c) => [
      ball(SHELL_AT, SHELL_R, c.accent),
      ball(at2d(-20, -78), [33, 49, 20], c.detail), // the rim, showing round the edge
      ...[0.5, 0, -0.5].flatMap((y) => [-1.05, -0.5, 0, 0.5, 1.05].flatMap((a) => {
        const dir = [-Math.cos(a), y, Math.sin(a)];
        return [plate(dir, [13, 14, 2.5], c.detail, 2), plate(dir, [10, 11, 3], darker(c.accent, 0.85), 2.6)];
      })),
    ]),

    // --- Snake ---
    // Scales: a row of diamond saddles down its back and sides, each ringed
    // in a darker edge (like a python's), and pale plates down the belly.
    stripes: P('body', (c) => [
      ...[0.6, 0.2, -0.2, -0.6].flatMap((y, row) => [-1, -0.4, 0.4, 1].flatMap((z) => {
        const dir = [-0.45 + (row % 2) * 0.15, y, z];
        return [onBody(dir, [12, 9, 1], c.detail), onBody(dir.map((v, i) => (i === 0 ? v - 0.03 : v)), [8, 5.5, 1.2], c.accent)];
      })),
      ...[-0.6, -0.3, 0, 0.3, 0.6].flatMap((y) => [-1, 1].map((s) => onBody([0.8, y, s * 0.5], [9, 1.3, 1],
        AR.color.adjust(c.belly, (h) => ({ ...h, l: h.l * 0.82 })), BELLY))),
    ]),
    // Plates across the belly, like a crocodile's (the dragon's).
    bellyPlates: P('body', (c) => [-0.62, -0.36, -0.1, 0.16, 0.42].flatMap((y) => [-0.45, 0, 0.45].map((z) =>
      onBody([0.85, y, z], [9, 1.5, 1], AR.color.adjust(c.belly, (h) => ({ ...h, l: h.l * 0.72 })), BELLY)))),
    // A cobra's hood: spread wide behind the head, pale inside, with two eye spots on the back.
    hood: P('head', (c) => [
      ball(onHead(-12, 4), [9, 40, 38], c.body),
      ball(onHead(-6, 8), [6, 32, 30], c.belly),
      ...pair((s) => [ball(onHead(-21, -2, s * 16), [2, 7, 6], c.accent, { ink: false })]),
    ]),
    // A snake's long, flat head: the jaw and nose stretched forward.
    snakeSnout: P('head', (c) => [
      ball(onHead(20, 8), [22, 12, 20], c.body),
      ball(onHead(22, 14), [18, 6, 16], c.belly),
      ...pair((s) => [ball(onHead(38, 4, s * 6), 1.8, OUTLINE)]),
    ]),
    fangs: P('head', () => pair((s) => [cone(onHead(30, 14, s * 7), 2.5, 11, [0, -1, 0], WHITE)])),
    tongue: P('head', (c) => [
      tube([onHead(36, 11), onHead(54, 11)], 1.4, c.detail, { show: 'tongue' }),
      ...pair((s) => [tube([onHead(54, 11), onHead(62, 11 - s * 6, s * 3)], 1.2, c.detail, { show: 'tongue' })]),
    ]),

    // --- Shark ---
    // A crescent tail, the top lobe longer.
    sharkTail: P('tail', (c) => [fin([[-28, 56], [-80, 104], [-62, 60], [-80, 22]], 0, 8, c.accent)]),
    // The tall fin of a shark: up from the back, swept back behind the head.
    dorsalFin: P('body', (c) => [...backFin([[-10, 112], [-64, 158], [-52, 122], [-36, 86]], c.accent, 8), ...sideFins(c.accent)]),
    // A shark's long pointed snout, a pale jaw under it, and gill slits on each side.
    sharkSnout: P('head', (c) => [
      cone(onHead(6, 4), 20, 40, [1, -0.12, 0], c.body),
      ball(onHead(10, 4), [16, 18, 20], c.body),
      ball(onHead(20, 13), [22, 6, 15], c.belly),
      ...pair((s) => [
        ball(onHead(38, 4, s * 5), 1.6, OUTLINE, { ink: false }),
        ...[-14, -8, -2].map((dx) => tube([onHeadSkin(dx, 0, s), onHeadSkin(dx - 1, 8, s), onHeadSkin(dx - 3, 16, s)], 1.4, c.accent, { ink: false })),
      ]),
    ]),
    // A wide dark mouth along the front of the snout, with a jagged row of
    // pointed teeth all along it (white on the dark, so they show).
    teeth: P('head', () => [
      ball(onHead(21, 9), [22.5, 3.5, 15.5], OUTLINE, { ink: false }),
      ...Array.from({ length: 9 }, (_, i) => {
        const a = -1.3 + (i / 8) * 2.6;
        return cone(onHead(20 + 23 * Math.cos(a), 6.5, 16 * Math.sin(a)), 2.4, 7, [0, -1, 0], WHITE, { ink: false });
      }),
    ]),

    // --- Frog ---
    frogSpots: P('body', (c) => pair((s) => [[-18, 96, 8], [6, 52, 7], [-22, 58, 6], [12, 94, 6], [-28, 78, 5]]
      .map(([x, y, r]) => ball([x, y, bodySurfaceZ(x, y, s)], [r, r, 2.5], c.accent)))),
    // Bulging golden eyes on top of the head, with a sideways bar pupil (like a
    // real frog's), and the round eardrum behind each one.
    bigEyes: P('head', (c) => pair((s) => {
      const bulge = surface(onHead(2, -26, s * 13), 14);
      return [ball(bulge.at, 14, c.body), ...eye(bulge, [0.5, 0.25, 0.83 * s], 'bar', 1.35), onHeadPatch(-5, 5, s, [8.5, 8.5, 3], darker(c.body, 0.62))];
    })),
    // A wide mouth from cheek to cheek, two nostrils above it and a pale throat pouch below.
    wideMouth: P('head', (c) => [
      tube([onHead(18, 10, 22), onHead(29, 6, 10), onHead(31, 6, 0), onHead(29, 6, -10), onHead(18, 10, -22)], 1.6, OUTLINE),
      ...pair((s) => [dot(onHead(28, -4, s * 6))]),
      ball(onHead(10, 25), [15, 7, 16], c.belly),
    ]),

    // --- Porcupine ---
    // Quills all over the back, sides and the back of the head, evenly (from the
    // same spots as fur: js/render3d/fur-3d.js), swept back and bristling out:
    // dark, banded, with a pale tip. Longest on the back, short on the head.
    quills: P('body', (c) => AR.skinSpots3d({ body: 110, belly: 0, head: 36 })
      .filter((p) => (p.bone === 'head' ? p.out[0] < -0.15 : p.out[0] < 0.15 && p.out[1] > -0.45))
      .flatMap((p, i) => {
        const swept = lie(p.out, [-1, -0.25, 0]);
        const dir = swept.map((v, k) => v + p.out[k] * 0.9);
        const len = p.bone === 'head' ? 18 : 30 + 10 * Math.max(0, -p.out[0]);
        // The pale tip starts inside the dark shaft (where it is still thicker than the tip), so they join.
        const mid = p.at.map((v, k) => v + dir[k] * len * 0.5);
        return [
          cone(p.at, 3.4, len * 0.72, dir, i % 3 ? c.detail : c.accent, { bone: p.bone }),
          cone(mid, 1.6, len * 0.5, dir, QUILL_TIP, { ink: false, bone: p.bone }),
        ];
      })),
    // A blunt pale snout with a big dark nose and a few whiskers.
    nose: P('head', (c) => [
      ball(onHead(20, 8), [16, 12, 14], c.belly),
      ball(onHead(33, 5), [8, 7, 7], c.detail),
      ...pair((s) => swing('whisker', onHead(30, 9, s * 6), [3, 10].map((dy) => line([onHead(30, 9, s * 7), onHead(46, dy, s * 16)], 0.7)), s)),
    ]),

    // --- Elephant ---
    elephantTail: P('tail', (c) => [tube([at2d(-30, -56), at2d(-50, -28)], 2.8, c.body), ...fluffy(at2d(-52, -24), 6, c.accent, {}, 8)]),
    // Great flapping ears, fanned out to the sides.
    elephantEars: P('head', (c) => pair((s) => swing('ear', onHead(-10, -12, s * 22), [
      ball(onHead(-14, -2, s * 27), [26, 34, 4], c.body, { rot: [0, s * 0.35, 0] }),
      ball(onHead(-14, -2, s * 30), [17, 24, 2], c.accent, { rot: [0, s * 0.35, 0] }),
    ], s, 0.6))),
    // A long trunk, thick at the face and thinner to the curled-up tip,
    // wrinkled in rings along its length, with two nostrils at the end.
    trunk: P('head', (c) => swing('trunk', onHead(24, 6), [
      tube([onHead(22, 4), onHead(40, 8), onHead(48, 22)], 8, c.body),
      tube([onHead(48, 22), onHead(50, 36), onHead(56, 44)], 6, c.body),
      ...[[30, 6, 7.9, [1, -0.25, 0]], [37, 8, 7.7, [1, -0.5, 0]], [45, 15, 7.4, [0.6, -1, 0]], [49, 28, 6.4, [0.15, -1, 0]], [52, 38, 6, [0.6, -1, 0]]]
        .map(([dx, dy, r, axis]) => ring(onHead(dx, dy), r, 1, axis, darker(c.body, 0.82), { ink: false })),
      ball(onHead(57, 46), [7, 5, 7], c.belly),
      ...pair((s) => [dot(onHead(58, 50, s * 2.5), 1.4)]),
    ])),
    tusks: P('head', (c) => pair((s) => [cone(onHead(18, 14, s * 11), 4, 28, [0.7, -0.5, s * 0.15], c.detail)])),

    // --- Flamingo ---
    flamingoTail: P('tail', (c) => fan([-28, 72], [2.0, 2.25, 2.5, 2.75], 44, 13, [c.body, c.detail])),
    // A thick bent beak: pale to the bend, then a dark tip pointing down.
    bentBeak: P('head', (c) => [
      cone(onHead(20, 2), 10, 30, [1, -0.2, 0], c.detail),
      ball(onHead(46, 7), 7, c.detail),
      cone(onHead(47, 8), 7, 22, [0.25, -1, 0], c.accent),
    ]),
  });
})(window.AR = window.AR || {});

// ---- js/render3d/western-parts-3d.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The 3D look of the Western zodiac animals' parts (the 2D ones are in
// js/animals/western-parts.js; how 3D parts work: js/render3d/parts-3d.js).
(function (AR) {
  'use strict';

  const { ball, cone, tube, ring, fin, onHead, onHeadSkin, at2d, pair, band, swing, backFin, sideFins, maneLocks, darker, line, dot, flat, feather, bushy, hairTail, RIG, OUTLINE, WHITE } = AR.shapes3d;
  const P = AR.part3d;
  const { surface, eye } = AR.faceKit3d;

  // Nostrils on a muzzle (two dark dots), dx forward and dy down from the head's centre.
  const nostrils = (dx, dy) => pair((s) => [ball(onHead(dx, dy, s * 5), 2.5, OUTLINE)]);
  // A horse-like ear on each side.
  const ears = (c) => pair((s) => swing('ear', onHead(2, -22, s * 10), [cone(onHead(2, -22, s * 10), 6, 24, [0.1, 1, s * 0.2], c.body)], s, 0.6));

  // A wolf's ear, flat (about its base, up is +y), and the tufts of fur filling it.
  const WOLF_EAR = Object.freeze([[-14, 0], [-11, 14], [-5, 32], [0, 44], [5, 32], [11, 14], [14, 0]]);
  const WOLF_EAR_FUR = Object.freeze([[-9, 2], [-15, 6], [-9, 9], [-13, 15], [-7, 17], [-9, 24], [-4, 25], [-3, 34], [0, 38],
    [3, 34], [4, 25], [9, 24], [7, 17], [13, 15], [9, 9], [15, 6], [9, 2]]);

  // One finger of a pincer: a curved tube through `path`, then a dark pointed tip hooking along tipDir.
  const finger = (path, r, tipDir, color, tipColor) => [tube(path, r, color), cone(path[path.length - 1], r * 0.95, r * 2.6, tipDir, tipColor)];

  // Wool puffs spread over the body (a ring of them round the middle and over the top).
  const WOOL = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2;
    const up = i % 2 ? 0.45 : -0.1;
    return [Math.cos(a) * 30, RIG.body.y + up * 34, Math.sin(a) * 27];
  });

  const WESTERN = {
    // --- Ram (Aries) ---
    woolCoat: P('body', (c) => [
      ...WOOL.map((p) => ball(p, 13, c.body)),
      ball([RIG.body.x + 4, RIG.body.y - 2, 0], [26, 30, 26], c.belly),
      ...[-14, 0, 14].map((dx, i) => ball(onHead(dx - 4, -26, (i - 1) * 8), 11, c.body, { bone: 'head' })),
    ]),
    // Heavy horns curling round in a spiral by each ear, ridged.
    ramHorns: P('head', (c) => pair((s) => [
      ring(onHead(-12, -2, s * 25), 17, 5.5, [0, 0, 1], c.accent),
      ring(onHead(-12, -2, s * 29), 7, 3.6, [0, 0, 1], c.accent),
      ...[0.6, 1.6, 2.6].map((a) => ring(onHead(-12 + Math.cos(a) * 17, -2 - Math.sin(a) * 17, s * 25), 5.8, 1.2, [-Math.sin(a), -Math.cos(a), 0], c.detail)),
    ])),
    ramFace: P('head', (c) => [ball(onHead(22, 10), [13, 12, 12], c.accent), ...nostrils(33, 8)]),

    // --- Parrot (Gemini) ---
    // Long, bright tail feathers, sweeping down behind.
    parrotTail: P('tail', (c) => [[-2.17, 80, c.accent, 0], [-1.98, 70, c.body, 4], [-2.37, 64, c.belly, -4]]
      .flatMap(([a, len, color, z]) => feather([-26, 68, z], a, len, 13, color))),
    // A crest of feathers standing up and back from the crown.
    crest: P('head', (c) => swing('hair', onHead(-4, -30), [[-18, 2.37], [-10, 2.07], [-1, 1.82], [8, 1.57]].flatMap(([dx, a], i) =>
      feather(onHead(dx - Math.cos(a) * 14, -24, (i - 1.5) * 0.8), a, 34, 10, c.belly)))),
    // A big hooked beak: the curved top half over a small lower jaw, set in
    // the bare band of skin (the cere) at its base, with the nostrils in it.
    hookBeak: P('head', (c) => [
      ball(onHead(17, -3), [6, 9, 11], c.belly),
      ...pair((s) => [dot(onHead(22, -6, s * 4), 1.2)]),
      ball(onHead(24, 2), [12, 11, 10], c.detail),
      cone(onHead(30, 2), 9, 22, [0.6, -1, 0], c.detail),
      ball(onHead(23, 14), [8, 5, 8], darker(c.detail, 0.75)),
    ]),

    // --- Crab (Cancer) ---
    crabLegs: P('body', (c) => pair((s) => [0, 14, 28].map((dy) =>
      tube([[-12, 84 - dy, s * 18], [-28, 96 - dy * 1.4, s * 44], [-34, 60 - dy * 1.4, s * 56]], 2.8, c.body)))),
    // A crab's wide, flat shell over its body, spiked round the front edge, knobbly on top.
    carapace: P('body', (c) => [
      ball([2, 100, 0], [52, 20, 46], c.accent),
      ...[-1.2, -0.7, -0.25, 0.25, 0.7, 1.2].map((a) => cone([2 + Math.cos(a) * 49, 100, Math.sin(a) * 43], 5, 14, [Math.cos(a), 0.2, Math.sin(a)], c.accent)),
      ...[[-14, 112, 12], [6, 116, -8], [20, 110, 16], [-6, 114, -20]].map(([x, y, z]) => ball([x, y, z], [6, 3, 6], c.accent)),
    ]),
    // White eyeballs with dark beads on little stalks (instead of eyes on the head), bobbing like antennae.
    eyeStalks: P('head', (c) => pair((s) => {
      const tip = surface(onHead(8, -56, s * 13), 7);
      return swing('antenna', onHead(8, -22, s * 8), [
        tube([onHead(8, -22, s * 8), onHead(8, -50, s * 13)], 2.8, c.body), ball(tip.at, 7, WHITE), ...eye(tip, [0.6, 0.35, 0.72 * s], 'bead', 0.9),
      ], s);
    })),
    // Big pincers: two halves, open, on a thick wrist.
    pincers: P('body', (c) => pair((s) => [
      ball([56, 88, s * 22], [19, 10, 10], c.body, { rot: [0, 0, -0.35] }),
      ball([56, 110, s * 22], [21, 13, 11], c.body, { rot: [0, 0, 0.35] }),
      ball([40, 98, s * 21], 10, c.accent),
    ])),

    // --- Unicorn (Virgo) ---
    // A long flowing tail of many strands of hair, in two colours, fanned out.
    unicornTail: P('tail', (c) => hairTail([-30, 64], 50, c.accent, c.detail)),
    unicornMane: P('head', (c) => [...ears(c), ...maneLocks([c.accent, c.detail])]),
    // A long spiral horn.
    unicornHorn: P('head', (c) => {
      const dir = [0.4, 1, 0];
      const len = Math.hypot(...dir);
      const base = onHead(8, -26);
      return [
        cone(base, 8, 62, dir, c.detail),
        ...[0.15, 0.35, 0.55].map((t, i) => ring(base.map((v, k) => v + (dir[k] / len) * 62 * t), 7 * (1 - t) + 0.6, 1, [dir[0], dir[1], 0.3 * (i % 2 ? 1 : -1)], c.accent)),
      ];
    }),
    unicornMuzzle: P('head', (c) => [ball(onHead(24, 10), [16, 12, 13], c.belly), ...nostrils(36, 8)]),

    // --- Wolf (Libra) ---
    // Tall pointed ears, standing clear of the head (and of any mane), turned
    // forward and a little out: dark-rimmed outside, full of pale fluffy fur inside.
    wolfEars: P('head', (c) => pair((s) => {
      const base = onHead(0, -22, s * 13);
      const turn = Math.PI / 2 - s * 1.0;
      const n = [Math.sin(turn), 0, Math.cos(turn)]; // the way the ear's opening faces
      const along = (k) => base.map((v, i) => v + n[i] * k);
      const rot = [0, turn, s * 0.18]; // and leaning out
      return swing('ear', base, [
        cone(along(-3), 8, 38, [-0.05, 1, s * 0.25], c.body), // the back of the ear, for its thickness
        flat(along(-1), WOLF_EAR.map(([x, y]) => [x * 1.18, y * 1.08 - 1]), 3, darker(c.body, 0.5), rot), // the dark rim
        flat(along(0.6), WOLF_EAR, 4, c.body, rot),
        flat(along(3), WOLF_EAR_FUR, 1.5, c.belly, rot),
      ], s, 0.7);
    })),
    // A long tapering snout with a dark nose and a lip line, and a thick ruff
    // of fur fanning back from the cheeks.
    wolfSnout: P('head', (c) => [
      cone(onHead(14, 9), 13, 34, [1, -0.06, 0], c.belly),
      ball(onHead(24, 10), [16, 10, 12], c.belly),
      ball(onHead(46, 7), [6, 5, 6], c.detail),
      ...pair((s) => [
        line([onHead(46, 13), onHead(38, 15, s * 5), onHead(24, 16, s * 10)]),
        ...[[-6, 10, -0.4], [-2, 20, -0.9], [-10, 0, 0.1]].map(([dx, dy, up]) =>
          cone(onHead(dx, dy, s * 23), 9, 13, [-0.7, up, s * 0.6], c.body)),
      ]),
    ]),
    // A big bushy tail with a pale tip.
    // (Hanging down and back from the rump, as in 2D, the pale tip on its end.)
    wolfTail: P('tail', (c) => bushy([at2d(-28, -76), at2d(-46, -64), at2d(-63, -52), at2d(-78, -42), at2d(-88, -36)], [11, 15, 16, 14, 10], c.body, c.belly)),

    // --- Scorpion (Scorpio) ---
    stingerTail: P('tail', (c) => [
      tube([at2d(-30, -60), at2d(-72, -96), at2d(-68, -168), at2d(-22, -190)], 8, c.body),
      ...[[-54, -86], [-64, -122], [-56, -156], [-32, -180]].map(([x, y]) => ring(at2d(x, y), 8.5, 1.4, [1, 0.6, 0], c.accent)),
      cone(at2d(-10, -188), 6, 28, [1, 0.1, 0], c.accent),
    ]),
    armorBands: P('body', (c) => [40, 60, 80, 100].map((y) => band(y, 1.8, c.accent, -0.05))),
    // A scorpion's pincers: a jointed arm, a long swollen palm, and two curved,
    // pointed fingers that close on each other, dark at the tips.
    scorpionClaws: P('body', (c) => pair((s) => {
      const [x, y, z] = s > 0 ? [54, 88, 22] : [46, 108, -20]; // one each side, the far one higher (as in 2D)
      const tips = darker(c.body, 0.55);
      return [
        tube([[x - 26, y - 8, z * 0.7], [x - 16, y + 2, z * 0.9], [x - 8, y, z]], 4.5, c.body),
        ball([x - 2, y, z], [17, 11, 10], c.body, { rot: [0, 0, 0.08] }),
        ...finger([[x + 10, y + 5, z], [x + 22, y + 10, z], [x + 32, y + 5, z]], 3.8, [0.5, -1, 0], c.body, tips), // the fixed finger, on top
        ...finger([[x + 10, y - 5, z], [x + 21, y - 10, z], [x + 30, y - 5, z]], 3.3, [0.5, 1, 0], c.body, tips), // the moving one, below
      ];
    })),

    // --- Dolphin (Aquarius) ---
    // A thick, muscular tail narrowing to the stock, ending in broad flukes.
    dolphinTail: P('tail', (c) => [
      ball(at2d(-36, -60), [16, 13, 14], c.body),
      tube([at2d(-40, -62), at2d(-56, -58), at2d(-64, -42)], 10, c.body),
      tube([at2d(-62, -46), at2d(-68, -34)], 7, c.body),
      ball(at2d(-50, -52, 3), [9, 5, 9], c.belly), // the pale underside
      fin([[-66, 40], [-104, 58], [-94, 42], [-82, 32], [-100, 6], [-62, 22]], 0, 10, c.accent),
    ]),
    // A curved fin up from the back, behind the head.
    dolphinFin: P('body', (c) => [...backFin([[-12, 110], [-36, 138], [-62, 146], [-48, 120], [-36, 88]], c.accent), ...sideFins(c.accent)]),
    // A long beak, pale underneath, with the dolphin's curved smile along it, and a blowhole on top.
    dolphinBeak: P('head', (c) => [
      ball(onHead(34, 10), [16, 8, 9], c.body),
      ball(onHead(33, 14), [14, 4, 8], c.belly),
      line([onHead(48, 11), ...[[38, 13], [26, 11], [20, 8]].map(([dx, dy], i) => onHead(dx, dy, 7 + i * 2))]),
      line([onHead(48, 11), ...[[38, 13], [26, 11], [20, 8]].map(([dx, dy], i) => onHead(dx, dy, -7 - i * 2))]),
      ball(onHead(-2, -28), 3, c.accent),
    ]),

    // --- Fish (Pisces) ---
    fishTail: P('tail', (c) => [fin([[-28, 72], [-84, 114], [-64, 72], [-84, 30]], 0, 6, c.accent)]),
    // A spiky fan of a fin along the back.
    fishFin: P('body', (c) => [...backFin([[-10, 112], [-24, 148], [-34, 130], [-46, 150], [-50, 122], [-64, 132], [-50, 104], [-36, 86]], c.accent), ...sideFins(c.accent)]),
    // Pouting lips (upper and lower), and a curved gill cover on each cheek.
    fishLips: P('head', (c) => [
      ball(onHead(29, 9), [7, 4.5, 9], c.accent),
      ball(onHead(28, 15), [7, 4.5, 8], darker(c.accent, 0.85)),
      ...pair((s) => [-2, -9].map((dx, i) =>
        tube([[2, -16], [-5, 0], [2, 16]].map(([x, y]) => onHeadSkin(dx + x, y * (1 - i * 0.15), s)), 2.6 - i * 0.8, darker(c.accent, 0.7), { ink: false }))),
    ]),
  };

  AR.PARTS_3D = AR.addParts(AR.PARTS_3D, WESTERN);
})(window.AR = window.AR || {});

// ---- js/render3d/zodiac-parts-3d.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The 3D look of the Chinese zodiac animals' parts (the 2D ones are in
// js/animals/zodiac-parts.js; how 3D parts work: js/render3d/parts-3d.js).
(function (AR) {
  'use strict';

  const { ball, cone, tube, ring, box, onHead, onHeadSkin, at2d, pair, band, swing, maneLocks, darker, line, dot, fluffy, bushy, hairTail, OUTLINE, WHITE } = AR.shapes3d;
  const { surface, eyes, smile } = AR.faceKit3d;
  const P = AR.part3d;

  // A tail hanging from the rump with a shaggy tuft of hair on the end (the ox's).
  const tuftedTail = (c) => [tube([at2d(-30, -52), at2d(-50, -36), at2d(-56, -26)], 3, c.body), ...fluffy(at2d(-58, -20), 8, c.accent, {}, 10)];

  const ZODIAC = {
    // --- Rat ---
    // Big round ears, pink inside, standing up and out.
    roundEars: P('head', (c) => pair((s) => swing('ear', onHead(-2, -22, s * 14), [
      ball(onHead(-2, -32, s * 18), [17, 17, 4], c.body, { rot: [0, s * 0.3, 0] }),
      ball(onHead(-1, -32, s * 21), [10, 10, 2], c.accent, { rot: [0, s * 0.3, 0] }),
    ], s, 0.7))),
    // A long pointed snout, with a pink nose on the tip.
    ratSnout: P('head', (c) => [
      cone(onHead(8, 4), 16, 40, [1, -0.15, 0], c.body),
      ball(onHead(10, 5), [14, 15, 17], c.body),
      ball(onHead(47, 10), 5.5, c.accent),
    ]),
    // Long whiskers fanning out from the snout.
    whiskers: P('head', (c) => pair((s) => swing('whisker', onHead(36, 8, s * 6), [-6, 1, 8].map((dy) =>
      tube([onHead(34, 8, s * 7), onHead(48, (dy + 8) / 2, s * 17), onHead(62, dy, s * 25)], 0.9, c.detail)), s))),
    ratTail: P('tail', (c) => [
      tube([at2d(-30, -44), at2d(-62, -40), at2d(-70, -16), at2d(-96, -14)], 2.6, c.accent),
      tube([at2d(-96, -14), at2d(-112, -26)], 1.6, c.accent),
    ]),

    // --- Ox ---
    // Thick horns out to the sides and up, ridged at the base, tapering to dark tips.
    oxHorns: P('head', (c) => pair((s) => [
      tube([onHead(0, -22, s * 14), onHead(0, -27, s * 30)], 6, c.accent),
      tube([onHead(0, -27, s * 30), onHead(1, -30, s * 40), onHead(4, -48, s * 40)], 4.4, c.accent),
      cone(onHead(4, -47, s * 40), 4.4, 15, [0.25, 1, -s * 0.1], darker(c.accent, 0.55)),
      ...[19, 24].map((z) => ring(onHead(0, -24.5, s * z), 6.2, 1.1, [0, 0.2, s], darker(c.accent, 0.8), { ink: false })),
    ])),
    // A broad muzzle with a wet, darker nose pad and wide nostrils, a ring through it.
    noseRing: P('head', (c) => [
      ball(onHead(24, 10), [16, 13, 14], c.belly),
      ball(onHead(34, 8), [8, 8, 11], darker(c.belly, 0.72)),
      ...pair((s) => [ball(onHead(41, 7, s * 5), [1.6, 2.6, 2.4], OUTLINE, { ink: false })]),
      ring(onHead(40, 18), 6, 1.8, [0, 0, 1], c.detail),
    ]),
    tuftTail: P('tail', tuftedTail),

    // --- Tiger ---
    // Bold dark stripes round the body, alternately tilted, two of them doubled up.
    tigerStripes: P('body', (c) => [
      ...[40, 58, 76, 94, 110].map((y, i) => band(y, 3.6, c.accent, i % 2 ? 0.3 : -0.3)),
      ...[49, 85].map((y) => band(y, 2.4, c.accent, 0.05)),
    ]),
    // A pale muzzle with whisker dots and a nose; dark stripes over the brow and down the cheeks.
    tigerMuzzle: P('head', (c) => [
      ball(onHead(21, 11), [14, 10, 13], c.belly),
      cone(onHead(33, 1), 5, 6, [0, -1, 0], c.accent, { seg: 3 }),
      ...pair((s) => [
        ...[[20, 10], [24, 13], [20, 15]].map(([dx, dy]) => ball(onHead(dx + 4, dy, s * 11), 1.1, OUTLINE, { ink: false })),
        ...[[[-4, -27], [-1, -21], [2, -15]], [[-14, -22], [-10, -17], [-6, -12]], [[-20, 4], [-13, 4], [-6, 2]], [[-18, 14], [-12, 12], [-6, 9]]]
          .map((pts) => tube(pts.map(([dx, dy]) => onHeadSkin(dx, dy, s)), 2, c.accent, { ink: false })),
      ]),
      tube([[-2, -29], [5, -27], [12, -28]].map(([dx, dy]) => onHeadSkin(dx, dy, 1)), 2, c.accent, { ink: false }),
    ]),
    tigerTail: P('tail', (c) => [
      tube([at2d(-28, -50), at2d(-62, -46), at2d(-68, -94)], 4, c.body),
      ...[[-50, -48], [-64, -62], [-67, -80]].map(([x, y]) => ring(at2d(x, y), 4.2, 1.4, [1, 0.3, 0], c.accent)),
      ball(at2d(-68, -98), [6, 8, 6], c.accent),
    ]),

    // --- Rabbit ---
    // Long ears, standing tall, pink inside.
    longEars: P('head', (c) => pair((s) => swing('ear', onHead(2, -26, s * 11), [
      ball(onHead(2, -62, s * 11), [10, 36, 6], c.body, { rot: [s * -0.15, 0, -0.1] }),
      ball(onHead(4, -60, s * 15), [6, 26, 2], c.accent, { rot: [s * -0.15, 0, -0.1] }),
    ], s))),
    buckTeeth: P('head', (c) => [
      ball(onHead(28, 4), 5, c.accent), box(onHead(25, 19), [3, 11, 9], WHITE),
      ...pair((s) => swing('whisker', onHead(28, 6, s * 6), [0, 7].map((dy) => tube([onHead(27, 6, s * 7), onHead(50, dy, s * 18)], 0.7, c.detail)), s)),
    ]),
    // A round powder-puff of a tail, all fluff.
    puffTail: P('tail', (c) => [...fluffy(at2d(-38, -50), 14, c.belly, {}, 18), ...fluffy(at2d(-47, -55, 4), 7, c.belly, {}, 8)]),

    // --- Dragon ---
    // Branching antlers, three tines each.
    antlers: P('head', (c) => pair((s) => [
      tube([onHead(-4, -24, s * 10), onHead(-10, -46, s * 14), onHead(-18, -70, s * 16)], 3.2, c.detail),
      tube([onHead(-9, -42, s * 13), onHead(-28, -52, s * 20)], 2.4, c.detail),
      tube([onHead(-14, -58, s * 15), onHead(-4, -72, s * 17)], 2.2, c.detail),
    ])),
    // Long whiskers trailing from the nose, flowing back in the wind.
    dragonWhiskers: P('head', (c) => pair((s) => swing('whisker', onHead(26, 6, s * 8), [
      tube([onHead(26, 6, s * 8), onHead(50, 2, s * 20), onHead(62, 26, s * 26), onHead(54, 46, s * 28)], 1.8, c.detail),
    ], s))),
    // A long crocodile-like snout: bony brow ridges, flared nostrils on the
    // tip, a pale lower jaw with fangs.
    dragonSnout: P('head', (c) => [
      ball(onHead(30, 6), [28, 12, 17], c.body),
      ball(onHead(28, 16), [22, 6, 14], c.belly),
      ...pair((s) => [
        ball(onHead(52, 0, s * 6), [7, 6, 6], c.body),
        ball(onHead(57, 0, s * 6), 2, OUTLINE, { ink: false }),
        cone(onHead(40, 15, s * 9), 2.6, 9, [0, -1, 0], WHITE),
        ball(onHead(12, -15, s * 13), [11, 4, 6], c.accent, { rot: [0, 0, -0.15] }),
      ]),
    ]),
    // A flowing mane: flame-shaped tufts streaming back from the head, swaying.
    dragonMane: P('head', (c) => swing('hair', onHead(-20, 0), [[-18, -22, -2.5, 30], [-26, -6, -2.85, 34], [-26, 12, 2.95, 32], [-18, 28, 2.6, 26]]
      .flatMap(([dx, dy, a, len]) => [-1, 1].map((s) => cone(onHead(dx, dy, s * 10), 8, len, [Math.cos(a), -Math.sin(a), s * 0.3], c.accent))), 0, 0.5)),
    // A long tail sweeping back and up, ridged with spikes, ending in a tuft.
    dragonTail: P('tail', (c) => [
      tube([at2d(-24, -44), at2d(-60, -32), at2d(-88, -46), at2d(-96, -78)], 7, c.body),
      tube([at2d(-96, -78), at2d(-97, -92)], 4.5, c.body),
      ...[[-52, -38, -1.9], [-76, -42, -2.3], [-93, -64, -2.8]].map(([x, y, a]) => cone(at2d(x, y), 5, 16, [Math.cos(a), -Math.sin(a), 0], c.accent)),
      ...[-2.2, -1.6, -1.0].flatMap((a) => [-1, 1].map((s) => cone(at2d(-97, -92, s * 3), 5, 22, [Math.cos(a), -Math.sin(a), s * 0.2], c.accent))),
    ]),
    dragonSpines: P('body', (c) => [[-24, 116], [-32, 96], [-36, 74], [-34, 52], [-28, 32]].map(([x, y], i) =>
      cone([x + 4, y, 0], 9 - i * 0.6, 26 - i * 2, [-1, 0.25, 0], c.accent))),

    // --- Horse ---
    horseMane: P('head', (c) => [
      ...pair((s) => swing('ear', onHead(2, -22, s * 10), [cone(onHead(2, -22, s * 10), 6, 24, [0.1, 1, s * 0.2], c.body)], s, 0.6)),
      ...maneLocks([c.accent, c.accent]),
    ]),
    // A long face: a white blaze down the front, a long muzzle ending in a
    // soft darker nose with big nostrils, and the line of the mouth under it.
    longMuzzle: P('head', (c) => [
      ball(onHead(20, -12), [4, 12, 6], c.detail), // blaze
      ball(onHead(27, 8), [20, 13, 14], c.belly),
      ball(onHead(40, 10), [11, 12, 12], darker(c.belly, 0.85)),
      ...pair((s) => [ball(onHead(49, 6, s * 5), [1.6, 3, 2.4], OUTLINE, { ink: false })]),
      line([onHead(36, 19, 9), onHead(48, 17), onHead(36, 19, -9)], 1),
    ]),
    // A long flowing tail of many strands of hair, fanned.
    horseTail: P('tail', (c) => hairTail([-30, 64], 50, c.accent, darker(c.accent, 1.5))),

    // --- Goat ---
    // Horns sweeping up and back from the crown, curling down at the ends.
    curledHorns: P('head', (c) => pair((s) => [
      tube([onHead(-2, -24, s * 12), onHead(-16, -48, s * 18), onHead(-36, -44, s * 24), onHead(-42, -22, s * 26), onHead(-30, -10, s * 26)], 5.5, c.accent),
      ...[[-10, -40], [-24, -50], [-38, -36]].map(([dx, dy], i) => ring(onHead(dx, dy, s * (16 + i * 4)), 5.6, 1.2, [1, i === 1 ? 0 : 0.8, 0], c.detail)),
      // and a goat's ear sticking out sideways below each horn
      ...swing('ear', onHead(-4, -10, s * 24), [ball(onHead(-6, -8, s * 36), [7, 4, 14], c.body, { rot: [s * 0.3, 0, 0] })], s, 0.7),
    ])),
    // A narrow muzzle with slit nostrils, and a long pointed beard under the chin.
    goatBeard: P('head', (c) => [
      ball(onHead(24, 9), [13, 10, 11], c.body),
      ...pair((s) => [ball(onHead(36, 6, s * 4), [1.4, 2.6, 1.4], OUTLINE, { ink: false, rot: [0, 0, 0.5] })]),
      ...swing('hair', onHead(20, 16), [
        cone(onHead(18, 18), 8, 34, [-0.15, -1, 0], c.detail),
        cone(onHead(24, 16), 5, 24, [0.1, -1, 0], c.detail),
      ]),
    ]),
    // A short tail flicked up, shaggy at the end.
    goatTail: P('tail', (c) => [cone(at2d(-28, -78), 6, 14, [-0.6, 0.8, 0], c.body), ...fluffy(at2d(-38, -88), 6, c.body, {}, 8)]),

    // --- Monkey ---
    monkeyEars: P('head', (c) => pair((s) => swing('ear', onHead(-4, 0, s * 26), [
      ball(onHead(-4, 0, s * 31), [13, 13, 4], c.body),
      ball(onHead(-4, 0, s * 33), [7, 7, 2], c.belly),
    ], s, 0.5))),
    // A pale face patch with its own eyes and smile on it.
    monkeyFace: P('head', (c) => {
      const patch = surface(onHead(22, 4), [12, 19, 15]);
      return [
        ball(patch.at, patch.r, c.belly), ...eyes(patch, { dir: [0.6, 0.35, 0.72], size: 0.85 }), ...smile(patch, { y: -0.5, width: 0.35 }),
        ball(onHead(26, -10), [6, 3, 16], darker(c.belly, 0.9)), // the brow ridge over the eyes
        ...pair((s) => [dot(onHead(33, 5, s * 3), 1.2)]), // nostrils
      ];
    }),
    // A long tail curling up behind like a question mark.
    monkeyTail: P('tail', (c) => [
      tube([at2d(-30, -48), at2d(-62, -52), at2d(-82, -86), at2d(-80, -124), at2d(-58, -140), at2d(-46, -124)], 4, c.body),
      ball(at2d(-48, -122), 5, c.body),
    ]),

    // --- Dog ---
    // Long floppy ears hanging down the sides of the head.
    floppyEars: P('head', (c) => pair((s) => swing('ear', onHead(-4, -18, s * 22), [
      ball(onHead(-6, 4, s * 30), [12, 27, 5], c.accent, { rot: [0, 0, 0.25] }),
    ], s))),
    // A muzzle with a big wet nose (nostrils and all), the mouth line, and loose jowls.
    dogSnout: P('head', (c) => [
      ball(onHead(26, 10), [18, 11, 13], c.belly),
      ball(onHead(42, 6), [7, 5.5, 7.5], c.detail),
      ...pair((s) => [
        dot(onHead(48, 7, s * 2.6), 1.2),
        line([onHead(43, 11), onHead(42, 18), onHead(32, 19, s * 9)]),
        ball(onHead(30, 19, s * 9), [8, 6, 5], c.belly), // a jowl
      ]),
    ]),
    // A furry tail held up (it wags), pale at the tip.
    waggyTail: P('wag', (c) => bushy([at2d(-30, -68), at2d(-40, -78), at2d(-49, -89), at2d(-57, -100), at2d(-63, -110)], [7, 8.5, 9, 8, 6.5], c.body, c.belly)),
  };

  AR.PARTS_3D = AR.addParts(AR.PARTS_3D, ZODIAC);
})(window.AR = window.AR || {});

// ---- js/render3d/builds-3d.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The 3D shapes of each build's feet and hands (which animal has which build:
// js/animals/builds.js): hooves, paws with toes, thin bird feet, flippers,
// claws, an elephant's round toenailed feet, a snake's tail tip.
// The body animal (look.animal) decides; the fused-in animal adds its parts.
// Feet and hands are shapes (js/render3d/shapes-3d.js) around the end of the
// limb, facing right: x forward, y up, z towards the camera.
(function (AR) {
  'use strict';

  const { ball, cone, tube, ring } = AR.shapes3d;
  const HOOF = '#3b2a24';
  const NAIL = '#f1e7d4';
  const CLAW = '#fbf4e8';
  const HARD = Object.freeze({ coat: 'horn' }); // hooves, nails and claws: horn, not the animal's fur or scales

  const toes = (n, spread, make) => Array.from({ length: n }, (_, i) => make((i - (n - 1) / 2) * spread));

  // Feet: c is the foot colour (the animal's accent), body its body colour.
  const FEET = Object.freeze({
    paw: (c) => [ball([2, 0, 0], [12, 7, 10], c), ...toes(3, 5.5, (z) => ball([11, -1.5, z], 3.6, c))],
    hoof: (c, body) => [ball([3, 7, 0], [9, 4.5, 9], body), ball([3, 0, 0], [10, 7, 9], HOOF, HARD)],
    bird: (c) => [
      ...toes(3, 7, (z) => tube([[0, 0, 0], [17, -3, z * 1.1]], 2.4, c)),
      tube([[0, 0, 0], [-9, -3, 0]], 2.2, c),
    ],
    flipper: (c) => [ball([6, -1, 0], [17, 4.5, 13], c)],
    claw: (c) => [ball([2, 0, 0], [12, 7, 10], c), ...toes(3, 6, (z) => cone([11, -1, z], 2.4, 7, [1, -0.2, 0], CLAW, HARD))],
    stump: (c, body) => [ball([2, 1, 0], [14, 9, 13], body), ...toes(3, 7, (z) => ball([13, -2, z], 3.6, NAIL, HARD))],
    tailTip: (c, body) => [ball([-2, 0, 0], [10, 9, 9], body), cone([4, 0, 0], 8, 16, [1, 0.05, 0], body)], // the snake's tail, whipping out
  });

  // Hands: the end of the arm (a punch lands with it).
  const HANDS = Object.freeze({
    paw: (c) => [ball([0, 0, 0], 10, c)],
    hoof: (c, body) => [ball([0, 2, 0], [8, 7, 8], body), ball([2, -4, 0], [8, 6, 8], HOOF, HARD)],
    wing: (c) => [ball([2, 0, 0], [14, 9, 4], c), ball([10, -2, 0], [7, 5, 3], c)],
    fin: (c) => [ball([2, 0, 0], [13, 6, 9], c)],
    claw: (c) => [ball([0, 0, 0], 9.5, c), ...toes(2, 7, (z) => cone([8, 1, z], 2.2, 7, [1, 0.1, 0], CLAW, HARD))],
    stump: (c) => [ball([0, 0, 0], 11.5, c)],
  });

  AR.LIMB_ENDS_3D = Object.freeze({ FEET, HANDS });
  // The builds themselves (which animal has which) are shared with 2D: js/animals/builds.js.
  AR.build3d = AR.buildOf;

  // A snake's coiled tail, which it rests on instead of legs: rings piled up
  // under the body, and the end curling out behind.
  AR.coil3d = (c) => [
    ring([0, 9, 0], 25, 10, [0, 1, 0], c.body),
    ring([3, 27, 0], 20, 9.5, [0.08, 1, 0], c.body),
    tube([[-22, 8, -10], [-40, 6, -6], [-52, 12, 4]], 7, c.body),
    tube([[-52, 12, 4], [-58, 22, 10], [-54, 30, 12]], 4.5, c.body),
  ];

  // The shapes of a foot and a hand for this look, in its colours.
  AR.limbEnds3d = function (look) {
    const b = AR.build3d(look.animal);
    const c = look.colors;
    return Object.freeze({
      foot: Object.freeze(FEET[b.feet](c.accent, c.body)),
      hand: Object.freeze(HANDS[b.hands](c.body, c.body)),
      leg: b.leg,
      arm: b.arm,
    });
  };
})(window.AR = window.AR || {});

// ---- js/render3d/marks-3d.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Fight marks in 3D (the rules: js/combat/injuries.js): bruises, scrapes and
// scratches lying flat on the skin where the hits landed, on the side facing
// the camera. As plain shapes (js/render3d/shapes-3d.js); rig-3d.js shows them.
//   AR.markShapes3d(mark) -> { bone, shapes }   for the head or body
//   AR.legMarkShapes3d(mark, r) -> shapes        around (0, 0, 0) on a leg of radius r
// And bandages on injured parts: a headband (dazed), wraps round the chest
// (cracked ribs), a wrap round the hurt leg:
//   AR.bandageShapes3d(injury) -> { bone, shapes } or null (the leg's: legBandageShapes3d)
//   AR.legBandageShapes3d(r) -> shapes   around a leg of radius r running along y
(function (AR) {
  'use strict';

  const { ball, tube, ring, band, RIG } = AR.shapes3d;
  const BANDAGE = '#f4efe2';
  const TAPE = '#c9bfa8';
  const { HEAD, surface, onSurface, outward } = AR.faceKit3d;
  const BODY = surface([RIG.body.x, RIG.body.y, 0], [RIG.body.rx, RIG.body.ry, RIG.body.rz]);
  const COLORS = Object.freeze({ bruise: ['#8c5aa8', '#6c3f8c'], scrape: ['#d65a56', '#b23c3a'], scratch: ['#b3263b'] });
  const LIFT = 0.5; // off the skin, so it never flickers into it
  // Where on each part marks go: a direction out of it (near side), spread by u, v.
  const SPOTS = Object.freeze({
    head: { s: HEAD, dir: (u, v) => [-0.2 + u * 0.35, -0.1 + v * 0.3, 0.9] },
    body: { s: BODY, dir: (u, v) => [0.1 + u * 0.4, v * 0.45, 0.85] },
  });

  const add = (a, b) => a.map((v, i) => v + b[i]);
  const times = (v, k) => v.map((x) => x * k);
  const unit = (v) => times(v, 1 / Math.hypot(...v));
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  // One mark at point p, lying flat against a surface facing n.
  function markAt(m, p, n) {
    const s = m.size;
    const at = add(p, times(n, LIFT));
    const flat = { face: n, ink: false };
    const [main, second] = COLORS[m.kind];
    if (m.kind === 'bruise') return [ball(at, [7 * s, 5 * s, 0.8], main, flat), ball(add(at, times(n, 0.3)), [4 * s, 3 * s, 0.8], second, flat)];
    const side = unit(cross(n, [0, 1, 0]).some((v) => v !== 0) ? cross(n, [0, 1, 0]) : [1, 0, 0]);
    const upward = unit(cross(side, n));
    const on = (a, b) => add(at, add(times(side, a * s), times(upward, b * s)));
    // Scrape: a ragged row of raw patches, darker in the middle.
    if (m.kind === 'scrape') {
      return [
        ball(on(-4, 1), [4.5 * s, 3 * s, 0.8], main, flat),
        ball(on(1, -0.5), [5 * s, 3.5 * s, 0.8], main, flat),
        ball(on(5.5, -2), [3 * s, 2.2 * s, 0.8], main, flat),
        ball(add(on(0, 0), times(n, 0.3)), [2.2 * s, 1.6 * s, 0.8], second, flat),
      ];
    }
    // Scratch: three thin claw lines, slanting across.
    const along = unit(add(side, times(upward, 0.8)));
    const apart = unit(add(upward, times(side, -0.8)));
    return [-1, 0, 1].map((k) => {
      const mid = add(at, times(apart, k * 3));
      return tube([add(mid, times(along, -5 * s)), add(mid, times(along, 5 * s))], 0.9, main, { ink: false });
    });
  }

  AR.markShapes3d = function (m) {
    const spot = SPOTS[m.zone];
    const dir = spot.dir(m.u, m.v);
    return { bone: m.zone === 'head' ? 'head' : 'body', shapes: markAt(m, onSurface(spot.s, dir), outward(spot.s, dir)) };
  };

  AR.legMarkShapes3d = (m, r) => markAt(m, [0, 0, r], [0, 0, 1]);

  // A headband: up on the forehead (above the eyes), down at the back where it is knotted, with two loose ends.
  const HEAD_Y = HEAD.at[1] + 10; // above the head's middle, under the ears
  const HEADBAND_R = Math.sqrt(HEAD.r[0] ** 2 - 10 ** 2) + 1;
  const HEADBAND_TILT = 0.25;
  AR.bandageShapes3d = function (injury) {
    if (injury === 'dazed') {
      const knot = [HEAD.at[0] - HEADBAND_R, HEAD_Y - HEADBAND_R * HEADBAND_TILT, 0];
      return { bone: 'head', shapes: [
        ring([HEAD.at[0], HEAD_Y, 0], HEADBAND_R, 3.4, [-HEADBAND_TILT, 1, 0], BANDAGE),
        ball(knot, [4, 4.5, 5], BANDAGE),
        tube([knot, add(knot, [-9, -9, 4])], 2, BANDAGE),
        tube([knot, add(knot, [-11, -2, -4])], 2, BANDAGE),
      ] };
    }
    if (injury === 'ribs') {
      return { bone: 'body', shapes: [band(RIG.body.y + 8, 4, BANDAGE, 0.12), band(RIG.body.y - 8, 4, BANDAGE, -0.12)] };
    }
    return null; // the leg's wrap moves with the leg: legBandageShapes3d
  };

  AR.legBandageShapes3d = (r) => [
    ...[-5, 0, 5].map((y) => ring([0, y, 0], r + 0.6, 3, [0, 1, 0], BANDAGE)),
    tube([[r + 2.5, -6, 2], [r + 2.5, 6, -2]], 0.8, TAPE, { ink: false }),
  ];
})(window.AR = window.AR || {});

// ---- js/render3d/coat-3d.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Coats: the fine texture on a 3D animal's skin, so it isn't smooth plastic:
// strands of fur, curls of wool, rows of feathers, scales, wrinkly skin,
// sleek skin, hard shell, the grain of horn and beak, the rays of a fin.
// Each coat is a small tiling picture, drawn here as plain numbers (made the
// same every time, no image files): how much it darkens the part's colour at
// each point. js/render3d/three-build.js lays it on as a texture and as
// bumps, so the light catches the strands and scales.
//   AR.coatOf(animalId)       -> the coat of its body
//   AR.coatOfPart(name)       -> a part's own coat (horns, fins...), or null: the body's
//   AR.coatPixels(kind)       -> Uint8Array, COAT_SIZE x COAT_SIZE, 255 = the colour itself
//   AR.COAT_REPEAT[kind]      -> how many times it tiles round a ball (across, down)
(function (AR) {
  'use strict';

  const SIZE = 128;
  AR.COAT_SIZE = SIZE;

  const BODY = Object.freeze({
    fur: ['lion', 'tiger', 'rabbit', 'dog', 'wolf', 'monkey', 'rat', 'ox', 'horse', 'goat', 'unicorn', 'porcupine'],
    wool: ['ram'],
    feathers: ['chicken', 'parrot', 'flamingo'],
    scales: ['snake', 'dragon', 'fish'],
    skin: ['pig', 'elephant', 'frog', 'turtle'],
    sleek: ['shark', 'dolphin'],
    shell: ['crab', 'scorpion'],
  });
  const PARTS = Object.freeze({
    horn: ['turtleBeak', 'oxHorns', 'curledHorns', 'ramHorns', 'antlers', 'unicornHorn', 'tusks', 'beak', 'hookBeak', 'bentBeak', 'quills', 'dragonSpines'],
    shell: ['shell', 'carapace', 'pincers', 'crabLegs', 'stingerTail', 'armorBands', 'scorpionClaws'],
    fin: ['dorsalFin', 'sharkTail', 'dolphinFin', 'dolphinTail', 'fishFin', 'fishTail'],
    feathers: ['wings', 'tailFeathers', 'flamingoTail', 'parrotTail', 'crest'],
    fur: ['mane', 'dragonMane', 'horseMane', 'unicornMane', 'horseTail', 'unicornTail', 'goatBeard', 'wolfTail', 'waggyTail', 'puffTail', 'tuftTail', 'lionTail', 'tigerTail'],
    wool: ['woolCoat'],
    scales: ['stripes', 'hood', 'snakeSnout'],
    skin: ['comb', 'wattle', 'snout', 'trunk', 'elephantEars'],
  });
  const byName = (table) => new Map(Object.entries(table).flatMap(([kind, names]) => names.map((n) => [n, kind])));
  const BODY_OF = byName(BODY);
  const PART_OF = byName(PARTS);

  // vane: a single feather's (js/render3d/shapes-3d.js feather), named by the shape itself.
  AR.COATS = Object.freeze([...new Set([...Object.keys(BODY), ...Object.keys(PARTS), 'vane'])]);
  AR.coatOf = (animalId) => BODY_OF.get(animalId) || 'fur';
  AR.coatOfPart = (name) => PART_OF.get(name) || null;

  // Round a ball, a tile is about square when it tiles twice as often across as down.
  AR.COAT_REPEAT = Object.freeze({
    fur: [6, 3], wool: [5, 2.5], feathers: [3, 2], scales: [4, 2], skin: [3, 1.5],
    sleek: [2, 1], shell: [3, 1.5], horn: [1, 3], fin: [1, 1], vane: [1, 1],
  });

  // ---- Drawing on a tiling picture of brightness (1: the colour, less: darker) ----
  function canvas(base) {
    const px = new Float32Array(SIZE * SIZE).fill(base);
    const wrap = (v) => ((Math.round(v) % SIZE) + SIZE) % SIZE;
    const set = (x, y, v, blend = 1) => {
      const i = wrap(y) * SIZE + wrap(x);
      px[i] = px[i] * (1 - blend) + v * blend;
    };
    const line = (x0, y0, x1, y1, v0, v1 = v0) => {
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
      for (let k = 0; k <= n; k++) set(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, v0 + ((v1 - v0) * k) / n, 0.8);
    };
    const dot = (x, y, r, v) => {
      for (let dy = -Math.ceil(r); dy <= r; dy++) for (let dx = -Math.ceil(r); dx <= r; dx++) {
        const d = Math.hypot(dx, dy) / r;
        if (d <= 1) set(x + dx, y + dy, v, 1 - d * d);
      }
    };
    return { px, set, line, dot };
  }
  // Seeded, so every coat comes out the same on every computer (and in the tests).
  const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  // Rows of overlapping rounded tips (feathers, scales): cell w x h (each dividing the tile,
  // so it tiles without a seam), every other row shifted half a cell.
  function scallops(w, h, { edge, shaft = 0, shine = 0 }) {
    const c = canvas(1);
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const row = Math.floor(y / h);
      const u = (((x + (row % 2) * (w / 2)) % w) - w / 2) / (w / 2); // -1..1 across the cell
      const v = (y % h) / h;                                         // 0 (top) .. 1 (the tip)
      const d = Math.hypot(u, v);                                    // 1: the rounded edge
      let b = 1 - edge * smooth(0.75, 1, d) - shine * v * 0.5 + shine * 0.25;
      if (shaft && Math.abs(u) < 0.12) b -= shaft * (1 - v);
      c.px[y * SIZE + x] = b;
    }
    return c.px;
  }

  const DRAW = {
    // Thousands of short strands hanging down, darker at the root, light at the tip.
    fur() {
      const c = canvas(0.9);
      const rand = seeded(11);
      for (let n = 0; n < 2600; n++) {
        const [x, y] = [rand() * SIZE, rand() * SIZE];
        const a = Math.PI / 2 + (rand() - 0.5) * 0.5;
        const len = 7 + rand() * 9;
        c.line(x, y, x + Math.cos(a) * len, y + Math.sin(a) * len, 0.66 + rand() * 0.1, 0.98 + rand() * 0.02);
      }
      return c.px;
    },
    // Tight little curls.
    wool() {
      const c = canvas(0.86);
      const rand = seeded(23);
      for (let n = 0; n < 260; n++) {
        const [x, y, r] = [rand() * SIZE, rand() * SIZE, 3 + rand() * 3];
        c.dot(x, y, r, 1);
        for (let k = 0; k < 18; k++) c.set(x + Math.cos(k / 2.9) * r, y + Math.sin(k / 2.9) * r, 0.7, 0.6);
      }
      return c.px;
    },
    feathers: () => scallops(32, 32, { edge: 0.24, shaft: 0.1, shine: 0.18 }),
    scales: () => scallops(32, 16, { edge: 0.28, shine: 0.14 }),
    // Pores and soft creases.
    skin() {
      const c = canvas(0.95);
      const rand = seeded(37);
      for (let n = 0; n < 700; n++) c.dot(rand() * SIZE, rand() * SIZE, 0.6 + rand() * 0.8, 0.8);
      for (let n = 0; n < 22; n++) {
        const [x, y, len] = [rand() * SIZE, rand() * SIZE, 14 + rand() * 30];
        let [px, py] = [x, y];
        for (let k = 1; k <= len; k++) {
          const [nx, ny] = [x + k, y + Math.sin(k * 0.25 + n) * 2];
          c.line(px, py, nx, ny, 0.8);
          [px, py] = [nx, ny];
        }
      }
      return c.px;
    },
    // Sleek skin (sharks, dolphins): a soft dappling and a faint sheen.
    sleek() {
      const c = canvas(1);
      const rand = seeded(41);
      for (let n = 0; n < 90; n++) c.dot(rand() * SIZE, rand() * SIZE, 5 + rand() * 8, 0.9 + rand() * 0.05);
      for (let n = 0; n < 300; n++) c.dot(rand() * SIZE, rand() * SIZE, 0.7, 0.86);
      return c.px;
    },
    // A hard shell: pitted, with ridges across.
    shell() {
      const c = canvas(0.96);
      const rand = seeded(53);
      for (let y = 0; y < SIZE; y += 16) for (let x = 0; x < SIZE; x++) { c.set(x, y, 0.72, 0.9); c.set(x, y + 1, 1, 0.6); }
      for (let n = 0; n < 500; n++) c.dot(rand() * SIZE, rand() * SIZE, 0.6 + rand() * 0.7, 0.8);
      return c.px;
    },
    // Horn and beak: growth rings round it, and fine streaks along it.
    horn() {
      const c = canvas(0.95);
      const rand = seeded(67);
      for (let y = 0; y < SIZE; y += 8) for (let x = 0; x < SIZE; x++) c.set(x, y + Math.sin(x * 0.1) * 1.5, 0.76, 0.85);
      for (let n = 0; n < 60; n++) {
        const x = rand() * SIZE;
        c.line(x, rand() * SIZE, x, rand() * SIZE, 0.88);
      }
      return c.px;
    },
    // A feather's vane: fine barbs slanting out from the shaft, now and then
    // parted (as real feathers split), with a soft sheen along them.
    vane() {
      const c = canvas(0.97);
      const rand = seeded(79);
      for (let y = -SIZE; y < SIZE * 2; y += 4) { // 4 divides the tile, so no seam
        const v = rand() < 0.08 ? 0.62 : 0.8 + rand() * 0.06; // a parting, now and then
        c.line(0, y, SIZE, y + SIZE * 0.5, v);
      }
      return c.px;
    },
    // A fin: rays fanning out to its edge.
    fin() {
      const c = canvas(1);
      for (let x = 0; x < SIZE; x += 10) for (let y = 0; y < SIZE; y++) { c.set(x, y, 0.74, 0.9); c.set(x + 1, y, 0.86, 0.7); }
      return c.px;
    },
  };

  const made = new Map();
  AR.coatPixels = function (kind) {
    if (!DRAW[kind]) throw new Error(`Unknown coat: ${kind}`);
    if (!made.has(kind)) {
      const px = DRAW[kind]();
      made.set(kind, Uint8Array.from(px, (v) => Math.round(255 * Math.min(1, Math.max(0, v)))));
    }
    return made.get(kind);
  };
})(window.AR = window.AR || {});

// ---- js/render3d/animal-model.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// A fighter's 3D model and pose, as plain data (shapes: js/render3d/shapes-3d.js).
//   AR.animalModel3d(look) -> { shapes, limbs }   built once per fighter
//   AR.pose3d(f)          -> where everything is this frame
// The model is the shared skeleton (body, belly, head), a cute face
// (js/render3d/face-3d.js), tufts of fur if it is furry (feathers on a bird), plus the 3D
// versions of the animal's parts (js/render3d/*parts-3d.js), in the colours
// of the animal each part came from (and its colour skin). Arms and legs
// bend every frame, so they are listed as limbs, not shapes. The pose comes
// from the same rules as the 2D drawing (AR.animalPose), so a punch, kick,
// block or knockout looks the same in both.
// Each shape carries its coat (js/render3d/coat-3d.js): the body's fur,
// feathers or scales, or a part's own (horn, shell, fin); eyes, teeth and
// other small or shiny bits stay bare.
(function (AR) {
  'use strict';

  const { ball, RIG, WHITE, OUTLINE } = AR.shapes3d;

  const bare = (s) => s.eye || s.shine || s.face || s.show || s.ink === false || s.color === WHITE || s.color === OUTLINE;
  // A shape that names its own coat (a feather's vane) keeps it.
  const withCoat = (coat) => (s) => (bare(s) || s.coat ? s : Object.freeze({ ...s, coat }));

  // Feet and hands wear the coat too, a furry animal's with tufts round its
  // ankles and wrists (js/render3d/fur-3d.js); hooves and claws keep their horn.
  const coatEnds = (ends, look, coat) => Object.freeze({
    ...ends,
    foot: Object.freeze([...ends.foot, ...AR.furCuffs(look, 'foot', ends.leg)].map(withCoat(coat))),
    hand: Object.freeze([...ends.hand, ...AR.furCuffs(look, 'hand', ends.arm)].map(withCoat(coat))),
  });

  AR.animalModel3d = function (look) {
    const c = look.colors;
    const parts = ['back', 'mid', 'face'].flatMap((layer) => look.layers[layer]);
    const coat = AR.coatOf(look.animal);
    // The skin always wears the coat, even in white (a white chicken is still feathered).
    const skin = (s) => Object.freeze({ ...s, coat });
    const shapes = [
      ...[
        ball([RIG.body.x, RIG.body.y, 0], [RIG.body.rx, RIG.body.ry, RIG.body.rz], c.body),
        ball([RIG.body.x + 14, RIG.body.y - 6, 0], [22, 30, 25], c.belly),
        ball([RIG.head.x, RIG.head.y, 0], RIG.head.r, c.body, { bone: 'head' }),
        ...AR.fur3d(look), // tufts of fur, on a furry animal (js/render3d/fur-3d.js)
        ...AR.feathers3d(look), // or feathers all over, on a bird (js/render3d/feathers-3d.js)
      ].map(skin),
      ...[
        ...AR.face3d(look),
        ...(AR.build3d(look.animal).coil ? AR.coil3d(c) : []), // a snake rests on its coiled tail
      ].map(withCoat(coat)),
      ...parts.flatMap(({ name, colors }) => AR.PARTS_3D[name](colors).map(withCoat(AR.coatOfPart(name) || coat))),
    ].map((s) => (s.bone ? s : Object.freeze({ ...s, bone: 'body' })));
    return Object.freeze({
      shapes: Object.freeze(shapes),
      coat, // the arms' and legs' coat
      // Limb colours: legs and arms in the body colour, with feet in the accent.
      limbs: Object.freeze({ leg: c.body, foot: c.accent, arm: c.body, hand: c.body }),
      // Its own feet and hands (hooves, paws, bird feet...) and limb thickness (builds-3d.js).
      ends: coatEnds(AR.limbEnds3d(look), look, coat),
    });
  };

  const REST_HAND = Object.freeze([22, 72]);
  const GUARDING = new Set(['block', 'blockstun']);

  // From a 2D pose point [x, y down] to 3D (y up) at depth z.
  const up = ([x, y], z) => [x, -y, z];

  AR.pose3d = function (f) {
    const p = AR.animalPose(f);
    const R = AR.ANIMAL_RIG;
    // Legs: far one (index 0) and near one (index 1, the one that kicks).
    const legs = R.hips.map((hx, i) => {
      const side = i === 0 ? -1 : 1;
      const foot = AR.animalFoot(p, hx, i);
      const z = side * RIG.hipZ;
      return Object.freeze({ from: [hx * 0.4, RIG.hipY, z], to: up(foot, z) });
    });
    // Arms: the near one punches and throws; the far one rests, or guards too.
    const farHand = GUARDING.has(f.state) || p.both ? up(p.hand, 0) : [REST_HAND[0], REST_HAND[1], 0];
    const arms = [-1, 1].map((side) => {
      const z = side * RIG.shoulderZ;
      const hand = side > 0 ? up(p.hand, z) : [farHand[0], farHand[1], z];
      return Object.freeze({ from: [RIG.shoulder[0], RIG.shoulder[1], z], to: hand });
    });
    return Object.freeze({
      kicking: Boolean(p.kick), // a snake's tail only shows whipping out to kick
      lean: p.lean,
      bob: -p.bob,       // 2D bob is downwards
      spin: p.spin,
      lying: p.lying,
      legs: Object.freeze(legs),
      arms: Object.freeze(arms),
      flap: f.grounded ? 0 : Math.sin(f.age * 0.6) * 0.6,
      wag: Math.sin(f.age * 0.4) * 0.35,
      tongue: f.age % 90 <= 25,
      eyes: f.state !== 'ko',
      flash: f.flash > 0,
    });
  };
})(window.AR = window.AR || {});

// ---- js/render3d/stages-3d.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The 3D versions of the stages (the 2D ones are in js/world/stages/), as plain
// data, in the same colours. The fight happens on the 2D game's line
// (x 0-1280, depth 0); scenery stands behind it (negative z) and around it.
// Units: game pixels, x across as in 2D, y UP from the floor, z depth.
//   sky   - colour stops from the top down (as the 2D sky)
//   fog   - fades far things into the horizon colour
//   floor - its top and edge colours
//   light - sky and ground tint, and the sun's colour
//   props() - scenery shapes (js/render3d/shapes-3d.js); glow: true for lit-up things
(function (AR) {
  'use strict';

  const { ball, cone, tube, box, fin } = AR.shapes3d;
  const { jitter } = AR.scenery;
  const glow = { glow: true };

  // Positions every `step` across the scenery's width (it reaches well past the arena).
  const across = (step, from = -900, to = 2200) => {
    const xs = [];
    for (let x = from; x <= to; x += step) xs.push(x);
    return xs;
  };

  // Rolling hills far behind: big squashed balls half under the floor.
  const hills = (color, z, height, width, step, salt) => across(step, -1600, 2900).map((x, i) =>
    ball([x + jitter(i, salt) * step * 0.4, 0, z], [width, height * (0.7 + jitter(i, salt + 1) * 0.5), width * 0.6], color));

  function farm() {
    const barn = (x, z) => [
      box([x, 110, z], [300, 220, 220], '#5a1f2a'),
      fin([[x - 170, 220], [x, 300], [x + 170, 220]], z, 240, '#5a1f2a'),
      box([x, 55, z + 112], [60, 100, 4], '#2b0f15'),
    ];
    const fence = (z) => [
      ...across(90, -700, 2000).map((x) => box([x, 45, z], [14, 90, 14], '#7a4a2a')),
      box([640, 72, z], [2700, 10, 6], '#7a4a2a'),
      box([640, 38, z], [2700, 10, 6], '#7a4a2a'),
    ];
    return [
      ...hills('#7c3f5e', -2800, 420, 700, 900, 1),
      ...hills('#4f6b3a', -1700, 200, 520, 640, 2),
      ball([1100, 520, -3200], 160, '#fff0b8', glow),
      ...barn(180, -760),
      ...fence(-300),
      ...[[1180, -520], [1320, -640]].map(([x, z]) => ball([x, 50, z], [70, 60, 55], '#e0b450')), // haystacks
    ];
  }

  function beach() {
    const palm = (x, z, lean) => [
      tube([[x, 0, z], [x + lean * 0.4, 150, z], [x + lean, 290, z]], 12, '#8a5a32'),
      ...[0, 1.25, 2.5, 3.75, 5].map((a) => ball([x + lean + Math.cos(a) * 60, 290, z + Math.sin(a) * 60], [80, 12, 26], '#3e9b4a', { rot: [0, -a, -0.25] })),
      ...[-10, 12].map((dx) => ball([x + lean + dx, 278, z + 10], 10, '#6b4423')),
    ];
    return [
      box([640, -2, -2300], [9000, 8, 3800], '#2a7fc9'),
      ball([1900, 0, -3600], [600, 130, 300], '#3f8a5a'),
      ball([980, 560, -3400], 120, '#fff6c8', glow),
      ...palm(60, -420, 60),
      ...palm(1260, -520, -70),
      tube([[860, 0, -480], [860, 210, -480]], 4, '#efe6d8'),
      cone([860, 200, -480], 130, 50, [0, 1, 0], '#ef4b4b'),
      ...[[300, -200], [700, -340], [1000, -260]].map(([x, z]) => ball([x, 2, z], [9, 3, 6], '#f7c6b8')), // shells
    ];
  }

  function snow() {
    const mountain = (x, z, h, r, color) => [cone([x, 0, z], r, h, [0, 1, 0], color, { seg: 6 }),
      cone([x, h * 0.68, z], r * 0.32, h * 0.32, [0, 1, 0], '#f4f8ff', { seg: 6 })];
    const pine = (x, z, size) => [
      tube([[x, 0, z], [x, 40 * size, z]], 9 * size, '#6b4423'),
      cone([x, 30 * size, z], 70 * size, 190 * size, [0, 1, 0], '#2e5a48', { seg: 7 }),
      cone([x, 160 * size, z], 26 * size, 60 * size, [0, 1, 0], '#f4f8ff', { seg: 7 }),
    ];
    return [
      ...across(1100, -1500, 2900).flatMap((x, i) => mountain(x + jitter(i, 3) * 300, -3600, 1300 + jitter(i, 4) * 500, 900, '#8ea3c4')),
      ...across(900, -1100, 2500).flatMap((x, i) => mountain(x + 400, -2600, 800 + jitter(i, 5) * 300, 620, '#6f86ab')),
      ball([1050, 600, -3300], 90, '#fffbea', glow),
      ...[[-60, -520, 1], [140, -760, 1.3], [1180, -600, 1.1], [1380, -880, 1.4], [420, -1100, 1.2], [900, -1200, 1.5]]
        .flatMap(([x, z, s]) => pine(x, z, s)),
    ];
  }

  function temple() {
    const pillar = (x, z) => [
      tube([[x, 0, z], [x, 420, z]], 28, '#8c2a2a'),
      box([x, 8, z], [80, 16, 80], '#3a1a2a'),
      box([x, 420, z], [86, 18, 86], '#f2b544'),
    ];
    const lantern = (x, z) => [tube([[x, 450, z], [x, 360, z]], 1.5, '#3a1a2a'), ball([x, 340, z], [18, 22, 18], '#d8343a', glow),
      ball([x, 318, z], [8, 4, 8], '#f2b544')];
    return [
      ...hills('#1c1238', -2400, 380, 700, 900, 6),
      ball([300, 640, -3300], 130, '#fff4d6', glow),
      ...[-140, 260, 1020, 1420].flatMap((x) => pillar(x, -560)),
      box([640, 440, -560], [1900, 30, 240], '#b8323a'),
      box([640, 470, -560], [1700, 30, 200], '#8c2a2a'),
      ...[100, 440, 840, 1180].flatMap((x) => lantern(x, -480)),
      ...Array.from({ length: 40 }, (_, i) => ball([jitter(i, 7) * 6000 - 2400, 700 + jitter(i, 8) * 1600, -3800], 6, '#fff6d8', glow)), // stars
    ];
  }

  function reef() {
    const branch = (x, z, color, size) => [
      tube([[x, 0, z], [x, 120 * size, z]], 10 * size, color),
      tube([[x, 60 * size, z], [x - 50 * size, 130 * size, z]], 8 * size, color),
      tube([[x, 80 * size, z], [x + 46 * size, 150 * size, z]], 7 * size, color),
    ];
    const weed = (x, z, h) => tube([[x, 0, z], [x + 20, h * 0.35, z], [x - 20, h * 0.7, z], [x + 10, h, z]], 6, '#2fa36b');
    return [
      ...hills('#0f4c73', -2000, 320, 600, 760, 9),
      ...[[40, -420, '#ff7aa8', 1.2], [380, -700, '#c68cff', 1], [1160, -480, '#ff7aa8', 1.3], [900, -900, '#c68cff', 1.1]]
        .flatMap(([x, z, color, size]) => branch(x, z, color, size)),
      ...[[-140, -520], [700, -560], [1420, -700]].map(([x, z]) => ball([x, 0, z], [70, 52, 60], '#ff9f43')), // brain coral
      ...[[220, -380, 220], [560, -820, 300], [1060, -360, 240], [1300, -1000, 320]].map(([x, z, h]) => weed(x, z, h)),
      ...Array.from({ length: 16 }, (_, i) => ball([jitter(i, 10) * 2400 - 560, 120 + jitter(i, 11) * 500, -300 - jitter(i, 12) * 900], 6 + jitter(i, 13) * 8, '#bff4ff', glow)), // bubbles
    ];
  }

  const stage = (s) => Object.freeze(s);
  AR.STAGES_3D = Object.freeze({
    farm: stage({ sky: [[0, '#3b2a6b'], [0.55, '#e86a4a'], [1, '#ffc56b']], fog: '#e89a6a', floor: { top: '#a5673a', side: '#5c3519' },
      light: { sky: '#ffd9b0', ground: '#5a2f3a', sun: '#fff0c8' }, props: farm }),
    beach: stage({ sky: [[0, '#2f8fe0'], [0.6, '#7cc8ff'], [1, '#d8f1ff']], fog: '#bfe6ff', floor: { top: '#f3d796', side: '#d4a55e' },
      light: { sky: '#e6f6ff', ground: '#c9a46a', sun: '#ffffff' }, props: beach }),
    snow: stage({ sky: [[0, '#5d7fb8'], [0.6, '#b8d3f0'], [1, '#eaf4ff']], fog: '#dce9f8', floor: { top: '#f4f8ff', side: '#c4d3ea' },
      light: { sky: '#eef5ff', ground: '#8ea3c4', sun: '#fffbea' }, props: snow }),
    temple: stage({ sky: [[0, '#0b0d2e'], [0.6, '#2a1850'], [1, '#5a2a5e']], fog: '#3a2050', floor: { top: '#7a6a7c', side: '#3b2e40' },
      light: { sky: '#b8a8ff', ground: '#3a1a2a', sun: '#ffe2b0' }, props: temple }),
    reef: stage({ sky: [[0, '#4fd0e8'], [0.5, '#1b8fbf'], [1, '#0d5a8a']], fog: '#1b7fae', floor: { top: '#e8d49a', side: '#b39558' },
      light: { sky: '#bff4ff', ground: '#0d5a8a', sun: '#e6fbff' }, props: reef }),
  });
})(window.AR = window.AR || {});

// ---- js/render3d/platforms-3d.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The floating platforms in 3D, one style per stage (the stage's platform.kind,
// the same styles as the 2D ones in js/world/scenery.js):
//   planks    - wooden boards across two beams (the farm)
//   driftwood - a raft of three logs tied with rope (the beach)
//   ice       - an ice ledge with a snow cap and icicles (the snow)
//   stone     - stone blocks with a gold trim (the temple)
//   coral     - a coral shelf with bumps and little branches (the reef)
// Plain shapes (js/render3d/shapes-3d.js) in game pixels, x across, y UP from
// the floor, z towards the camera, listed from the back to the front: they are
// drawn in that order and never hide a fighter (js/render3d/stage-3d.js).
// Every style's top is level with where the fighters stand on it.
// Walking round in 3D the platforms are round (AR.ROUND_PLATFORMS, a disc and
// a ring): AR.roundPlatform3d builds them as flat slabs cut in wedges, in the
// stage's platform colours, with a trim round each edge.
(function (AR) {
  'use strict';

  const { box, ball, cone, tube, ring, fin } = AR.shapes3d;
  const { GROUND_Y } = AR.config;
  const SIZE = Object.freeze({ thick: 21, depth: 150 });
  const D = SIZE.depth / 2;

  // Evenly spaced positions from a to b, `step` apart (centred).
  function along(a, b, step) {
    const n = Math.max(1, Math.floor((b - a) / step));
    const start = a + (b - a - (n - 1) * step) / 2;
    return Array.from({ length: n }, (_, i) => start + i * step);
  }
  const wobble = (i) => [0, 6, 3, 9][i % 4]; // a little irregular, the same every time

  const STYLES = {
    planks(p, c, top, w, x) {
      return [
        ...[-D + 18, D - 18].map((z) => box([x, top - 16, z], [w - 10, 10, 14], c.under)), // beams
        ...along(p.x1, p.x2, 32).map((bx, i) => box([bx, top - 4.5, 0], [29, 9, SIZE.depth], i % 2 ? c.side : c.top)),
        box([x, top - 12, D - 4], [w - 10, 6, 6], c.under),
      ];
    },
    driftwood(p, c, top, w, x) {
      const log = (z, color) => tube([[p.x1 + 8, top - 10, z], [p.x2 - 8, top - 10, z]], 10, color);
      return [
        log(-45, c.side), log(0, c.top), log(45, c.side),
        ...[p.x1 + 32, p.x2 - 32].map((rx) => box([rx, top - 10, 0], [6, 22, 112], c.under)), // rope ties
      ];
    },
    ice(p, c, top, w, x) {
      return [
        box([x, top - SIZE.thick / 2, 0], [w, SIZE.thick, SIZE.depth], c.side),
        box([x, top - 3, 0], [w + 6, 6, SIZE.depth + 6], c.top), // snow cap
        ...along(p.x1 + 6, p.x2 - 6, 26).map((ix, i) => cone([ix, top - SIZE.thick, D - 8], 4.5, 10 + wobble(i) * 1.5, [0, -1, 0], c.side)),
        ...along(p.x1 + 10, p.x2 - 10, 40).map((sx, i) => ball([sx, top - 3, D + 2], [14, 4 + wobble(i) / 3, 6], c.top)), // snow lumps
      ];
    },
    stone(p, c, top, w, x) {
      const blocks = along(p.x1, p.x2, 50);
      return [
        ...blocks.map((bx, i) => box([bx, top - SIZE.thick / 2 - 2, 0], [47, SIZE.thick - 4, SIZE.depth], i % 2 ? c.side : c.under)),
        box([x, top - 2.5, 0], [w + 4, 5, SIZE.depth + 4], c.top), // gold trim along the top
        box([x, top - SIZE.thick + 1, D + 1], [w, 3, 3], c.top),
      ];
    },
    coral(p, c, top, w, x) {
      return [
        box([x, top - 12, 0], [w, 18, SIZE.depth], c.side),
        ...along(p.x1 + 20, p.x2 - 20, 56).map((bx, i) => tube([[bx, top - 20, D - 20], [bx + 4, top - 34 - wobble(i), D - 16], [bx - 6, top - 42 - wobble(i), D - 14]], 3.5, c.under)),
        ...along(p.x1 + 8, p.x2 - 8, 30).flatMap((bx, i) => [
          ball([bx, top - 4, -D + 14], [15, 6 + wobble(i) / 3, 14], i % 2 ? c.top : c.side),
          ball([bx + 10, top - 4, D - 14], [15, 6 + wobble(i + 1) / 3, 14], i % 2 ? c.side : c.top),
        ]),
      ];
    },
  };

  AR.PLATFORM_STYLES_3D = Object.freeze(Object.keys(STYLES));
  const WEDGE = 110; // about how wide each wedge of a round platform is, at its outer edge (game pixels)
  const LIE_FLAT = [-Math.PI / 2, 0, 0]; // turns a flat outline (x, y) to lie on the ground (x, -z)
  const TRIM = 6; // the edge trims' thickness

  // A round slab from radius r1 (0: a full disc) to r2, its top at height y
  // (2D, y down), round the platform's middle (x = W/2, z = 0): wedges in
  // turn of the stage's top and side colours, a trim round each edge.
  function roundSlab(r1, r2, y, look) {
    const top = GROUND_Y - y;
    const count = Math.max(8, Math.ceil((2 * Math.PI * r2) / WEDGE));
    const at = [AR.config.WIDTH / 2, top - SIZE.thick / 2, 0];
    const point = (r, a) => [r * Math.cos(a), -r * Math.sin(a)]; // on the ground (x, z) as the outline's (x, y)
    const wedges = Array.from({ length: count }, (_, k) => {
      const [a0, a1] = [(k / count) * Math.PI * 2, ((k + 1) / count) * Math.PI * 2];
      const pts = r1 > 0 ? [point(r1, a0), point(r2, a0), point(r2, a1), point(r1, a1)] : [[0, 0], point(r2, a0), point(r2, a1)];
      return fin(pts, 0, SIZE.thick, k % 2 ? look.side : look.top, { at, rot: LIE_FLAT });
    });
    const trims = [r2, ...(r1 > 0 ? [r1] : [])].map((r) => ring([at[0], top - 2, 0], r, TRIM, [0, 1, 0], look.under));
    return [...wedges, ...trims];
  }

  // The round platforms: [{ index (the rules' platform it is: 0 the ring, 1 the disc), shapes }].
  AR.roundPlatform3d = function (look) {
    const { disc, ring: band } = AR.ROUND_PLATFORMS;
    return [{ index: 0, shapes: roundSlab(band.inner, band.outer, band.y, look) },
      { index: 1, shapes: roundSlab(0, disc.r, disc.y, look) }];
  };

  // One platform's shapes, back to front. p: { x1, x2, y } (2D, y down); look: the stage's platform look.
  AR.platform3d = function (p, look) {
    const style = STYLES[look.kind] || STYLES.planks;
    return style(p, look, GROUND_Y - p.y, p.x2 - p.x1, (p.x1 + p.x2) / 2)
      .slice().sort((a, b) => depthOf(a) - depthOf(b));
  };
  // How far forward a shape reaches (its front), for drawing back to front.
  function depthOf(s) {
    if (s.shape === 'box') return s.at[2] + s.size[2] / 2;
    if (s.shape === 'tube') return Math.max(...s.path.map((pt) => pt[2])) + s.r;
    if (s.shape === 'ball') return s.at[2] + [s.r].flat()[2 % [s.r].flat().length];
    return s.at[2];
  }
})(window.AR = window.AR || {});

// ---- js/render3d/camera-3d.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The 3D camera, as plain maths. The fight stays on the 2D game's flat line
// (depth 0); 3D world units are 100 game pixels, x centred on the arena, y up
// from the floor. The camera looks straight along the depth (never tilted),
// so the fight's line shows on screen as a plain scale-and-shift of the 2D
// game: that is how 2D effects (sparks, projectiles, tags) are drawn on top
// in exactly the right place (affine()).
// It eases towards the fighters: between them, pulling back as they spread out.
// First person (eyes()): the camera is inside the player's head instead,
// looking at the foe, so the picture is no longer flat: the 2D effects are
// then placed one by one (js/render3d/fight-3d.js).
// Third person (behind()): the same, but from behind the player's shoulder,
// so the player's own animal shows in front, fighting the foe beyond it.
(function (AR) {
  'use strict';

  const { WIDTH: W, HEIGHT: H, GROUND_Y } = AR.config;
  const U = 0.01;          // world units per game pixel
  const FOV = 30;          // vertical field of view, degrees
  const EASE = 0.08;       // share of the way to its target each frame
  const NEAR = 8.5;        // closest distance (fighters side by side)
  const FAR = 13;          // farthest distance
  const SPREAD = 0.55;     // extra distance per unit between the fighters
  const HEIGHT = 1.75;     // how high the camera looks (units above the floor)
  const MAX_SIDE = 3;      // how far it follows sideways from the middle
  const LIFT = 0.5;        // how much it rises to follow a fighter up high

  const clamp = AR.math.clamp;
  // First person, in game pixels: eye height, how far behind the head's
  // centre the camera sits (so the arms show), where on the foe it looks, and
  // the nearest the foe counts as "ahead" (closer, it looks straight on), and
  // the nearest the eyes come to the foe: up close they draw back (the
  // player's own body is hidden), so the foe stays in view instead of filling it.
  const EYES = Object.freeze({ fov: 70, height: 128, back: 48, aim: 95, ahead: 70, ease: 0.3, view: 210 });
  // Third person, in game pixels: how far behind the player, how high above
  // its feet and how far out to the side (over its shoulder) the camera sits,
  // where it looks (past the player, at the foe's chest), and how fast it follows.
  const BEHIND = Object.freeze({ fov: 55, back: 270, height: 265, side: 190, aim: 80, ahead: 70, reach: 160, ease: 0.12 });

  AR.camera3d = Object.freeze({
    U,
    FOV,

    // A game position (x, y down) as a 3D point [x, y, z] (z in game pixels too).
    toWorld: (x, y, z = 0) => [(x - W / 2) * U, (GROUND_Y - y) * U, z * U],

    // Where the camera wants to be for these fighters: { x, y, d (distance) }.
    target(fighters) {
      const xs = fighters.map((f) => f.x);
      const mid = (Math.min(...xs) + Math.max(...xs)) / 2;
      const gap = (Math.max(...xs) - Math.min(...xs)) * U;
      const highest = Math.max(...fighters.map((f) => (GROUND_Y - f.y) * U));
      return {
        x: clamp((mid - W / 2) * U, -MAX_SIDE, MAX_SIDE),
        y: HEIGHT + Math.max(0, highest - 1.6) * LIFT,
        d: clamp(NEAR + gap * SPREAD, NEAR, FAR),
      };
    },

    EYES,

    // First person: where player `me`'s eyes are and what they look at (the
    // foe's chest), as world points { from, to }. `bob`: how far the body is
    // lowered (a crouching attack), in game pixels.
    eyes(me, foe, bob = 0) {
      const ahead = Math.abs(foe.x - me.x) >= EYES.ahead ? Math.sign(foe.x - me.x) : me.facing;
      const eyeY = me.y - EYES.height + bob;
      const back = Math.max(EYES.back, EYES.view - Math.abs(foe.x - me.x));
      const from = AR.camera3d.toWorld(me.x - ahead * back, eyeY);
      const to = Math.abs(foe.x - me.x) >= EYES.ahead
        ? AR.camera3d.toWorld(foe.x, foe.y - EYES.aim)
        : AR.camera3d.toWorld(me.x + ahead * 300, eyeY + 20);
      return { from, to };
    },

    BEHIND,

    // Third person: where the camera is and what it looks at, as world points
    // { from, to }: behind `me` (on the side away from the foe), looking at
    // the foe, or straight ahead past `me` when the foe is very close. side: how
    // far out to the side (towards the screen; negative: the far side).
    behind(me, foe, bob = 0, side = BEHIND.side) {
      const gap = Math.abs(foe.x - me.x);
      const ahead = gap >= BEHIND.ahead ? Math.sign(foe.x - me.x) : me.facing;
      const from = AR.camera3d.toWorld(me.x - ahead * BEHIND.back, me.y - BEHIND.height + bob, side);
      const lookX = me.x + ahead * Math.max(gap, BEHIND.reach);
      const to = AR.camera3d.toWorld(lookX, Math.min(foe.y, me.y) - BEHIND.aim + bob);
      return { from, to };
    },

    // One frame of easing from `cam` towards `goal` (a new object).
    ease: (cam, goal, k = EASE) => ({ x: cam.x + (goal.x - cam.x) * k, y: cam.y + (goal.y - cam.y) * k, d: cam.d + (goal.d - cam.d) * k }),

    // How the fight's line (depth 0) lands on screen, in game coordinates, for a
    // view `viewH` game pixels tall: game (x, y) shows at (k x + ex, k y + ey).
    affine(cam, viewH = H) {
      const f = viewH / 2 / (Math.tan((FOV * Math.PI) / 360) * cam.d); // pixels per world unit
      const k = U * f;
      return { k, ex: W / 2 - (W / 2) * k - cam.x * f, ey: H / 2 - GROUND_Y * k + cam.y * f };
    },
  });
})(window.AR = window.AR || {});

// ---- js/render3d/three-loader.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Loads Three.js (js/vendor/three/, MIT licence: the free 3D drawing library)
// from this site, only when the 3D mode is first played, so 2D players never
// download it. It is the only file that names the library.
(function (AR) {
  'use strict';

  const LIBRARY = 'js/vendor/three/three.min.js';
  let loading = null;

  // Resolves to the THREE library, or rejects if it can't load.
  AR.loadThree = function (doc = document) {
    if (window.THREE) return Promise.resolve(window.THREE);
    loading ||= new Promise((resolve, reject) => {
      const s = doc.createElement('script');
      s.src = LIBRARY;
      s.addEventListener('load', () => (window.THREE ? resolve(window.THREE) : reject(new Error('3D could not start.'))));
      s.addEventListener('error', () => { loading = null; reject(new Error('3D could not load. Check your connection.')); });
      doc.head.append(s);
    });
    return loading;
  };
})(window.AR = window.AR || {});

// ---- js/render3d/three-build.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Turns the 3D mode's shapes (plain data, js/render3d/shapes-3d.js) into
// Three.js meshes. T is the THREE library (js/render3d/three-loader.js).
// Animals get a cartoon look: shading in 3 steps (light, middle, dark) instead
// of a smooth blend, and a dark ink outline, made by drawing a slightly bigger,
// inside-out copy of each part behind it so only its edge shows. Tiny bits
// (eyes, cheeks, nostrils, thin stripes) get no outline, so they stay clean.
// Each animal part wears its coat (fur, feathers, scales...: js/render3d/coat-3d.js)
// as a texture and as fine bumps, so it is not smooth like plastic.
// Scenery uses flat shading (a toy, low-poly look). Shapes with the same colour
// and look share one material, and spheres share one geometry, which keeps phones fast.
(function (AR) {
  'use strict';

  // Drawing order: scenery first, then platforms, shadows, and the fighters on top.
  AR.RENDER_ORDER = Object.freeze({ scenery: 0, platform: 1, shadow: 2, fighter: 3 });

  const UP = [0, 1, 0];
  const Z_AXIS = [0, 0, 1];
  const TUBE_STEPS = 16;
  const FIN_TILE = 40;
  const TOON_STEPS = Object.freeze([150, 205, 255]); // the 3 shading steps, dark to light (of 255)
  const COAT_BUMP = 1.2; // how deep a coat's strands and scales look
  AR.INK_3D = Object.freeze({ width: 2.4, color: AR.shapes3d.OUTLINE }); // outline thickness, game pixels

  // Whether a shape gets an outline: not eyes, cheeks or other tiny or flat bits.
  AR.inked3d = function (s) {
    if (s.ink === false || s.soft || s.eye || s.face || s.show) return false; // soft: fur, with no hard edge
    if (s.shape === 'ball') return Math.max(...(Array.isArray(s.r) ? s.r : [s.r])) >= 4.5;
    if (s.shape === 'tube') return s.r >= 2;
    if (s.shape === 'cone') return s.r >= 3;
    if (s.shape === 'ring') return s.tube >= 3;
    if (s.shape === 'box') return Math.min(...s.size) >= 4;
    return true; // fins
  };

  // Materials by colour and look. toon: an animal's cartoon shading (coat: its texture); flat: scenery;
  // glow: lit-up things (sun, lanterns, eyes); under: never hides what is drawn
  // after it (the platforms, which fighters pass in front of).
  AR.createMaterials3d = function (T) {
    const made = new Map();
    let steps = null; // the toon shading's steps, as a tiny picture
    const toonSteps = () => {
      if (!steps) {
        steps = new T.DataTexture(new Uint8Array(TOON_STEPS), TOON_STEPS.length, 1, T.RedFormat);
        steps.minFilter = T.NearestFilter;
        steps.magFilter = T.NearestFilter;
        steps.needsUpdate = true;
      }
      return steps;
    };
    // Each coat as a tiling texture, made once (grey: it darkens the colour where the picture is dark).
    const coats = new Map();
    const coatTexture = (kind) => {
      if (!coats.has(kind)) {
        const grey = AR.coatPixels(kind);
        const rgba = new Uint8Array(grey.length * 4);
        grey.forEach((g, i) => rgba.set([g, g, g, 255], i * 4));
        const tex = new T.DataTexture(rgba, AR.COAT_SIZE, AR.COAT_SIZE, T.RGBAFormat);
        tex.wrapS = T.RepeatWrapping;
        tex.wrapT = T.RepeatWrapping;
        tex.repeat.set(...AR.COAT_REPEAT[kind]);
        tex.magFilter = T.LinearFilter;
        tex.minFilter = T.LinearMipmapLinearFilter;
        tex.generateMipmaps = true;
        tex.needsUpdate = true;
        coats.set(kind, tex);
      }
      return coats.get(kind);
    };
    const build = (color, { flat, glow, under, toon, coat }) => {
      if (glow) return new T.MeshBasicMaterial({ color, fog: false });
      if (toon && coat) {
        const tex = coatTexture(coat);
        return new T.MeshToonMaterial({ color, gradientMap: toonSteps(), map: tex, bumpMap: tex, bumpScale: COAT_BUMP });
      }
      if (toon) return new T.MeshToonMaterial({ color, gradientMap: toonSteps() });
      return new T.MeshLambertMaterial({ color, flatShading: flat, depthWrite: !under });
    };
    const get = (color, { flat = false, glow = false, under = false, toon = false, coat = null } = {}) => {
      const key = `${color}|${flat}|${glow}|${under}|${toon}|${coat}`;
      if (!made.has(key)) made.set(key, build(color, { flat, glow, under, toon, coat }));
      return made.get(key);
    };
    // The outline: dark, and only its inside (back faces) drawn.
    const ink = () => {
      if (!made.has('ink')) made.set('ink', new T.MeshBasicMaterial({ color: AR.INK_3D.color, side: T.BackSide }));
      return made.get('ink');
    };
    return {
      get,
      ink,
      all: () => [...made.values()],
      dispose() {
        for (const m of made.values()) m.dispose();
        made.clear();
        steps?.dispose();
        steps = null;
        for (const tex of coats.values()) tex.dispose();
        coats.clear();
      },
    };
  };

  // Geometries made here, so they can all be freed together.
  AR.createGeometries3d = function (T) {
    const made = [];
    const keep = (g) => { made.push(g); return g; };
    const sphere = keep(new T.SphereGeometry(1, 18, 14));
    const lowSphere = keep(new T.SphereGeometry(1, 9, 7));
    const cylinder = keep(new T.CylinderGeometry(1, 1, 1, 10));
    const tuft = keep(new T.ConeGeometry(1, 1, 8)); // one for every soft tuft of fur, stretched to size
    return {
      keep,
      tuft,
      sphere: (flat) => (flat ? lowSphere : sphere),
      cylinder,
      dispose() { for (const g of made) g.dispose(); made.length = 0; },
    };
  };

  const vec = (T, [x, y, z]) => new T.Vector3(x, y, z);
  // Turns `obj` so its local `from` axis points along `dir`.
  function aim(T, obj, dir, from = UP) {
    const d = vec(T, dir);
    if (d.lengthSq() === 0) return;
    obj.quaternion.setFromUnitVectors(vec(T, from), d.normalize());
  }

  // A straight rod from a to b (a unit cylinder, stretched and turned).
  AR.placeRod3d = function (T, mesh, a, b, r) {
    const dir = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const len = Math.hypot(...dir) || 0.001;
    mesh.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    mesh.scale.set(r, len, r);
    aim(T, mesh, dir);
  };

  // Outlines on stretched meshes (a ball, or a limb's rod): a copy inside it,
  // stretched by `grow` on each axis so the edge is `width` thick all round.
  AR.addInk3d = function (T, mesh, geometry, ink, grow) {
    const hull = new T.Mesh(geometry, ink);
    hull.scale.set(...grow);
    mesh.add(hull);
    return hull;
  };
  const growBy = (radii, w) => radii.map((r) => (r + w) / r);

  // Each builder: (T, shape, material, geometries, flat, ink) where ink is the
  // outline material, or null for none.
  const W = () => AR.INK_3D.width;
  const BUILD = {
    ball(T, s, mat, geo, flat, ink) {
      const m = new T.Mesh(geo.sphere(flat), mat);
      const r = Array.isArray(s.r) ? s.r : [s.r, s.r, s.r];
      m.scale.set(...r);
      m.position.set(...s.at);
      if (s.rot) m.rotation.set(...s.rot);
      if (s.face) aim(T, m, s.face, Z_AXIS); // lie flat against the surface
      if (ink) AR.addInk3d(T, m, geo.sphere(flat), ink, growBy(r, W()));
      return m;
    },
    cone(T, s, mat, geo, flat, ink) {
      const seg = s.seg || 12;
      const m = s.soft ? new T.Mesh(geo.tuft, mat) : new T.Mesh(geo.keep(new T.ConeGeometry(s.r, s.h, seg)), mat);
      if (s.soft) m.scale.set(s.r, s.h, s.r);
      const d = vec(T, s.dir).normalize();
      m.position.set(s.at[0] + d.x * s.h / 2, s.at[1] + d.y * s.h / 2, s.at[2] + d.z * s.h / 2);
      aim(T, m, s.dir);
      if (ink) m.add(new T.Mesh(geo.keep(new T.ConeGeometry(s.r + W(), s.h + W() * 2, seg)), ink));
      return m;
    },
    tube(T, s, mat, geo, flat, ink) {
      const group = new T.Group();
      if (s.path.length === 2) {
        const rod = new T.Mesh(geo.cylinder, mat);
        AR.placeRod3d(T, rod, s.path[0], s.path[1], s.r);
        if (ink) AR.addInk3d(T, rod, geo.cylinder, ink, [(s.r + W()) / s.r, 1, (s.r + W()) / s.r]);
        group.add(rod);
      } else {
        const curve = new T.CatmullRomCurve3(s.path.map((p) => vec(T, p)));
        group.add(new T.Mesh(geo.keep(new T.TubeGeometry(curve, TUBE_STEPS, s.r, 8, false)), mat));
        if (ink) group.add(new T.Mesh(geo.keep(new T.TubeGeometry(curve, TUBE_STEPS, s.r + W(), 8, false)), ink));
      }
      for (const end of [s.path[0], s.path[s.path.length - 1]]) { // rounded ends
        const cap = new T.Mesh(geo.sphere(false), mat);
        cap.scale.set(s.r, s.r, s.r);
        cap.position.set(...end);
        if (ink) AR.addInk3d(T, cap, geo.sphere(false), ink, growBy([s.r, s.r, s.r], W()));
        group.add(cap);
      }
      return group;
    },
    box(T, s, mat, geo, flat, ink) {
      const m = new T.Mesh(geo.keep(new T.BoxGeometry(...s.size)), mat);
      m.position.set(...s.at);
      if (s.rot) m.rotation.set(...s.rot);
      if (ink) m.add(new T.Mesh(geo.keep(new T.BoxGeometry(...s.size.map((v) => v + W() * 2))), ink));
      return m;
    },
    ring(T, s, mat, geo, flat, ink) {
      const m = new T.Mesh(geo.keep(new T.TorusGeometry(s.r, s.tube, 8, 24)), mat);
      m.position.set(...s.at);
      aim(T, m, s.axis, Z_AXIS);
      if (ink) m.add(new T.Mesh(geo.keep(new T.TorusGeometry(s.r, s.tube + W(), 8, 24)), ink));
      return m;
    },
    fin(T, s, mat, geo, flat, ink) {
      const outline = new T.Shape(s.pts.map(([x, y]) => new T.Vector2(x, y)));
      const shape = geo.keep(new T.ExtrudeGeometry(outline, { depth: s.depth, bevelEnabled: false }));
      const uv = shape.attributes.uv;
      for (let i = 0; i < uv.array.length; i++) uv.array[i] /= FIN_TILE; // its coat tiles once per FIN_TILE pixels
      shape.translate(0, 0, -s.depth / 2); // centred on its depth
      const m = new T.Mesh(shape, mat);
      if (s.at) { // its points are about `at`, and it is turned by rot (ears, feathers)
        m.position.set(...s.at);
        if (s.rot) m.rotation.set(...s.rot);
      } else m.position.set(0, 0, s.z);
      if (ink) { // the same outline, bevelled out by the ink's width on every side
        const bevel = { depth: s.depth, bevelEnabled: true, bevelThickness: W(), bevelSize: W(), bevelSegments: 1 };
        m.add(new T.Mesh(geo.keep(new T.ExtrudeGeometry(outline, bevel).translate(0, 0, -s.depth / 2)), ink));
      }
      return m;
    },
  };

  // One shape as a mesh (or a small group). matFor(shape) picks its material;
  // ink: the outline material, for shapes that get one (AR.inked3d), or null.
  AR.mesh3d = function (T, shape, matFor, geo, flat = false, ink = null) {
    const obj = BUILD[shape.shape](T, shape, matFor(shape), geo, flat, ink && AR.inked3d(shape) ? ink : null);
    obj.userData.show = shape.show || null;
    return obj;
  };
})(window.AR = window.AR || {});

// ---- js/render3d/alive-3d.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// What makes a 3D fighter feel alive (the picture only: the fight is untouched).
//   blink - every 2 to 5 seconds the eyes squash shut for a moment
//   squash and stretch - the body breathes standing still, bounces as it
//     walks, stretches as it leaps, squashes as it lands, and scrunches when
//     hit or using a skill. Height goes up as width goes down, so it keeps
//     its size, like a water balloon.
// AR.createAlive3d(rand) -> { update(f) -> { blink: 0 (open) .. 1 (shut), sx, sy } }
// Time is the fighter's own frame count (f.age), so it runs at game speed
// however fast the screen draws.
(function (AR) {
  'use strict';

  const BLINK = Object.freeze({ every: 120, spread: 180, frames: 8 }); // 2 + 0..3 seconds; shut for 8 frames
  const LAND_FRAMES = 9;
  const STRETCH = Object.freeze({
    land: 0.18, rise: 1.1, fall: 1.03, walk: 0.05, breathe: 0.022, hit: 0.92, skill: 0.93, attack: 0.97,
  });
  const BREATHING = new Set(['idle', 'block']);
  const HURT = new Set(['hitstun', 'blockstun']);

  // How tall the body is this frame (1 = as built).
  function height(f, landing) {
    if (f.state === 'ko') return 1;
    if (landing > 0) return 1 - STRETCH.land * (landing / LAND_FRAMES);
    if (!f.grounded) return f.vy < 0 ? STRETCH.rise : STRETCH.fall;
    if (f.state === 'walk') return 1 + STRETCH.walk * Math.abs(Math.sin(f.age * 0.25));
    if (BREATHING.has(f.state)) return 1 + STRETCH.breathe * Math.sin(f.age * 0.07);
    if (HURT.has(f.state)) return STRETCH.hit;
    if (f.state === 'special') return STRETCH.skill;
    if (f.state === 'attack') return STRETCH.attack;
    return 1;
  }

  AR.createAlive3d = function (rand = Math.random) {
    let nextBlink = null;
    let lastAge = null;
    let wasGrounded = true;
    let landing = 0;
    const later = (age) => age + BLINK.every + rand() * BLINK.spread;

    return {
      update(f) {
        const age = f.age;
        if (lastAge === null || age < lastAge) { nextBlink = later(age); wasGrounded = f.grounded; landing = 0; } // a new round
        else if (age > lastAge) {
          landing = f.grounded && !wasGrounded ? LAND_FRAMES : Math.max(0, landing - (age - lastAge));
          wasGrounded = f.grounded;
        }
        lastAge = age;

        let blink = 0;
        if (age >= nextBlink) {
          const t = age - nextBlink;
          if (t >= BLINK.frames) nextBlink = later(age);
          else blink = Math.sin((Math.PI * (t + 0.5)) / BLINK.frames);
        }
        const sy = height(f, landing);
        return { blink, sx: 1 / Math.sqrt(sy), sy };
      },
    };
  };

  AR.ALIVE_3D = Object.freeze({ BLINK, LAND_FRAMES });
})(window.AR = window.AR || {});

// ---- js/render3d/renderer-3d.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The one WebGL drawing surface for the whole visit (browsers allow only a
// few), shared by the 3D fight (fight-3d.js) and the 3D previews on the menus
// (preview-3d.js). It is see-through where nothing is drawn, so a preview
// sits on the menu behind it; a fight's sky covers it all anyway.
(function (AR) {
  'use strict';

  let shared = null;

  AR.renderer3d = function (T, doc) {
    if (shared && shared.T === T) return shared.renderer;
    const renderer = new T.WebGLRenderer({ canvas: doc.createElement('canvas'), antialias: true, alpha: true,
      powerPreference: 'high-performance' });
    shared = { T, renderer, size: '' };
    return renderer;
  };

  // Sizes the surface to w x h pixels, only when that changes (resizing clears it).
  AR.fitRenderer3d = function (renderer, w, h) {
    const size = `${w}x${h}`;
    if (shared?.renderer === renderer && shared.size === size) return false;
    renderer.setSize(w, h, false);
    if (shared?.renderer === renderer) shared.size = size;
    return true;
  };
})(window.AR = window.AR || {});

// ---- js/render3d/rig-3d.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// One fighter in 3D: its model (js/render3d/animal-model.js) built from meshes
// once, then posed every frame from the 2D fighter (where it stands, which way
// it faces, its pose), with a round shadow on whatever is below it.
//   root  - placed at the fighter's feet; mirrored to face left
//   pose  - leans, bobs, lies down when knocked out
//   spin  - turns around the body's middle (spinning specials)
//   bones - head, tail, wag (a wagging tail), wingNear, wingFar
// The head is drawn bigger than the 2D one (a big round head, nearly as big
// as the body, is what makes a cartoon animal cute), growing up from the neck.
// The eyes blink and the body squashes and stretches (js/render3d/alive-3d.js).
// Each fighter has its own materials, so a hit can flash just that one white.
// Loose parts move as if they had weight (js/animals/sway.js): the tail bone
// swings, and a part shape marked { sway: kind, root, side } turns about its
// root on that kind's spring (ears, whiskers, manes, trunks, antennae, fins).
(function (AR) {
  'use strict';

  const { U, toWorld } = AR.camera3d;
  const PIVOTS = Object.freeze({
    body: [0, 0, 0], head: [10, 104, 0], tail: [-28, 60, 0], wag: [-30, 60, 0],
    wingNear: [-14, 104, 24], wingFar: [-14, 104, -24],
  });
  const HEAD_SCALE = 1.25; // around the neck (the head bone's pivot)
  const SHUT = 0.1;         // how open a shut eye is (a thin line)
  const SPIN_AT = 75;      // spins turn around this height
  const LIE_LIFT = 30;     // knocked out: lying on its back, this far up
  const FLASH = 0xffffff;
  const SHADOW_OPACITY = 0.32;

  AR.createRig3d = function (T, fighter, geo, rand = Math.random) {
    const model = AR.animalModel3d(fighter.look);
    const mats = AR.createMaterials3d(T);
    const alive = AR.createAlive3d(rand);
    const look = (s) => mats.get(s.color, s.eye ? { glow: true } : { toon: true, coat: s.coat });
    const root = new T.Group();
    const pose = new T.Group();
    const spin = new T.Group();
    root.add(pose);
    pose.add(spin);
    const inner = new T.Group(); // the model, shifted so `spin` turns around the middle
    inner.position.y = -SPIN_AT;
    spin.position.y = SPIN_AT;
    spin.add(inner);

    const bones = {};
    for (const [name, at] of Object.entries(PIVOTS)) {
      const bone = new T.Group();
      bone.position.set(...at);
      inner.add(bone);
      bones[name] = bone;
    }
    bones.head.scale.setScalar(HEAD_SCALE);

    // Swaying parts: a group at each part's root, on its bone, turned every frame.
    const swaying = new Map(); // key -> { group, kind, side, root }
    const swayGroup = (shape) => {
      const gain = shape.gain ?? 1;
      const key = [shape.bone, shape.sway, shape.side || 0, gain, ...shape.root].join();
      if (!swaying.has(key)) {
        const group = new T.Group();
        const pivot = PIVOTS[shape.bone];
        group.position.set(shape.root[0] - pivot[0], shape.root[1] - pivot[1], shape.root[2] - pivot[2]);
        bones[shape.bone].add(group);
        swaying.set(key, { group, kind: shape.sway, side: shape.side || 0, gain, root: shape.root });
      }
      return swaying.get(key);
    };
    // Where a shape hangs: its swaying group (and the point it is measured from), or its bone.
    const holderOf = (shape) => {
      if (!shape.sway) return { parent: bones[shape.bone], origin: PIVOTS[shape.bone] };
      const s = swayGroup(shape);
      return { parent: s.group, origin: s.root };
    };

    // Each eye is a little group at its centre, so it can squash shut there.
    const eyes = new Map();
    const eyeGroup = (shape) => {
      const key = shape.eye.join();
      if (!eyes.has(key)) {
        const g = new T.Group();
        const { parent, origin } = holderOf(shape);
        g.position.set(shape.eye[0] - origin[0], shape.eye[1] - origin[1], shape.eye[2] - origin[2]);
        parent.add(g);
        eyes.set(key, g);
      }
      return eyes.get(key);
    };
    const shown = [];
    const shines = [];
    for (const shape of model.shapes) {
      const mesh = AR.mesh3d(T, shape, look, geo, false, mats.ink());
      const holder = holderOf(shape);
      const origin = shape.eye || holder.origin;
      mesh.position.x -= origin[0];
      mesh.position.y -= origin[1];
      mesh.position.z -= origin[2];
      (shape.eye ? eyeGroup(shape) : holder.parent).add(mesh);
      if (mesh.userData.show) shown.push(mesh);
      if (shape.shine) shines.push(mesh);
    }

    // Arms and legs: a stretchy rod each, with the animal's own hand or foot on
    // the end (a hoof, a paw, bird toes...: js/render3d/builds-3d.js), all outlined.
    const { leg: LEG_R, arm: ARM_R, foot: FOOT, hand: HAND } = model.ends;
    const ink = AR.INK_3D.width;
    const limb = (rodColor, rodR, endShapes) => {
      const rod = new T.Mesh(geo.cylinder, mats.get(rodColor, { toon: true, coat: model.coat }));
      AR.addInk3d(T, rod, geo.cylinder, mats.ink(), [(rodR + ink) / rodR, 1, (rodR + ink) / rodR]);
      const end = new T.Group();
      for (const shape of endShapes) end.add(AR.mesh3d(T, shape, look, geo, false, mats.ink()));
      inner.add(rod, end);
      return { rod, end };
    };
    const legs = [0, 1].map(() => limb(model.limbs.leg, LEG_R, FOOT));
    // A snake has no legs: it rests on its coil (part of the model), and its
    // tail whips out as the near "leg" when it kicks.
    const coiled = Boolean(AR.build3d(fighter.look.animal).coil);
    const COIL_FRONT = Object.freeze([8, 22, 26]); // leg marks and the leg wrap go on the coil
    const arms = [0, 1].map(() => limb(model.limbs.arm, ARM_R, HAND));

    // Fight marks (js/render3d/marks-3d.js): rebuilt whenever the fighter's list changes
    // (a new hit, the oldest fading, or a new round healing them all).
    let marksShown = [];
    const markObjects = []; // meshes on the head and body bones
    const legMarks = [];    // { group, t }: on the near leg, moved with it every frame
    function syncMarks(f) {
      const marks = f.injury?.marks || [];
      if (marks.length === marksShown.length && marks.every((m, i) => m === marksShown[i])) return;
      for (const obj of markObjects) obj.parent.remove(obj);
      for (const { group } of legMarks) inner.remove(group);
      markObjects.length = 0;
      legMarks.length = 0;
      for (const m of marks) {
        if (m.zone === 'legs') {
          const group = new T.Group();
          for (const shape of AR.legMarkShapes3d(m, LEG_R)) group.add(AR.mesh3d(T, shape, look, geo));
          inner.add(group);
          legMarks.push({ group, t: 0.45 + m.v * 0.15 }); // partway down the leg
          continue;
        }
        const { bone, shapes } = AR.markShapes3d(m);
        for (const shape of shapes) {
          const mesh = AR.mesh3d(T, shape, look, geo);
          mesh.position.x -= PIVOTS[bone][0];
          mesh.position.y -= PIVOTS[bone][1];
          mesh.position.z -= PIVOTS[bone][2];
          bones[bone].add(mesh);
          markObjects.push(mesh);
        }
      }
      marksShown = [...marks];
    }

    // Bandages on injured parts (marks-3d.js), rebuilt when the injuries change.
    let bandagesFor = '';
    const bandageObjects = [];
    const legWrap = new T.Group(); // around the near leg, turned along it every frame
    inner.add(legWrap);
    const UP = new T.Vector3(0, 1, 0);
    const legDir = new T.Vector3();
    function syncBandages(f) {
      const has = f.injury?.has || [];
      const key = has.join();
      if (key === bandagesFor) return;
      bandagesFor = key;
      for (const obj of bandageObjects) obj.parent.remove(obj);
      bandageObjects.length = 0;
      for (const id of has) {
        const shapes = id === 'legs' ? AR.legBandageShapes3d(LEG_R) : AR.bandageShapes3d(id)?.shapes || [];
        const bone = id === 'legs' ? null : AR.bandageShapes3d(id).bone;
        for (const shape of shapes) {
          const mesh = AR.mesh3d(T, shape, look, geo, false, mats.ink());
          if (bone) {
            mesh.position.x -= PIVOTS[bone][0];
            mesh.position.y -= PIVOTS[bone][1];
            mesh.position.z -= PIVOTS[bone][2];
            bones[bone].add(mesh);
          } else legWrap.add(mesh);
          bandageObjects.push(mesh);
        }
      }
    }

    const shadow = new T.Mesh(new T.CircleGeometry(1, 24),
      new T.MeshBasicMaterial({ color: 0x1e0a00, transparent: true, opacity: SHADOW_OPACITY, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.renderOrder = AR.RENDER_ORDER.shadow;
    root.traverse((obj) => { obj.renderOrder = AR.RENDER_ORDER.fighter; }); // drawn over the platforms

    let flashing = false;
    function setFlash(on) {
      if (on === flashing) return;
      flashing = on;
      for (const m of mats.all()) m.emissive?.setHex(on ? FLASH : 0);
    }

    return {
      root,
      shadow,
      // First person: this is the player's own fighter, seen from inside its
      // head. Only the arms and legs show (punching and kicking in front).
      firstPerson(on) {
        for (const bone of Object.values(bones)) bone.visible = !on;
        shadow.visible = !on;
      },
      // Every frame: copy the 2D fighter's place and pose.
      update(f, platforms) {
        const p = AR.pose3d(f);
        const life = alive.update(f);
        root.position.set(...toWorld(f.x, f.y));
        root.scale.set(U * f.facing, U, U);
        pose.position.set(0, p.bob + (p.lying ? LIE_LIFT : 0), 0);
        pose.rotation.z = p.lying ? Math.PI / 2 : -p.lean;
        if (p.lying) pose.scale.set(1, 1, 1);
        else pose.scale.set(life.sx, life.sy, life.sx); // squash and stretch, from the feet
        spin.rotation.z = -p.spin;
        // Loose parts on their springs (js/animals/sway.js).
        const sway = AR.sway(f);
        bones.tail.rotation.set(0, sway.tail.y, sway.tail.z);
        bones.wag.rotation.set(0, sway.tail.y * 0.5, p.wag + sway.tail.z * 0.5);
        for (const { group, kind, side, gain } of swaying.values()) {
          const s = sway[kind];
          group.rotation.set(side * (s.x || 0) * gain, kind === 'tail' ? s.y * gain : 0, s.z * gain);
        }
        bones.wingNear.rotation.x = -p.flap;
        bones.wingFar.rotation.x = p.flap;
        p.legs.forEach((l, i) => {
          const shown = !coiled || (i === 1 && p.kicking);
          legs[i].rod.visible = legs[i].end.visible = shown;
          if (!shown) return;
          const from = coiled ? [-6, 20, l.from[2]] : l.from; // out of the coil
          AR.placeRod3d(T, legs[i].rod, from, l.to, LEG_R);
          legs[i].end.position.set(l.to[0] + 3, l.to[1] + 2, l.to[2]);
        });
        syncMarks(f);
        syncBandages(f);
        const near = coiled && !p.kicking ? { from: COIL_FRONT, to: [COIL_FRONT[0] + 10, COIL_FRONT[1], COIL_FRONT[2]] } : p.legs[1];
        // The leg wrap: partway down the near leg, turned to run along it.
        legWrap.position.set(...near.from.map((v, k) => v + (near.to[k] - v) * 0.46));
        legDir.set(near.to[0] - near.from[0], near.to[1] - near.from[1], near.to[2] - near.from[2]);
        if (legDir.lengthSq() > 0) legWrap.quaternion.setFromUnitVectors(UP, legDir.normalize());
        for (const { group, t } of legMarks) group.position.set(...near.from.map((v, k) => v + (near.to[k] - v) * t));
        p.arms.forEach((a, i) => {
          AR.placeRod3d(T, arms[i].rod, a.from, a.to, ARM_R);
          arms[i].end.position.set(...a.to);
        });
        for (const mesh of shown) mesh.visible = p.tongue;
        // Eyes: shut when knocked out, and now and then for a blink.
        const shut = p.eyes ? life.blink : 1;
        for (const g of eyes.values()) g.scale.y = 1 - (1 - SHUT) * shut;
        for (const mesh of shines) mesh.visible = shut < 0.5;
        setFlash(p.flash);
        // The shadow: on the platform or floor below, smaller the higher it is.
        const under = AR.physics.surfaceBelow(f.x, f.y, platforms);
        const size = Math.max(0.4, 1 - (under - f.y) / 400) * (f.w / 2) * U;
        shadow.position.set(...toWorld(f.x, under - 1));
        shadow.scale.set(size, size, 1);
      },
      dispose() {
        mats.dispose();
        shadow.geometry.dispose();
        shadow.material.dispose();
      },
    };
  };
})(window.AR = window.AR || {});

// ---- js/render3d/roam-3d.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// First and third person: walking round the stage in 3D. The fight stays on
// its straight line (the rules are the 2D game's), but the line lies on the
// stage's land wherever the fighters are: stepping left or right turns it
// round the foe, and walking slides it along with the fighters (so the 2D
// walls never stop you: only the edge of the land does). The platforms are
// round: a high disc in the middle and a lower ring round it (AR.ROUND_PLATFORMS),
// so a line through their middle, whichever way it runs, crosses them just as
// the side-on game's three platforms lie (ring, disc, ring). They float: they
// don't move with each step you take, but glide slowly after the fight across
// the land, never needing to turn (and hold still while anyone stands on one).
// The rules get, each frame, the stretch of each platform the line crosses now
// (so you can jump onto one from any side).
// Shots and traps stay put on the land too, so stepping round the foe
// sidesteps them: one far enough off the line has missed ("DODGE!"). A
// homing shot turns to follow, so it can't be sidestepped.
// Only these walking-round modes (against the CPU) do this; the 2D game, 3D
// Rumble and online fights keep the fixed line.
// As plain maths (no Three.js), in game pixels:
//   land:  the stage's ground, x across (its middle at x = W/2), z depth
//   line:  the fight's line, its middle (line x = W/2) at land point `at`,
//          running along `angle` (0: along the land's x)
//   deck:  where the platforms float: their middle at land point `deck.at`
//   AR.createRoam() -> { angle, at: [x, z], deck: { at }, step(strafe, me, foe, shots), follow(match),
//                        drift(match), platforms(list), frame(match, strafe, foeStrafe), landOf(x), place(), takeShift() }
(function (AR) {
  'use strict';

  const { WIDTH: W } = AR.config;
  const ROAM = Object.freeze({
    most: 0.045,      // the most it swings round in a frame (radians), close up
    near: 90,         // closer than this to the foe, it turns as if this far
    wander: 450,      // how far the line's middle may go from the land's middle
    speed: 0.9,       // sidestepping speed, a share of walking speed
    clear: 1100,      // the land is kept clear of scenery this far from its middle
    dodge: 40,        // a shot this far off the line (game pixels) has missed
    drift: 0.015,     // the platforms close this share of the way to the fight each frame,
    glide: 2.5,       // moving at most this far (game pixels a frame)
  });
  AR.ROAM = ROAM;
  const STEPS = new Set(['idle', 'walk', 'air', 'takeoff', 'dash']); // states that can sidestep
  AR.ROAM_STATES = STEPS;
  const AWAY = 1e7; // where a platform the line misses is put (no one can reach it)

  // The round platforms, from the side-on ones (which are the same either side
  // of the middle): the middle one becomes a disc as wide, the two side ones a
  // ring reaching from the inner end of one to the outer end.
  const [SIDE, MIDDLE] = AR.config.PLATFORMS;
  AR.ROUND_PLATFORMS = Object.freeze({
    disc: Object.freeze({ r: (MIDDLE.x2 - MIDDLE.x1) / 2, y: MIDDLE.y }),
    ring: Object.freeze({ inner: W / 2 - SIDE.x2, outer: W / 2 - SIDE.x1, y: SIDE.y }),
  });
  const { disc: DISC, ring: RING } = AR.ROUND_PLATFORMS;
  const half = (radius, off) => (off < radius ? Math.sqrt(radius * radius - off * off) : null); // half a chord

  // A point on the line (s from its middle) as a land point.
  const onLand = (r, s) => [r.at[0] + Math.cos(r.angle) * s, r.at[1] + Math.sin(r.angle) * s];

  AR.createRoam = function () {
    const r = { angle: 0, at: [W / 2, 0], deck: { at: [W / 2, 0] } };
    const TOP = Math.max(...AR.config.PLATFORMS.map((p) => p.y)); // standing this high or higher: on a platform
    let shifted = 0; // how far the fighters were slid along the line since the picture last asked

    // Keep the line's middle within `wander` of the land's middle, moving it as little as possible.
    function keepNear() {
      const dx = r.at[0] - W / 2;
      const dz = r.at[1];
      const off = Math.hypot(dx, dz);
      if (off > ROAM.wander) r.at = [W / 2 + (dx * ROAM.wander) / off, (dz * ROAM.wander) / off];
    }

    // One frame of sidestepping (strafe -1 left, 1 right, as `me` sees it):
    // `me` circles `foe`, who stays where they are on the land. Shots (the
    // battle's projectiles, changed in place) stay put on the land too, each
    // keeping how far off the line it now is (p.off); one too far off has
    // missed. Returns the shots that missed `me`: dodged.
    r.step = function (strafe, me, foe, shots = []) {
      if (!strafe) return [];
      const sf = foe.x - W / 2;
      const gap = Math.max(Math.abs(me.x - foe.x), ROAM.near);
      const pivot = onLand(r, sf);
      const swing = AR.math.clamp((me.stats.speed * ROAM.speed) / gap, 0, ROAM.most);
      const lying = shots.filter((p) => !p.chase); // a homing shot turns to follow
      const was = lying.map((p) => landOfShot(p));
      r.angle -= strafe * swing;
      r.at = [pivot[0] - Math.cos(r.angle) * sf, pivot[1] - Math.sin(r.angle) * sf];
      keepNear();
      const [ux, uz] = [Math.cos(r.angle), Math.sin(r.angle)];
      return lying.filter((p, i) => {
        const [dx, dz] = [was[i][0] - r.at[0], was[i][1] - r.at[1]];
        p.x = W / 2 + dx * ux + dz * uz; // its place along the turned line
        p.off = dz * ux - dx * uz;       // and how far off it
        if (Math.abs(p.off) < ROAM.dodge) return false;
        p.dead = true;
        return p.owner !== me;
      });
    };

    // Where a shot is on the land: its place on the line, and off it by p.off (to the line's left).
    function landOfShot(p) {
      const [x, z] = onLand(r, p.x - W / 2);
      const off = p.off || 0;
      return [x - Math.sin(r.angle) * off, z + Math.cos(r.angle) * off];
    }

    // Slides the line along itself so the fighters stay in its middle (as far
    // as the land allows), moving them, their projectiles and sparks back by as
    // much: on the land nothing moves, but the walls stay out of reach.
    r.follow = function (match) {
      const [a, b] = match.fighters;
      const want = (a.x + b.x) / 2 - W / 2; // how far along to move the line's middle
      if (!want) return 0;
      // How far it can go along its own direction and stay on the land: |at + u t - mid| <= wander.
      const [ux, uz] = [Math.cos(r.angle), Math.sin(r.angle)];
      const [px, pz] = [r.at[0] - W / 2, r.at[1]];
      const half = px * ux + pz * uz;
      const room = half * half - (px * px + pz * pz - ROAM.wander ** 2);
      if (room < 0) return 0;
      const t = AR.math.clamp(want, -half - Math.sqrt(room), -half + Math.sqrt(room));
      if (!t) return 0;
      r.at = [r.at[0] + ux * t, r.at[1] + uz * t];
      for (const f of match.fighters) f.x -= t;
      for (const p of match.battle.projectiles) p.x -= t;
      match.battle.effects.shift?.(-t);
      shifted += t;
      return t;
    };

    // The platforms float slowly after the fight, towards the line's middle (being
    // round, they never need to turn). Not while anyone stands on one, so they
    // never slide from under them.
    r.drift = function (match) {
      if (match.fighters.some((f) => f.grounded && f.y <= TOP)) return;
      const { deck } = r;
      const [dx, dz] = [r.at[0] - deck.at[0], r.at[1] - deck.at[1]];
      const far = Math.hypot(dx, dz);
      if (far < 1e-6) return;
      const go = Math.min(far * ROAM.drift, ROAM.glide) / far;
      deck.at = [deck.at[0] + dx * go, deck.at[1] + dz * go];
    };

    // The rules' platforms (changed in place, so the battle keeps the same list
    // of three): the stretches of the line over the ring (one each side of the
    // disc, or one across if the line passes outside the disc's hole) and the disc.
    r.platforms = function (list) {
      const [ux, uz] = [Math.cos(r.angle), Math.sin(r.angle)];
      const [dx, dz] = [r.deck.at[0] - r.at[0], r.deck.at[1] - r.at[1]];
      const along = dx * ux + dz * uz;          // the platforms' middle, along the line from its middle
      const off = Math.abs(dz * ux - dx * uz);  // and how far off the line
      const put = (i, lo, hi, y) => Object.assign(list[i], lo === null ? { x1: AWAY, x2: AWAY, y } : { x1: W / 2 + along + lo, x2: W / 2 + along + hi, y });
      const [outer, inner, disc] = [half(RING.outer, off), half(RING.inner, off), half(DISC.r, off)];
      if (outer === null) { put(0, null, null, RING.y); put(2, null, null, RING.y); }
      else if (inner === null) { put(0, -outer, outer, RING.y); put(2, null, null, RING.y); }
      else { put(0, -outer, -inner, RING.y); put(2, inner, outer, RING.y); }
      if (disc === null) put(1, null, null, DISC.y);
      else put(1, -disc, disc, DISC.y);
      return list;
    };

    // One fight frame, before the rules run: player 1 sidesteps (strafe), and
    // the CPU too (foeStrafe), each if it can, dodging shots; then slide the
    // line along with the fighters, let the platforms drift, and lay them under it.
    r.frame = function (match, strafe, foeStrafe = 0) {
      const [me, foe] = match.fighters;
      const { effects } = match.battle;
      const sidestep = (s, who, other) => {
        if (!s || match.phase !== 'fight' || !STEPS.has(who.state)) return;
        if (r.step(s, who, other, match.battle.projectiles).length) effects.label?.(who.x, who.y - who.h - 30, 'DODGE!', { color: '#7dffb0' });
      };
      sidestep(strafe, me, foe);
      sidestep(foeStrafe, foe, me);
      r.follow(match);
      r.drift(match);
      r.platforms(match.battle.platforms);
    };

    // Where a fighter at line x stands on the land.
    r.landOf = (x) => onLand(r, x - W / 2);

    // How far the fighters were slid along the line since this was last asked
    // (the camera moves by as much, so the picture doesn't jump): then 0.
    r.takeShift = () => { const s = shifted; shifted = 0; return s; };

    // How to place the land under the line, for Three.js: spin it by
    // `spin` (radians) about the up axis, then shift it by [x, z] (game pixels);
    // and the platforms on the land (`deck`: shifted from the land's middle to where they float now).
    r.place = function () {
      const [ax, az] = r.at;
      const c = Math.cos(r.angle);
      const s = Math.sin(r.angle);
      // The line's middle (land `at`) comes to the arena's middle, its direction to +x.
      return { spin: r.angle, x: W / 2 - (ax * c + az * s), z: ax * s - az * c,
        deck: { spin: 0, x: r.deck.at[0] - W / 2, z: r.deck.at[1] } };
    };

    return r;
  };

  // The platforms for a walking-round fight: copies the roam can move (one per land platform).
  AR.roamPlatforms = () => AR.config.PLATFORMS.map((p) => ({ ...p }));
})(window.AR = window.AR || {});

// ---- js/render3d/stage-3d.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// A stage in 3D (its data: js/render3d/stages-3d.js): a gradient sky, fog that
// fades the distance into it, a soft sky light plus a sun, the floor, the
// floating platforms (AR.config.PLATFORMS, in the stage's own platform style:
// js/render3d/platforms-3d.js) and
// the scenery, built from simple flat-shaded shapes.
// roam (first person, js/render3d/roam-3d.js): the land can be walked round,
// so the scenery stands all the way round it (the stage's own, copied to the
// four sides and moved out, clear of the arena), and stage.roam(place) turns
// the land (floor, platforms, scenery and sun) under the fight's line, and
// floats the platforms to where they drifted on it.
(function (AR) {
  'use strict';

  const { U, toWorld } = AR.camera3d;
  const { WIDTH: W } = AR.config;
  const FLOOR = Object.freeze({ width: 9000, depth: 6000, front: 600 }); // game pixels
  const FOG = Object.freeze({ near: 18, far: 46 });   // world units
  const LIGHT = Object.freeze({ sky: 2.4, sun: 1.8 });
  const SEE_THROUGH = 0.28; // a platform's opacity while it's over a first-person player's head

  // The sky as a tall gradient picture, used as the scene's background.
  function skyTexture(T, doc, stops) {
    const c = doc.createElement('canvas');
    c.width = 4;
    c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    for (const [at, color] of stops) g.addColorStop(at, color);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 4, 256);
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }

  // A big glowing ball high up (a sun or moon): only one of those, behind.
  const isSkyLight = (s) => s.glow && s.shape === 'ball' && (Array.isArray(s.r) ? s.r[0] : s.r) >= 60;
  const SIDES = 4;

  AR.createStage3d = function (T, stageId, doc, geo, { roam = false } = {}) {
    const data = AR.STAGES_3D[AR.stageById(stageId).id];
    const look = AR.stageById(stageId).platform;
    const mats = AR.createMaterials3d(T);
    const scene = new T.Scene();
    const sky = skyTexture(T, doc, data.sky);
    scene.background = sky;
    scene.fog = new T.Fog(data.fog, FOG.near, FOG.far);
    scene.add(new T.HemisphereLight(data.light.sky, data.light.ground, LIGHT.sky));
    const sun = new T.DirectionalLight(data.light.sun, LIGHT.sun);
    const SUN = [-3, 8, 6];
    sun.position.set(...SUN);
    scene.add(sun);

    // Everything here is in game pixels (x across, y up, z depth), scaled to world units.
    const world = new T.Group();
    world.scale.set(U, U, U);
    world.position.set(-W / 2 * U, 0, 0);
    scene.add(world);
    // The land: the floor and scenery (in first person it turns under the fight's line).
    const land = new T.Group();
    world.add(land);
    const deck = new T.Group(); // the platforms, floating over the land
    land.add(deck);
    const add = (shape, flat = true, into = land) => {
      const mesh = AR.mesh3d(T, shape, (s) => mats.get(s.color, { flat, glow: s.glow }), geo, flat);
      into.add(mesh);
      return mesh;
    };
    // Platforms are drawn after the scenery and never hide a fighter (as in 2D,
    // where they are part of the background): fighters stand on them and pass in
    // front. Their pieces don't hide each other either, so they are drawn in
    // order, back to front.
    let drawn = 0;
    const platformMeshes = AR.config.PLATFORMS.map(() => []); // each platform's meshes, to see through it
    // Walking round, the ring is both rules' side platforms (0 and 2): they share its meshes.
    const meshesOf = roam ? [0, 1, 0] : [0, 1, 2];
    const addPlatform = (shape, i) => {
      const mesh = AR.mesh3d(T, shape, (s) => mats.get(s.color, { under: true }), geo);
      const order = AR.RENDER_ORDER.platform + (drawn++) * 1e-4;
      mesh.traverse((m) => { m.renderOrder = order; if (m.isMesh) platformMeshes[i].push(m); });
      deck.add(mesh); // over the land: walking round, they drift after the fight
    };
    const wanted = AR.config.PLATFORMS.map(() => false); // which platforms are wanted see-through
    // See-through copies of the platforms' materials (first person, under one).
    const faded = new Map();
    const fadedOf = (m) => {
      if (!faded.has(m)) faded.set(m, Object.assign(m.clone(), { transparent: true, opacity: SEE_THROUGH, depthWrite: false }));
      return faded.get(m);
    };
    const { box } = AR.shapes3d;

    // The floor: its top level with the 2D floor, reaching far back and a little
    // forward (all the way round, when roaming).
    if (roam) add(box([W / 2, -30, 0], [FLOOR.width, 60, FLOOR.width], data.floor.top));
    else {
      add(box([W / 2, -30, (FLOOR.front - FLOOR.depth) / 2], [FLOOR.width, 60, FLOOR.depth], data.floor.top));
      add(box([W / 2, -64, FLOOR.front], [FLOOR.width, 8, 8], data.floor.side));
    }
    // The platforms, in the stage's own style: round ones walking round, else as in 2D.
    if (roam) for (const { index, shapes } of AR.roundPlatform3d(look)) for (const shape of shapes) addPlatform(shape, index);
    else AR.config.PLATFORMS.forEach((p, i) => { for (const shape of AR.platform3d(p, look)) addPlatform(shape, i); });
    if (!roam) for (const shape of data.props()) add(shape);
    else {
      // The scenery on all four sides: turned round the arena's middle and moved
      // back, so the land near the arena stays clear for walking round.
      const props = data.props();
      const depth = (s) => -(s.at ? s.at[2] : s.path ? Math.max(...s.path.map((p) => p[2])) : s.z);
      const nearest = Math.min(...props.map(depth).filter((d) => d > 0));
      for (let side = 0; side < SIDES; side++) {
        const turned = new T.Group();
        turned.position.set(W / 2, side * 0.5, 0); // a hair apart, so overlapping ground pieces don't flicker
        turned.rotation.y = (side * Math.PI * 2) / SIDES;
        const moved = new T.Group();
        moved.position.set(-W / 2, 0, -Math.max(0, AR.ROAM.clear - nearest));
        turned.add(moved);
        land.add(turned);
        for (const shape of props) if (side === 0 || !isSkyLight(shape)) add(shape, true, moved);
      }
    }

    return {
      scene,
      toWorld,
      // First person: platform i see-through (on) or solid, so one overhead doesn't block the view.
      seeThrough(i, on) {
        wanted[i] = on;
        const g = meshesOf[i];
        on = wanted.some((w, j) => w && meshesOf[j] === g); // shared meshes: see-through if any wants it
        for (const m of platformMeshes[g]) {
          m.userData.solid ||= m.material;
          m.material = on ? fadedOf(m.userData.solid) : m.userData.solid;
        }
      },
      // First person: turn and shift the land (a place from roam-3d.js), and the sun with it.
      roam(place) {
        land.rotation.y = place.spin;
        land.position.set(place.x, 0, place.z);
        if (place.deck) {
          deck.rotation.y = place.deck.spin;
          deck.position.set(place.deck.x, 0, place.deck.z);
        }
        const [c, s] = [Math.cos(place.spin), Math.sin(place.spin)];
        sun.position.set(SUN[0] * c + SUN[2] * s, SUN[1], -SUN[0] * s + SUN[2] * c);
      },
      dispose() {
        mats.dispose();
        sky.dispose();
        for (const m of faded.values()) m.dispose();
      },
    };
  };
})(window.AR = window.AR || {});

// ---- js/render3d/fight-3d.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The 3D picture of a fight. The fight itself is the same 2D game (the same
// rules, the same match); this only draws it differently, every frame:
//   1. copy each fighter's place and pose onto its 3D model (rig-3d.js)
//   2. ease the camera towards the fighters (camera-3d.js) and render
//   3. copy the 3D picture onto the game's canvas
//   4. draw the 2D extras on top, where the fight's line shows on screen:
//      projectiles, sparks, pop-up words, player tags and guard bars
// The HUD and menus are then drawn over it as usual (js/scenes/fight.js).
// firstPerson: the camera is in player 1's head, looking at the foe; player 1
// shows only as arms and legs punching and kicking in front, and each 2D
// extra is drawn at its own place, smaller when farther away. Stepping left or
// right walks round the foe: the fight scene moves the fight's line over the
// stage (`roam`, js/render3d/roam-3d.js), and this turns the land under it to
// match; step() tells it which way you sidestep, so the view leans into it and bobs.
// Winning a round, the view leaves the player's head and swings round in front
// to watch them celebrate (js/animals/victory.js), until the next round.
// thirdPerson: the same walking round, but seen from just behind player 1,
// whose whole animal shows in front (camera-3d.js behind()).
// replay: a highlight being replayed (js/replay/highlights.js): the same view,
// from behind whichever fighter replay.hero() names, swinging from side to
// side as replay.side() says.
// Three.js loads on first use (three-loader.js); until it has, or if this
// device can't draw 3D (no WebGL), draw() returns false and the fight is
// drawn in 2D instead, with a note saying why.
(function (AR) {
  'use strict';

  const { WIDTH: W, HEIGHT: H } = AR.config;
  const CAM = AR.camera3d;
  const BOB = Object.freeze({ step: 0.32, walk: 4, side: 3 });         // how the view bobs (game pixels)
  const LEAN = Object.freeze({ most: 0.045, ease: 0.15 });             // tilting into a sidestep (radians)
  // Watching the winner celebrate: from this far in front, this high, swinging slowly round (game pixels, radians).
  const CHEER_CAM = Object.freeze({ dist: 270, height: 110, look: 85, from: 0.35, swing: 0.004, ease: 0.06 });
  const HUD_BOTTOM = 140;  // screen y where the health bars, meters and round dots end
  const EXTRAS_ABOVE = 34; // a fighter's guard bar sits this far above its head (js/fighters/draw-fighter.js)
  const LABEL_HALF = 20;   // half a pop-up label's height
  const OVERHEAD = Object.freeze({ reach: 90, above: 40 }); // a platform this near (sideways) and this far above the feet is "overhead"
  const NEAR_EXTRAS = 0.3;     // first person: extras closer than this (world units) aren't drawn
  const MAX_EXTRA_SCALE = 3;   // nor blown up more than this
  const MESSAGES = Object.freeze({
    loading: 'Loading 3D...',
    failed: '3D isn\'t available on this device: showing the fight in 2D',
  });

  // match: the fight to show; stageId: its stage; load: gets THREE (tests pass a fake).
  // roam: first or third person, the fight scene's walking round (made here if not given).
  AR.create3dFight = function ({ match, stageId, doc = globalThis.document, load = AR.loadThree, firstPerson = false, thirdPerson = false, roam: given = null, replay = null }) {
    let state = 'loading';
    let built = null;
    let cam = CAM.target(match.fighters);
    let eyes = null; // first or third person: the camera's { from, to }, eased
    let disposed = false;
    const roaming = firstPerson || thirdPerson || Boolean(replay); // walking round the foe (or replaying)
    const fov = firstPerson ? CAM.EYES.fov : thirdPerson || replay ? CAM.BEHIND.fov : CAM.FOV;
    const roam = roaming ? given || AR.createRoam() : null;
    let strafing = 0; // this frame's sidestep: -1, 0 or 1
    let lean = 0;
    let stride = 0;   // walking, for the bob
    let cheering = 0; // frames of watching player 1 celebrate (0: in its head)

    function build(T) {
      const renderer = AR.renderer3d(T, doc); // shared with the menu previews (renderer-3d.js)
      const geo = AR.createGeometries3d(T);
      const stage = AR.createStage3d(T, stageId, doc, geo, { roam: roaming });
      const camera = new T.PerspectiveCamera(fov, W / H, roaming ? 0.05 : 0.1, 200);
      const rigs = match.fighters.map((f) => AR.createRig3d(T, f, geo));
      for (const rig of rigs) stage.scene.add(rig.root, rig.shadow);
      if (firstPerson) rigs[0].firstPerson(true);
      return { T, renderer, geo, stage, camera, rigs };
    }

    Promise.resolve().then(() => load(doc)).then((T) => { // (no page to load into: 2D)
      if (disposed) return;
      try {
        built = build(T);
        state = 'ready';
      } catch {
        state = 'failed'; // no WebGL here
      }
    }, () => { state = 'failed'; });

    // First person: the camera follows player 1's eyes (eased, so hits don't shake it about).
    // First person: a platform overhead is see-through, so it doesn't fill the view like a ceiling.
    // (The rules' platforms: where each crosses the fight's line now.)
    const overhead = AR.config.PLATFORMS.map(() => false);
    function seeThroughOverhead(stage) {
      const me = match.fighters[0];
      match.battle.platforms.forEach((p, i) => {
        const on = firstPerson && cheering === 0 && p.y < me.y - OVERHEAD.above && me.x > p.x1 - OVERHEAD.reach && me.x < p.x2 + OVERHEAD.reach;
        if (on !== overhead[i]) stage.seeThrough(i, on);
        overhead[i] = on;
      });
    }

    // Player 1 won the round (or the match): watch it celebrate (and do its finisher) from in front.
    const iWon = () => (['roundEnd', 'finish'].includes(match.phase) ? match.roundWinner : match.phase === 'over' ? match.winner : null) === 0;
    function watchCheer(camera, me) {
      const a = CHEER_CAM.from + cheering * CHEER_CAM.swing;
      const goal = {
        from: CAM.toWorld(me.x + me.facing * Math.cos(a) * CHEER_CAM.dist, me.y - CHEER_CAM.height, Math.sin(a) * CHEER_CAM.dist),
        to: CAM.toWorld(me.x, me.y - CHEER_CAM.look),
      };
      const ease = (from, to) => from.map((v, i) => v + (to[i] - v) * CHEER_CAM.ease);
      eyes = { from: ease(eyes.from, goal.from), to: ease(eyes.to, goal.to) };
      camera.position.set(...eyes.from);
      camera.lookAt(...eyes.to);
    }

    // Replaying: from behind the highlight's hero, swinging round.
    function aimReplay(camera) {
      const h = replay.hero();
      const goal = CAM.behind(match.fighters[h], match.fighters[1 - h], 0, replay.side());
      const ease = (a, b) => a.map((v, i) => v + (b[i] - v) * CAM.BEHIND.ease);
      eyes = eyes && !replay.cut() ? { from: ease(eyes.from, goal.from), to: ease(eyes.to, goal.to) } : goal;
      camera.position.set(...eyes.from);
      camera.lookAt(...eyes.to);
    }

    function aimEyes(camera) {
      const [me, foe] = match.fighters;
      // The fighters were slid along the line (on the land they didn't move): move the eyes with them.
      const slid = roam.takeShift() * -CAM.U;
      if (slid && eyes) eyes = { from: [eyes.from[0] + slid, ...eyes.from.slice(1)], to: [eyes.to[0] + slid, ...eyes.to.slice(1)] };
      if (replay) return aimReplay(camera);
      const watching = iWon();
      if (firstPerson && watching !== cheering > 0) built.rigs[0].firstPerson(!watching); // show our own body while watching it
      cheering = watching ? cheering + 1 : 0;
      if (watching && eyes) return watchCheer(camera, me);
      const walking = me.grounded && (me.state === 'walk' || strafing !== 0);
      if (walking) stride += BOB.step;
      const bob = walking ? Math.abs(Math.sin(stride)) * (strafing ? BOB.side : BOB.walk) : 0;
      const goal = firstPerson ? CAM.eyes(me, foe, AR.animalPose(me).bob + bob) : CAM.behind(me, foe, bob * 0.5);
      const k = firstPerson ? CAM.EYES.ease : CAM.BEHIND.ease;
      const ease = (a, b) => a.map((v, i) => v + (b[i] - v) * k);
      eyes = eyes ? { from: ease(eyes.from, goal.from), to: ease(eyes.to, goal.to) } : goal;
      camera.position.set(...eyes.from);
      camera.lookAt(...eyes.to);
      lean += (-strafing * LEAN.most - lean) * LEAN.ease;
      camera.rotateZ(lean);
    }

    // First person: where game point (x, y) shows on screen, and how big
    // (k: screen pixels per game pixel there), or null if behind the camera.
    function placer(T, camera, v) {
      const look = new T.Vector3();
      camera.getWorldDirection(look);
      const perUnit = v.h / 2 / Math.tan((fov * Math.PI) / 360);
      const p = new T.Vector3();
      return (x, y, z = 0) => { // z: off the fight's line (a sidestepped shot)
        p.set(...CAM.toWorld(x, y, z));
        const depth = (p.x - camera.position.x) * look.x + (p.y - camera.position.y) * look.y + (p.z - camera.position.z) * look.z;
        if (!(depth > NEAR_EXTRAS)) return null;
        p.project(camera);
        return { x: ((p.x + 1) / 2) * v.w - v.x, y: ((1 - p.y) / 2) * v.h - v.y, k: (perUnit / depth) * CAM.U };
      };
    }

    // First person: each extra drawn at its own place, scaled for how far away it is.
    // top: the game y of the highest thing drawIt draws: kept below the health bars and timer.
    function drawExtrasAround(ctx, place, showBoxes) {
      const battle = match.battle;
      const around = (x, y, drawIt, kind, off = 0, top = kind === 'label' ? y - LABEL_HALF : y) => {
        const at = place(x, y, off);
        if (!at) return;
        const k = kind === 'label' ? 1 : Math.min(at.k, MAX_EXTRA_SCALE); // words stay readable
        const down = Math.max(0, HUD_BOTTOM - (at.y + (top - y) * k)); // up close, it would cover the top of the screen
        ctx.save();
        ctx.translate(at.x, at.y + down);
        ctx.scale(k, k);
        ctx.translate(-x, -y);
        drawIt();
        ctx.restore();
      };
      for (const p of battle.projectiles) around(p.x, p.y, () => AR.drawProjectile(ctx, p), 'shot', p.off || 0);
      // Guard bars and moves: the foe's, and in third person our own too (in first
      // person it would be inside our head). No name tags: up close they would
      // cover the screen, and the top of the screen names the fighters.
      match.fighters.forEach((f, i) => {
        if (i === 0 && firstPerson) return;
        around(f.x, f.y - f.h / 2, () => AR.drawFighterExtras(ctx, f, showBoxes, null), 'fighter', 0, f.y - f.h - EXTRAS_ABOVE);
      });
      battle.effects.drawEach(ctx, around);
    }

    // The 2D extras, drawn where the fight's line shows in the 3D picture.
    function drawExtras(ctx, place, showBoxes) {
      const battle = match.battle;
      ctx.save();
      ctx.transform(place.k, 0, 0, place.k, place.ex, place.ey);
      for (const p of battle.projectiles) AR.drawProjectile(ctx, p);
      match.fighters.forEach((f, i) => AR.drawFighterExtras(ctx, f, showBoxes, battle.tags[i]));
      battle.effects.draw(ctx);
      ctx.restore();
    }

    return {
      get state() { return state; },
      // A line to show under the timer while 3D isn't showing, or null.
      get note() { return MESSAGES[state] || null; },
      roam, // first or third person: where the fight's line lies on the stage (null otherwise)

      // First or third person, once per fight frame: which way player 1 sidesteps
      // (-1 left, 1 right, 0), for the view's lean and bob (the roam moves the line).
      step(strafe) {
        strafing = roam && match.phase === 'fight' && AR.ROAM_STATES.has(match.fighters[0].state) ? strafe : 0;
      },

      // Draws the fight in 3D. Returns false if it can't (yet): draw it in 2D then.
      draw(ctx, showBoxes = false) {
        if (state !== 'ready') return false;
        const { renderer, camera, stage, rigs } = built;
        const v = AR.view;
        AR.fitRenderer3d(renderer, v.w, v.h);
        if (camera.aspect !== v.w / v.h) {
          camera.aspect = v.w / v.h;
          camera.updateProjectionMatrix();
        }
        rigs.forEach((rig, i) => rig.update(match.fighters[i], match.battle.platforms));
        if (roaming) {
          built.stage.roam(roam.place());
          seeThroughOverhead(built.stage);
          aimEyes(camera);
        }
        else {
          cam = CAM.ease(cam, CAM.target(match.fighters));
          camera.position.set(cam.x, cam.y, cam.d);
          camera.lookAt(cam.x, cam.y, 0); // straight on: the fight's line stays flat on screen
        }
        renderer.render(stage.scene, camera);
        ctx.drawImage(renderer.domElement, -v.x, -v.y, v.w, v.h);
        if (roaming) drawExtrasAround(ctx, placer(built.T, camera, v), showBoxes);
        else drawExtras(ctx, CAM.affine(cam, v.h), showBoxes);
        if (match.battle.flash > 0) AR.draw.cover(ctx, `rgba(255, 255, 255, ${AR.comfort.flash((0.5 * match.battle.flash) / AR.KO_FLASH)})`);
        return true;
      },

      // Frees this fight's 3D things (the drawing surface is kept for the next one).
      dispose() {
        disposed = true;
        if (!built) return;
        for (const rig of built.rigs) rig.dispose();
        built.stage.dispose();
        built.geo.dispose();
        built = null;
        state = 'loading';
      },
    };
  };
})(window.AR = window.AR || {});

// ---- js/render3d/preview-3d.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// A 3D preview of one fighter for the menus (the select cards in 3D RUMBLE):
// its 3D model, turned three-quarters towards us and slowly swinging to show its sides, blinking and breathing, and now and
// then showing off a punch or kick (all six: AR.PREVIEW_DEMO).
// Three.js loads on first use, as for a 3D fight. Until it has, or if this
// device can't draw 3D, draw() returns false and the menu draws the 2D picture.
(function (AR) {
  'use strict';

  const { WIDTH: W, GROUND_Y } = AR.config;
  const KEEP = 8;                 // models kept ready (the cursor comes back to them)
  const SWING = 0.012;             // swing speed: there and back in about 9 seconds
  const ANGLE = Object.freeze({ toward: 0.7, swing: 0.5 }); // turned three-quarters to us, swinging either way
  const SHOW_EVERY = 150;         // frames between moves shown off
  const CAM = Object.freeze({ fov: 30, y: 1.05, d: 5.2, aim: 0.95 }); // world units (100 game pixels)
  const LIGHT = Object.freeze({ sky: 0xfff4e6, ground: 0x6b4a3a, skyPower: 2.4, sun: 0xffffff, sunPower: 1.8 });
  // The moves shown off, one after another: every punch and kick, low and high.
  const DEMO = Object.freeze(['light', 'uppercut', 'heavy', 'sweep', 'highKick', 'lowPunch']);
  AR.PREVIEW_DEMO = DEMO;
  AR.PREVIEW_3D = Object.freeze({ KEEP, SWING, SHOW_EVERY });

  // What the model is doing at this age: idling, or partway through a demo move.
  AR.previewPose = function (age) {
    const turn = Math.floor(age / SHOW_EVERY);
    const move = AR.MOVES[DEMO[turn % DEMO.length]];
    const frame = age - turn * SHOW_EVERY - (SHOW_EVERY - AR.moveLength(move)); // the move ends each turn
    return frame >= 0 ? { move, frame } : null;
  };

  AR.create3dPreview = function ({ doc = document, load = AR.loadThree } = {}) {
    let state = 'loading';
    let built = null;
    let disposed = false;

    function build(T) {
      const renderer = AR.renderer3d(T, doc);
      const geo = AR.createGeometries3d(T);
      const scene = new T.Scene();
      scene.add(new T.HemisphereLight(LIGHT.sky, LIGHT.ground, LIGHT.skyPower));
      const sun = new T.DirectionalLight(LIGHT.sun, LIGHT.sunPower);
      sun.position.set(-3, 8, 6);
      scene.add(sun);
      const stand = new T.Group(); // turns; the shown model goes on it
      scene.add(stand);
      const camera = new T.PerspectiveCamera(CAM.fov, 1, 0.1, 50);
      camera.position.set(0, CAM.y, CAM.d);
      camera.lookAt(0, CAM.aim, 0);
      return { T, renderer, geo, scene, stand, camera, models: new Map() };
    }

    load(doc).then((T) => {
      if (disposed) return;
      try {
        built = build(T);
        state = 'ready';
      } catch {
        state = 'failed';
      }
    }, () => { state = 'failed'; });

    // The model for this fighter, built once and kept for a while.
    function modelFor(f) {
      const { models } = built;
      if (models.has(f)) {
        const m = models.get(f);
        models.delete(f); // most recently used last
        models.set(f, m);
        return m;
      }
      const rig = AR.createRig3d(built.T, f, built.geo);
      models.set(f, rig);
      if (models.size > KEEP) {
        const [oldest, old] = models.entries().next().value;
        old.dispose();
        models.delete(oldest);
      }
      return rig;
    }

    return {
      get state() { return state; },
      get models() { return built ? built.models.size : 0; },

      // Draws fighter f (a menu fighter, not one in a fight) into box { x, y, w, h }
      // of the game screen. Returns false if it can't (yet): draw it in 2D then.
      draw(ctx, f, box, { facing = 1 } = {}) {
        if (state !== 'ready') return false;
        const { renderer, scene, stand, camera } = built;
        const rig = modelFor(f);
        // Posed as a fighter standing in the middle of the floor, with a move now and then.
        const was = { x: f.x, y: f.y, state: f.state, attack: f.attack, facing: f.facing };
        const demo = AR.previewPose(f.age);
        Object.assign(f, { x: W / 2, y: GROUND_Y, facing, grounded: true, state: demo ? 'attack' : 'idle',
          attack: demo ? { ...demo, hitbox: { box: demo.move.box } } : null });
        rig.update(f, []);
        Object.assign(f, was);

        stand.clear();
        stand.add(rig.root, rig.shadow);
        // Facing its side of the screen, but turned towards us, so the face always shows.
        stand.rotation.y = -facing * ANGLE.toward + Math.sin(f.age * SWING) * ANGLE.swing;
        if (camera.aspect !== box.w / box.h) {
          camera.aspect = box.w / box.h;
          camera.updateProjectionMatrix();
        }
        AR.fitRenderer3d(renderer, Math.round(box.w), Math.round(box.h));
        renderer.render(scene, camera);
        ctx.drawImage(renderer.domElement, box.x, box.y, box.w, box.h);
        return true;
      },

      dispose() {
        disposed = true;
        if (!built) return;
        for (const rig of built.models.values()) rig.dispose();
        built.geo.dispose();
        built = null;
        state = 'loading';
      },
    };
  };
})(window.AR = window.AR || {});

// ---- js/menus/list-menu.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// A simple vertical menu (the pause menu): up/down moves, punch chooses, kick
// backs out. Touch: tap a row to choose it.
(function (AR) {
  'use strict';

  // items: [{ id, label }]. handle() and tapRow() return the chosen id,
  // 'back', or null when nothing was chosen yet.
  AR.createListMenu = function (items) {
    const menu = { items, row: 0 };

    menu.handle = function (pressed) {
      if (pressed.light) return items[menu.row].id;
      if (pressed.heavy) return 'back';
      const step = (pressed.down ? 1 : 0) - (pressed.up ? 1 : 0);
      menu.row = (menu.row + step + items.length) % items.length;
      return null;
    };

    menu.tapRow = (i) => (i >= 0 && i < items.length ? items[i].id : null);
    return menu;
  };
})(window.AR = window.AR || {});

// ---- js/menus/picker.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// One player's choices on the select screen. Steps:
//   base  - choosing the body animal
//   extra - choosing the animal to fuse in (the same animal again = Purebred)
//   ready - locked in
// The animals are one long list in sections, one per group (js/animals/groups.js):
// `group` is the section the cursor is in, `cursor` the tile within it.
// Selecting (moving the cursor) only previews; confirming locks the choice in.
// Keyboard: directions select (up and down carry on into the next or previous
// section), punch confirms, kick goes back. Touch: tap a tile to select it, tap
// it again (or CONFIRM) to confirm.
// Each section's last tile is "?": confirming it picks an animal from that section at random.
(function (AR) {
  'use strict';

  const COLS = 4;
  AR.PICKER_COLS = COLS;
  const groups = () => AR.ANIMAL_GROUPS;

  // How many tiles a group has (its animals, then "?"), and which is "?".
  AR.groupTiles = (g) => groups()[g].animals.length + 1;
  AR.isRandomTile = (g, i) => i === groups()[g].animals.length;
  AR.MAX_PICKER_TILES = Math.max(...AR.ANIMAL_GROUPS.map((g) => g.animals.length + 1));

  const idAt = (g, i) => (AR.isRandomTile(g, i) ? 'random' : groups()[g].animals[i]);

  AR.createPicker = function ({ start = null, rand = Math.random } = {}) {
    const g0 = AR.groupOf(start);
    const p = { step: 'base', group: g0, cursor: Math.max(0, groups()[g0].animals.indexOf(start)), base: null, extra: null };
    let lastTapped = null; // touch: the tile tapped last, as 'group:index' (a second tap on it confirms)

    const tiles = () => AR.groupTiles(p.group);
    const randomAnimal = () => {
      const list = groups()[p.group].animals;
      return list[Math.floor(rand() * list.length)];
    };
    const chosen = () => (AR.isRandomTile(p.group, p.cursor) ? randomAnimal() : idAt(p.group, p.cursor));

    const count = groups().length;
    const wrap = (g) => ((g % count) + count) % count;
    const rowsOf = (g) => Math.ceil(AR.groupTiles(g) / COLS);

    // Left / right: along the list, wrapping from the very end to the start.
    function step(dx) {
      p.cursor += dx;
      if (p.cursor >= tiles()) { p.group = wrap(p.group + 1); p.cursor = 0; }
      if (p.cursor < 0) { p.group = wrap(p.group - 1); p.cursor = tiles() - 1; }
    }

    // Up / down: a row at a time, keeping the column, into the next section at its edge.
    function climb(dy) {
      const col = p.cursor % COLS;
      let row = Math.floor(p.cursor / COLS) + dy;
      if (row >= rowsOf(p.group)) { p.group = wrap(p.group + 1); row = 0; }
      if (row < 0) { p.group = wrap(p.group - 1); row = rowsOf(p.group) - 1; }
      p.cursor = Math.min(row * COLS + col, tiles() - 1);
    }

    // Jump to a section (keeping the same spot where it can).
    p.showGroup = function (g) {
      if (p.step === 'ready') return;
      p.group = wrap(g);
      p.cursor = Math.min(p.cursor, tiles() - 1);
      lastTapped = null;
    };

    // Point the cursor at an animal, switching group if this one doesn't have it.
    function pointAt(id) {
      if (!groups()[p.group].animals.includes(id)) p.group = AR.groupOf(id);
      p.cursor = groups()[p.group].animals.indexOf(id);
    }

    function confirm() {
      lastTapped = null;
      if (p.step === 'base') {
        p.base = chosen();
        p.step = 'extra';
      } else if (p.step === 'extra') {
        const id = chosen();
        p.extra = id === p.base ? null : id;
        p.step = 'ready';
      }
    }

    // Returns 'back' when the player backs out of the screen entirely.
    p.handle = function (pressed) {
      if (Object.values(pressed).some(Boolean)) lastTapped = null;
      if (p.step !== 'ready') {
        if (pressed.left) step(-1);
        if (pressed.right) step(1);
        if (pressed.up) climb(-1);
        if (pressed.down) climb(1);
      }
      if (pressed.light) confirm();
      else if (pressed.heavy) {
        if (p.step === 'base') return 'back';
        if (p.step === 'ready') p.step = 'extra';
        else {
          pointAt(p.base);
          p.base = null;
          p.step = 'base';
        }
      }
      return null;
    };

    p.confirm = confirm;

    // Touch: the first tap on a tile (index i of section g) selects it, a
    // second tap confirms it. (A tile that is only highlighted, like the
    // starting one, needs two taps.)
    p.tapTile = function (i, g = p.group) {
      if (p.step === 'ready' || !Number.isInteger(g) || g < 0 || g >= count) return;
      if (!Number.isInteger(i) || i < 0 || i >= AR.groupTiles(g)) return;
      const key = `${g}:${i}`;
      if (lastTapped === key) return confirm();
      p.group = g;
      p.cursor = i;
      lastTapped = key;
    };

    // The animal (or 'random') under the cursor.
    p.selected = () => idAt(p.group, p.cursor);

    // The fighter to show right now: what is chosen plus what is selected.
    // Either id can be 'random' while the "?" tile is selected.
    p.preview = () => {
      if (p.step === 'base') return { base: p.selected(), extra: null };
      if (p.step === 'extra') return { base: p.base, extra: p.selected() };
      return { base: p.base, extra: p.extra };
    };

    return p;
  };
})(window.AR = window.AR || {});

// ---- js/menus/ability-info.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Which ability's details are open on each select-screen card (or none).
// Shared by the local and online select screens.
//   next(n)   - the special 1 key: step through player n's abilities, then close
//   tap(x, y) - tap an ability line to open/close it, or the open panel to close
//   refresh() - once per frame: close details when a card shows a different fighter
(function (AR) {
  'use strict';

  // pickers: both players' pickers. emit(type): reports a sound event.
  AR.createAbilityInfo = function (pickers, emit) {
    const open = [null, null]; // per player: the ability row whose details are open
    const shown = pickers.map((p) => JSON.stringify(p.preview())); // what each card shows

    // The ability rows on player n's card (none while "?" is showing).
    function rows(n) {
      const { base, extra } = pickers[n].preview();
      if (base === 'random' || extra === 'random') return [];
      return AR.describeFighter(AR.fuse(base, extra).kit);
    }

    return {
      open,

      next(n) {
        const next = open[n] === null ? 0 : open[n] + 1;
        open[n] = next < rows(n).length ? next : null;
        emit('menuMove');
      },

      // Returns true when the tap was about ability details.
      tap(x, y) {
        const row = AR.selectInfoAt(x, y);
        if (row) {
          open[row.player] = open[row.player] === row.row || row.row >= rows(row.player).length ? null : row.row;
          emit('menuMove');
          return true;
        }
        const card = AR.selectCardAt(x, y);
        if (card >= 0 && open[card] !== null) {
          open[card] = null;
          return true;
        }
        return false;
      },

      refresh() {
        pickers.forEach((p, n) => {
          const id = JSON.stringify(p.preview());
          if (id !== shown[n]) open[n] = null;
          shown[n] = id;
        });
      },
    };
  };
})(window.AR = window.AR || {});

// ---- js/menus/cpu-picker.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Picks the CPU's animals on the select screen: once player 1 is ready, the
// cursor spins like a roulette, then stops on a body animal and a fusion.
// (It can land on "?", which then picks at random, just as for a player.)
// It spins across every group of animals, not just the one showing.
(function (AR) {
  'use strict';

  const SPIN_FRAMES = 30; // per pick
  const HOP_EVERY = 4;    // how often the roulette cursor jumps

  AR.createCpuPicker = function (picker, rand = Math.random) {
    let frames = 0;
    return {
      update(go) {
        if (!go || picker.step === 'ready') return;
        frames++;
        if (frames % HOP_EVERY === 0) {
          picker.group = Math.floor(rand() * AR.ANIMAL_GROUPS.length);
          picker.cursor = Math.floor(rand() * AR.groupTiles(picker.group));
        }
        if (frames % SPIN_FRAMES === 0) picker.confirm();
      },
    };
  };
})(window.AR = window.AR || {});

// ---- js/ui/showcase.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Draws animals as menu pictures (not as fighters in a battle): at any spot,
// any size, idling in place. Keeps one display fighter per fusion so they
// are not rebuilt every frame.
(function (AR) {
  'use strict';

  AR.createShowcase = function () {
    const cache = new Map();

    function fighterFor({ base, extra = null, skin = 'classic' }) {
      const key = `${base}+${extra}+${skin}`;
      if (!cache.has(key)) cache.set(key, AR.buildFighter({ base, extra, skin }));
      return cache.get(key);
    }

    return {
      fighterFor,
      tick() { for (const f of cache.values()) f.age++; },
      // Feet at (x, y); facing 1 = right, -1 = left.
      draw(ctx, pick, x, y, { scale = 1, facing = 1 } = {}) {
        const f = fighterFor(pick);
        Object.assign(f, { x: 0, y: 0, facing, state: 'idle', grounded: true });
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(scale, scale);
        AR.draw.shadow(ctx, 0, 0, f.w, 0);
        AR.drawAnimal(ctx, f);
        ctx.restore();
        return f;
      },
    };
  };
})(window.AR = window.AR || {});

// ---- js/ui/select-view.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Draws the select screen: a scrolling list of every animal, in a section per
// group (each with its "?" random tile), a "how fusion works" guide in the middle,
// and a card per player showing their
// step, fighter, stats and abilities, each labelled SPECIAL / ULTIMATE / TRAIT.
// Tapping (or clicking) an ability, or pressing the special 1 key, opens a
// panel describing it. On touch screens it adds big CONFIRM and BACK buttons.
(function (AR) {
  'use strict';

  const { WIDTH: W, PLAYER_COLORS } = AR.config;
  const D = AR.draw;
  const COLS = AR.PICKER_COLS;
  const TILE = 96;
  const GAP = 8;
  const GRID_X = (W - (COLS * TILE + (COLS - 1) * GAP)) / 2;
  // The list's window on screen; the list scrolls inside it.
  const LIST = Object.freeze({ x: 410, y: 58, w: 460, h: 454 });
  AR.SELECT_LIST = LIST;
  const GUIDE = { x: 410, y: LIST.y + LIST.h + 12, w: 460, h: 700 - (LIST.y + LIST.h) - 12 };
  const HEADING = 34; // height of a section's name above its tiles
  const SECTION_GAP = 10;
  // Where each section starts inside the list (list coordinates: 0 = the top of the list).
  const SECTIONS = [];
  let listHeight = 0;
  for (let g = 0; g < AR.ANIMAL_GROUPS.length; g++) {
    SECTIONS.push({ heading: listHeight, tiles: listHeight + HEADING });
    listHeight += HEADING + Math.ceil(AR.groupTiles(g) / COLS) * (TILE + GAP) - GAP + SECTION_GAP;
  }
  const MAX_SCROLL = Math.max(0, listHeight - LIST.h);
  AR.SELECT_MAX_SCROLL = MAX_SCROLL;
  AR.clampSelectScroll = (s) => Math.min(MAX_SCROLL, Math.max(0, s));
  const CARD_W = 360;
  const CARD_X = [30, W - 30 - CARD_W];
  const PLAYER_TINTS = ['rgba(255, 107, 90, 0.35)', 'rgba(90, 180, 255, 0.35)'];
  const DIM = '#c9b8a8';
  const STATS = [['Health', (f) => f.maxHp, 170], ['Power', (f) => f.stats.power, 1.4],
    ['Speed', (f) => f.stats.speed, 7], ['Jump', (f) => f.stats.jump, 25]];
  // What each step asks the player, shown big on their card.
  const STEPS = {
    base: ['STEP 1 OF 2', 'Choose your BODY'],
    extra: ['STEP 2 OF 2', 'Choose a FUSION'],
    ready: ['', 'READY!'],
  };
  const HOW_FUSION_WORKS = [
    'BODY (1st pick): look, stats, special 1',
    'FUSION (2nd pick): parts, special 2, trait',
    'Same animal twice = PUREBRED (stronger)',
    '?  = a random animal',
  ];
  // The ability rows on each card, and the colour of each kind's label.
  const ROW_Y = 552;
  const ROW_GAP = 26;
  const KIND_COLORS = { SPECIAL: '#5ad8ff', ULTIMATE: '#ffd23c', TRAIT: '#9be15d' };
  const INFO = { y: 128, h: 254 }; // the details panel, over the fighter picture
  const rowBox = (n, i) => ({ x: CARD_X[n] + 12, y: ROW_Y + i * ROW_GAP - 20, w: CARD_W - 24, h: ROW_GAP });
  const MAX_ROWS = 5; // two specials, an ultimate, two traits
  AR.SELECT_MAX_ROWS = MAX_ROWS;
  AR.selectRowBox = rowBox; // where row i of player n's card is (for tapping)
  const CONFIRM_LABELS = { base: 'CONFIRM BODY', extra: 'CONFIRM FUSION', ready: 'READY' };
  const SKIN_Y = 148; // the colour line, under the step title
  AR.selectSkinBox = (n) => ({ x: CARD_X[n] + 30, y: SKIN_Y - 22, w: CARD_W - 60, h: 30 });

  // Big touch buttons under the guide text.
  const BUTTON_Y = 634;
  AR.SELECT_BUTTONS = Object.freeze({
    confirm: Object.freeze({ x: 425, y: BUTTON_Y, w: 210, h: 60 }),
    back: Object.freeze({ x: 645, y: BUTTON_Y, w: 210, h: 60 }),
  });

  // Tile i of section g: its top in list coordinates, and its place on screen
  // when the list is scrolled down by `scroll`.
  const tileTop = (g, i) => SECTIONS[g].tiles + Math.floor(i / COLS) * (TILE + GAP);
  const tileAt = (g, i, scroll) => [GRID_X + (i % COLS) * (TILE + GAP), LIST.y + tileTop(g, i) - scroll];
  const inside = (x, y, r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

  // The tile at game position (x, y) with the list scrolled by `scroll`:
  // { group, index }, or null (also for tiles scrolled out of the window).
  AR.selectTileAt = (x, y, scroll = 0) => {
    if (!inside(x, y, LIST)) return null;
    for (let g = 0; g < AR.ANIMAL_GROUPS.length; g++) {
      for (let i = 0; i < AR.groupTiles(g); i++) {
        const [tx, ty] = tileAt(g, i, scroll);
        if (inside(x, y, { x: tx, y: ty, w: TILE, h: TILE })) return { group: g, index: i };
      }
    }
    return null;
  };

  // The scroll that keeps tile i of section g in view, moving as little as
  // possible (and showing the section's name when it is the first row).
  AR.selectFollow = (scroll, g, i) => {
    const top = tileTop(g, i) - (i < COLS ? HEADING : 6);
    const bottom = tileTop(g, i) + TILE + 6;
    if (top < scroll) return AR.clampSelectScroll(top);
    if (bottom > scroll + LIST.h) return AR.clampSelectScroll(bottom - LIST.h);
    return scroll;
  };

  // The touch button ('confirm' or 'back') at (x, y), or null.
  AR.selectButtonAt = (x, y) =>
    Object.keys(AR.SELECT_BUTTONS).find((id) => inside(x, y, AR.SELECT_BUTTONS[id])) || null;

  // The ability row at (x, y): { player, row }, or null.
  AR.selectInfoAt = (x, y) => {
    for (const n of [0, 1]) {
      for (let i = 0; i < MAX_ROWS; i++) if (inside(x, y, rowBox(n, i))) return { player: n, row: i };
    }
    return null;
  };

  // The player whose card is at (x, y), or -1.
  AR.selectCardAt = (x, y) => [0, 1].find((n) => inside(x, y, { x: CARD_X[n], y: 20, w: CARD_W, h: 680 })) ?? -1;

  const animalName = (id) => (id === 'random' ? '?' : AR.animalById(id).name);

  // Where a card's 3D preview goes: around the spot its 2D picture stands (feet at y 330).
  const previewBox = (cx) => ({ x: cx - 130, y: 145, w: 260, h: 220 });
  AR.selectPreviewBox = previewBox;

  AR.createSelectView = function (showcase = AR.createShowcase()) {
    let frame = 0;
    // While "?" is selected the preview flicks through the animals.
    const spinning = () => AR.ROSTER[Math.floor(frame / 6) % AR.ROSTER.length].id;
    const shown = (id) => (id === 'random' ? spinning() : id);

    function drawTile(ctx, g, i, pickers, scroll) {
      const [x, y] = tileAt(g, i, scroll);
      D.panel(ctx, x, y, TILE, TILE);
      if (AR.isRandomTile(g, i)) {
        D.text(ctx, '?', x + TILE / 2, y + 66, { size: 60, fill: '#5ad8ff' });
        D.text(ctx, 'Random', x + TILE / 2, y + TILE - 10, { size: 14 });
        return;
      }
      const group = AR.ANIMAL_GROUPS[g];
      const a = AR.animalById(group.animals[i]);
      pickers.forEach((p, n) => {
        if (p.base === a.id) D.panel(ctx, x, y, TILE, TILE, PLAYER_TINTS[n]); // chosen as a body
      });
      showcase.draw(ctx, { base: a.id }, x + TILE / 2, y + TILE - 26, { scale: 0.38 });
      D.text(ctx, group.labels[a.id] || a.name, x + TILE / 2, y + TILE - 10, { size: 14 });
    }

    // Only rows that show in the window are drawn.
    const showing = (y, h) => y + h >= LIST.y && y <= LIST.y + LIST.h;

    function drawHeading(ctx, g, scroll) {
      const y = LIST.y + SECTIONS[g].heading - scroll;
      if (!showing(y, HEADING)) return;
      D.text(ctx, AR.ANIMAL_GROUPS[g].name, W / 2, y + 24, { size: 17, fill: '#5ad8ff' });
      ctx.fillStyle = 'rgba(90, 216, 255, 0.5)';
      ctx.fillRect(GRID_X, y + 14, 70, 2);
      ctx.fillRect(GRID_X + COLS * (TILE + GAP) - GAP - 70, y + 14, 70, 2);
    }

    // Where the window is in the whole list, at its right edge.
    function drawScrollBar(ctx, scroll) {
      if (!MAX_SCROLL) return;
      const x = LIST.x + LIST.w - 12;
      ctx.fillStyle = 'rgba(43, 15, 21, 0.6)';
      ctx.fillRect(x, LIST.y, 6, LIST.h);
      const h = (LIST.h * LIST.h) / listHeight;
      ctx.fillStyle = '#5ad8ff';
      ctx.fillRect(x, LIST.y + ((LIST.h - h) * scroll) / MAX_SCROLL, 6, h);
    }

    function drawList(ctx, pickers, scroll) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(LIST.x, LIST.y, LIST.w, LIST.h);
      ctx.clip();
      AR.ANIMAL_GROUPS.forEach((_, g) => {
        drawHeading(ctx, g, scroll);
        for (let i = 0; i < AR.groupTiles(g); i++) {
          if (showing(tileAt(g, i, scroll)[1], TILE)) drawTile(ctx, g, i, pickers, scroll);
        }
      });
      pickers.forEach((p, n) => {
        if (p.step === 'ready') return;
        const [x, y] = tileAt(p.group, p.cursor, scroll);
        const inset = n * 6; // both cursors stay visible on the same tile
        ctx.lineWidth = 5;
        ctx.strokeStyle = PLAYER_COLORS[n];
        ctx.strokeRect(x + inset, y + inset, TILE - inset * 2, TILE - inset * 2);
        D.text(ctx, `${n + 1}P`, n ? x + TILE - 16 : x + 16, y + 20, { size: 15, fill: PLAYER_COLORS[n] });
      });
      ctx.restore();
      drawScrollBar(ctx, scroll);
    }

    // "BODY Pig + FUSION Chicken": what each pick is, side by side.
    function drawRecipe(ctx, x, pick, step) {
      const pure = !pick.extra || pick.extra === pick.base;
      const fusion = step === 'base' ? '...' : pure ? 'same = Purebred' : animalName(pick.extra);
      const halves = [['BODY', animalName(pick.base)], ['FUSION', fusion]];
      halves.forEach(([label, name], i) => {
        const cx = x + 92 + i * 176;
        D.text(ctx, label, cx, 398, { size: 13, fill: DIM });
        D.text(ctx, name, cx, 422, { size: 18 });
      });
      D.text(ctx, '+', x + CARD_W / 2, 418, { size: 24, fill: DIM });
    }

    function drawDetails(ctx, f, x, n, { keys, touch, info }) {
      STATS.forEach(([label, value, max], i) => {
        const y = 436 + i * 21;
        D.text(ctx, label, x + 24, y + 12, { size: 15, align: 'left' });
        D.bar(ctx, x + 110, y, CARD_W - 140, 12, Math.min(1, value(f) / max), { fill: PLAYER_COLORS[n] });
      });
      AR.describeFighter(f).forEach((row, i) => {
        const y = ROW_Y + i * ROW_GAP;
        if (info === i) { const r = rowBox(n, i); D.panel(ctx, r.x, r.y, r.w, r.h, 'rgba(90, 216, 255, 0.3)'); }
        D.text(ctx, row.kind, x + 24, y, { size: 12, align: 'left', fill: KIND_COLORS[row.kind] });
        const key = row.slot && keys ? `${AR.controlLabel(row.slot, touch)}  ` : '';
        D.text(ctx, key + row.name, x + 110, y, { size: touch ? 17 : 15, align: 'left' });
      });
      const how = touch ? 'Tap a line to see what it does'
        : keys ? `Click a line or press ${AR.keyLabel('special1')} for details` : 'Click a line to see what it does';
      D.text(ctx, how, x + CARD_W / 2, 688, { size: 13, fill: DIM });
    }

    // The details of one ability, over the fighter picture.
    function drawInfo(ctx, row, x, { keys, touch }) {
      const cx = x + CARD_W / 2;
      D.panel(ctx, x + 12, INFO.y, CARD_W - 24, INFO.h, '#1d0a10');
      D.text(ctx, row.kind, cx, INFO.y + 28, { size: 15, fill: KIND_COLORS[row.kind] });
      D.text(ctx, row.name, cx, INFO.y + 60, { size: 26 });
      const lines = [...row.facts, AR.ABILITY_KINDS[row.kind]].flatMap((t) => D.wrap(t, 34));
      lines.slice(0, 7).forEach((line, i) => D.text(ctx, line, cx, INFO.y + 92 + i * 22, { size: 16 }));
      D.text(ctx, touch ? 'Tap again to close'
        : keys ? `Click to close   ${AR.keyLabel('special1')}: next` : 'Click again to close', cx, INFO.y + INFO.h - 12,
        { size: 13, fill: DIM });
    }

    // Who a card belongs to: its title, whose keys it shows (null: none) and
    // what it says while that player is still choosing.
    function owner(n, { cpuLevel, online, dummy }) {
      if (online) {
        const mine = n === online.me;
        return { title: mine ? 'YOU' : 'FRIEND', keys: mine, waiting: mine ? null : 'Choosing...' };
      }
      if (n === 0) return { title: 'YOU', keys: true, waiting: null };
      return { title: dummy ? 'DUMMY' : cpuLevel ? `CPU (${cpuLevel})` : 'CPU', keys: false, waiting: 'Picks after you' };
    }

    function drawCard(ctx, p, n, blink, opts) {
      const { touch, info } = opts;
      const who = owner(n, opts);
      const x = CARD_X[n];
      const cx = x + CARD_W / 2;
      D.panel(ctx, x, 20, CARD_W, 680);
      D.text(ctx, who.title, cx, 52, { size: 22, fill: PLAYER_COLORS[n] });

      const [small, big] = who.waiting && p.step !== 'ready' ? ['', who.waiting] : STEPS[p.step];
      D.text(ctx, small, cx, 84, { size: 16, fill: DIM });
      if (p.step !== 'ready' || blink) D.text(ctx, big, cx, 116, { size: 28, fill: PLAYER_COLORS[n] });

      const pick = p.preview();
      const showPick = { base: shown(pick.base), extra: pick.extra && shown(pick.extra), skin: opts.skins[n] };
      const facing = n ? -1 : 1;
      // 3D RUMBLE: the fighter's 3D model, turning; otherwise (or until 3D is ready) the 2D picture.
      const f = showcase.fighterFor(showPick);
      if (!opts.preview3d?.draw(ctx, f, previewBox(cx), { facing })) showcase.draw(ctx, showPick, cx, 330, { facing });
      if (n === opts.skinCard && opts.skinLine && info[n] === null) drawSkinLine(ctx, cx, opts.skinLine, { touch, keys: who.keys });
      const mystery = pick.base === 'random' || pick.extra === 'random';
      D.text(ctx, mystery ? '???' : f.name, cx, 372, { size: 30 });
      drawRecipe(ctx, x, pick, p.step);
      if (mystery) {
        D.text(ctx, 'A random animal is picked', cx, 500, { size: 18 });
        D.text(ctx, 'when you confirm.', cx, 526, { size: 18 });
      } else {
        drawDetails(ctx, f, x, n, { keys: who.keys, touch, info: info[n] });
        const row = info[n] === null ? null : AR.describeFighter(f)[info[n]];
        if (row) drawInfo(ctx, row, x, { keys: who.keys, touch });
      }
    }

    // "< Colour: Golden  3/4 (T) >": the body's colour skin and how many are unlocked.
    function drawSkinLine(ctx, cx, { name, have, total }, { touch, keys }) {
      const key = have > 1 && keys && !touch ? `  (${AR.keyLabel('special2')})` : '';
      const text = `Colour: ${name}  ${have}/${total}${key}`;
      D.text(ctx, have > 1 ? `<  ${text}  >` : text, cx, SKIN_Y, { size: 16, fill: have > 1 ? '#ffd23c' : DIM });
    }

    // Arcade: no CPU pick on this screen, the rivals come later.
    const ARCADE_LINES = ['6 CPU rivals in a row,', 'each one tougher.', '',
      'The last one is a BOSS:', 'more health, harder hits.', '', 'Lose? Continue as often', 'as you like.'];
    function drawArcadeCard(ctx) {
      const x = CARD_X[1];
      const cx = x + CARD_W / 2;
      D.panel(ctx, x, 20, CARD_W, 680);
      D.text(ctx, 'ARCADE', cx, 52, { size: 22, fill: PLAYER_COLORS[1] });
      D.text(ctx, 'Your rivals', cx, 116, { size: 28, fill: PLAYER_COLORS[1] });
      D.text(ctx, '?', cx, 330, { size: 170, fill: DIM });
      ARCADE_LINES.forEach((line, i) => D.text(ctx, line, cx, 430 + i * 30, { size: 19 }));
    }

    function drawButton(ctx, r, label, enabled) {
      D.panel(ctx, r.x, r.y, r.w, r.h, enabled ? 'rgba(90, 216, 255, 0.35)' : 'rgba(43, 15, 21, 0.72)');
      D.text(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 8, { size: 22, fill: enabled ? undefined : DIM });
    }

    function drawGuide(ctx, countdown, p1, { online, touch }) {
      const g = GUIDE;
      D.panel(ctx, g.x, g.y, g.w, g.h);
      if (countdown !== null) {
        D.text(ctx, 'GET READY!', W / 2, g.y + g.h / 2 + 20, { size: 56 });
        return;
      }
      D.text(ctx, 'HOW FUSION WORKS', W / 2, g.y + 22, { size: 18, fill: '#5ad8ff' });
      HOW_FUSION_WORKS.forEach((line, i) => D.text(ctx, line, W / 2, g.y + 42 + i * 19, { size: 15 }));
      if (touch) {
        const { confirm, back } = AR.SELECT_BUTTONS;
        drawButton(ctx, confirm, CONFIRM_LABELS[p1.step], p1.step !== 'ready');
        drawButton(ctx, back, 'BACK', true);
        return;
      }
      const fill = PLAYER_COLORS[online ? online.me : 0];
      D.text(ctx, `W A S D or arrows select   ${AR.keyLabel('light')} confirm   ${AR.keyLabel('heavy')} back`,
        W / 2, g.y + 136, { size: 15, fill });
      D.text(ctx, `${AR.keyLabel('special1')} ability info   ${AR.keyLabel('special2')} colour   Mouse wheel scrolls`, W / 2, g.y + 158, { size: 15, fill });
    }

    return {
      tick() { frame++; showcase.tick(); },
      // cpuLevel: the CPU difficulty name (player 2 is the CPU when not online).
      // online: { me } in an online room (cards say YOU / FRIEND), else null.
      // touch: touch controls are showing (touch buttons and hints instead of keys).
      // info: per player, the ability row whose details are open (or null).
      // dummy: Training mode (player 2 is the practice dummy).
      // skins: per player, the colour skin to show. skinLine: player 1's colour
      // line ({ name, have, total }), or null to hide it.
      // arcade: Arcade mode (only the player picks here).
      // scroll: how far the animal list is scrolled down (game pixels).
      // preview3d: draws the 3D preview on the cards (js/render3d/preview-3d.js), or null for 2D.
      draw(ctx, pickers, countdown, blinkFrame,
        { cpuLevel = null, online = null, dummy = false, touch = false, info = [null, null], arcade = false, scroll = 0,
          skins = ['classic', 'classic'], skinLine = null, skinCard = 0, preview3d = null } = {}) {
        const opts = { cpuLevel, online, dummy, touch, info, skins, skinLine, skinCard, preview3d };
        D.text(ctx, 'CHOOSE YOUR ANIMALS', W / 2, 44, { size: 26 });
        drawList(ctx, arcade ? pickers.slice(0, 1) : pickers, AR.clampSelectScroll(scroll));
        pickers.forEach((p, n) => (arcade && n === 1 ? drawArcadeCard(ctx) : drawCard(ctx, p, n, blinkFrame % 40 < 28, opts)));
        drawGuide(ctx, countdown, pickers[online ? online.me : 0], opts); // the touch buttons act for this player
      },
    };
  };
})(window.AR = window.AR || {});

// ---- js/ui/arcade-view.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Draws the Arcade screen between fights: your fusion vs the next rival, the
// ladder of six rivals (beaten ones ticked, later ones hidden), and two big
// buttons (they work by tapping too). After the last rival: the results.
(function (AR) {
  'use strict';

  const { WIDTH: W, PLAYER_COLORS } = AR.config;
  const D = AR.draw;
  const DIM = '#c9b8a8';
  const GOLD = '#ffd23c';
  const SLOT = { w: 170, h: 64, gap: 12, y: 482 };
  const BUTTON_Y = 610;

  // The two buttons: [main, other]. Their size and place, for drawing and tapping.
  AR.ARCADE_BUTTONS = Object.freeze({
    go: Object.freeze({ x: W / 2 - 280, y: BUTTON_Y, w: 270, h: 70 }),
    quit: Object.freeze({ x: W / 2 + 10, y: BUTTON_Y, w: 270, h: 70 }),
  });
  const inside = (x, y, r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  AR.arcadeButtonAt = (x, y) => Object.keys(AR.ARCADE_BUTTONS).find((id) => inside(x, y, AR.ARCADE_BUTTONS[id])) || null;

  const fusionName = (pick) => AR.fuse(pick.base, pick.extra).name;

  function button(ctx, r, label, main) {
    D.panel(ctx, r.x, r.y, r.w, r.h, main ? 'rgba(90, 216, 255, 0.4)' : 'rgba(43, 15, 21, 0.75)');
    D.text(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 9, { size: 24 });
  }

  // The six rivals in a row.
  function drawLadder(ctx, run) {
    const n = run.rivals.length;
    const left = (W - (n * SLOT.w + (n - 1) * SLOT.gap)) / 2;
    run.rivals.forEach((rival, i) => {
      const x = left + i * (SLOT.w + SLOT.gap);
      const now = i === run.stage;
      D.panel(ctx, x, SLOT.y, SLOT.w, SLOT.h, now ? 'rgba(90, 216, 255, 0.35)' : 'rgba(43, 15, 21, 0.75)');
      const cx = x + SLOT.w / 2;
      const label = rival.boss ? 'BOSS' : `FIGHT ${i + 1}`;
      D.text(ctx, label, cx, SLOT.y + 24, { size: 15, fill: rival.boss ? GOLD : DIM });
      const text = i < run.stage ? 'WON' : now ? fusionName(rival) : '?';
      D.text(ctx, text, cx, SLOT.y + 50, { size: text.length > 14 ? 13 : 17, fill: i < run.stage ? '#9be15d' : undefined });
    });
  }

  AR.createArcadeView = function () {
    const showcase = AR.createShowcase();

    function drawFighter(ctx, pick, x, facing, color, title) {
      showcase.draw(ctx, pick, x, 380, { scale: 1.1, facing });
      D.text(ctx, title, x, 120, { size: 22, fill: color });
      D.text(ctx, fusionName(pick), x, 430, { size: 30 });
    }

    function drawResults(ctx, run, { newStar, newSkins, touch }) {
      D.text(ctx, 'ARCADE CLEAR!', W / 2, 90, { size: 64, fill: GOLD });
      showcase.draw(ctx, run.pick, W / 2, 380, { scale: 1.3 });
      D.text(ctx, fusionName(run.pick), W / 2, 432, { size: 34 });
      D.text(ctx, `Time ${AR.formatTime(run.frames)}     Continues ${run.continues}`, W / 2, 485, { size: 28 });
      if (newStar) D.text(ctx, 'NEW: an Arcade star in your Fusion Dex!', W / 2, 535, { size: 24, fill: GOLD });
      if (newSkins.length) D.text(ctx, `NEW COLOUR: ${newSkins.join(', ')}!`, W / 2, 570, { size: 24, fill: GOLD });
      const ok = { ...AR.ARCADE_BUTTONS.go, x: W / 2 - 135 };
      button(ctx, ok, touch ? 'OK' : `OK (${AR.keyLabel('light')})`, true);
    }

    return {
      tick: () => showcase.tick(),
      // run: the Arcade run. newStar: this clear was the fusion's first.
      draw(ctx, run, { newStar = false, newSkins = [], touch = false } = {}) {
        if (run.cleared) return drawResults(ctx, run, { newStar, newSkins, touch });
        const rival = run.rival;
        D.text(ctx, 'ARCADE', W / 2, 60, { size: 48 });
        D.text(ctx, run.lost ? 'DEFEATED!' : rival.boss ? 'FINAL FIGHT' : `FIGHT ${run.stage + 1} OF ${run.rivals.length}`,
          W / 2, 210, { size: 44, fill: run.lost ? '#ff6b5a' : rival.boss ? GOLD : '#5ad8ff' });
        D.text(ctx, 'VS', W / 2, 300, { size: 72 });
        D.text(ctx, `Time ${AR.formatTime(run.frames)}   Continues ${run.continues}`, W / 2, 360, { size: 20, fill: DIM });
        D.text(ctx, `at the ${AR.stageById(rival.stageId).name}`, W / 2, 395, { size: 22, fill: DIM });
        drawFighter(ctx, run.pick, 250, 1, PLAYER_COLORS[0], 'YOU');
        drawFighter(ctx, rival, W - 250, -1, rival.boss ? GOLD : PLAYER_COLORS[1],
          `${rival.boss ? 'BOSS' : 'CPU'} (${AR.CPU_LEVELS[rival.level].name})`);
        drawLadder(ctx, run);
        const key = (action) => (touch ? '' : ` (${AR.keyLabel(action)})`);
        button(ctx, AR.ARCADE_BUTTONS.go, `${run.lost ? 'TRY AGAIN' : 'FIGHT!'}${key('light')}`, true);
        button(ctx, AR.ARCADE_BUTTONS.quit, `GIVE UP${key('heavy')}`, false);
      },
    };
  };
})(window.AR = window.AR || {});

// ---- js/ui/dex-view.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Draws the Fusion Dex: a grid of fusions (rows: body animals of one group,
// columns: fusion animals of one group, each picked with a tab) and a panel
// about the selected one. Found fusions (won a match with) show both animals'
// colours, their wins, and a star once they have cleared Arcade. Unfound ones
// are "?", with the recipe as a hint.
(function (AR) {
  'use strict';

  const D = AR.draw;
  const DIM = '#c9b8a8';
  const GOLD = '#ffd23c';
  const SELECTED = '#5ad8ff';
  const MAX = Math.max(...AR.ANIMAL_GROUPS.map((g) => g.animals.length)); // the biggest group
  const CELL = { w: 58, h: 47, gap: 3 };
  const GRID = { x: 1260 - (MAX * CELL.w + (MAX - 1) * CELL.gap), y: 92 };
  const PANEL = { x: 20, y: 20, w: 400, h: 680 };
  AR.DEX_BACK = Object.freeze({ x: 120, y: 615, w: 200, h: 62 });
  // The two sets of tabs: which group the rows show, and which the columns show.
  const TAB_SETS = {
    rows: { label: 'BODY', key: 'special1', x: 540, w: 300 },
    cols: { label: 'FUSION', key: 'special2', x: 960, w: 300 },
  };
  const TAB = { y: 16, h: 34, gap: 6 };

  const groups = () => AR.ANIMAL_GROUPS;
  const tabBox = (side, g) => {
    const set = TAB_SETS[side];
    const w = (set.w - (groups().length - 1) * TAB.gap) / groups().length;
    return { x: set.x + g * (w + TAB.gap), y: TAB.y, w, h: TAB.h };
  };
  const cellRect = (row, col) => ({
    x: GRID.x + col * (CELL.w + CELL.gap), y: GRID.y + row * (CELL.h + CELL.gap), w: CELL.w, h: CELL.h,
  });
  const inside = (x, y, r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  const label = (g, id) => groups()[g].labels[id] || AR.animalById(id).name;

  // The cell at (x, y) for the groups showing ({ rows, cols }): { row, col }, or null.
  AR.dexCellAt = (x, y, { rows, cols }) => {
    for (let row = 0; row < groups()[rows].animals.length; row++) {
      for (let col = 0; col < groups()[cols].animals.length; col++) {
        if (inside(x, y, cellRect(row, col))) return { row, col };
      }
    }
    return null;
  };
  // The tab at (x, y): { side: 'rows' | 'cols', group }, or null.
  AR.dexTabAt = (x, y) => {
    for (const side of Object.keys(TAB_SETS)) {
      const group = groups().findIndex((_, g) => inside(x, y, tabBox(side, g)));
      if (group >= 0) return { side, group };
    }
    return null;
  };
  AR.dexBackAt = (x, y) => inside(x, y, AR.DEX_BACK);

  AR.createDexView = function () {
    const showcase = AR.createShowcase();

    // The fusion under the cursor ({ rows, row, cols, col }).
    const fusionAt = (at) =>
      AR.fusionOf(groups()[at.rows].animals[at.row], groups()[at.cols].animals[at.col]);

    function drawCell(ctx, r, f, progress, selected) {
      const wins = progress.wins(f.key);
      if (wins) {
        ctx.fillStyle = AR.animalById(f.base).colors.body;
        ctx.fillRect(r.x, r.y, r.w / 2, r.h);
        ctx.fillStyle = AR.animalById(f.extra || f.base).colors.body;
        ctx.fillRect(r.x + r.w / 2, r.y, r.w / 2, r.h);
        D.text(ctx, `x${wins}`, r.x + r.w - 4, r.y + r.h - 6, { size: 13, align: 'right' });
        if (progress.clears(f.key)) D.text(ctx, '\u2605', r.x + 11, r.y + 18, { size: 16, fill: GOLD });
      } else {
        ctx.fillStyle = 'rgba(29, 10, 16, 0.85)';
        ctx.fillRect(r.x, r.y, r.w, r.h);
        D.text(ctx, '?', r.x + r.w / 2, r.y + r.h / 2 + 8, { size: 22, fill: DIM });
      }
      ctx.lineWidth = selected ? 5 : 2;
      ctx.strokeStyle = selected ? SELECTED : D.OUTLINE;
      ctx.strokeRect(r.x, r.y, r.w, r.h);
    }

    function drawGrid(ctx, at, progress) {
      const bodies = groups()[at.rows].animals;
      const extras = groups()[at.cols].animals;
      extras.forEach((id, col) => {
        const r = cellRect(0, col);
        D.text(ctx, label(at.cols, id), r.x + CELL.w / 2, GRID.y - 10, { size: 11 });
      });
      bodies.forEach((body, row) => {
        const r = cellRect(row, 0);
        D.text(ctx, label(at.rows, body), GRID.x - 8, r.y + CELL.h / 2 + 5, { size: 13, align: 'right' });
        extras.forEach((extra, col) => {
          drawCell(ctx, cellRect(row, col), AR.fusionOf(body, extra), progress, row === at.row && col === at.col);
        });
      });
    }

    function drawTabs(ctx, at, touch) {
      for (const [side, set] of Object.entries(TAB_SETS)) {
        const hint = touch ? '' : ` [${AR.keyLabel(set.key)}]`;
        D.text(ctx, set.label + hint, set.x - 8, TAB.y + 23, { size: 14, fill: DIM, align: 'right' });
        groups().forEach((group, g) => {
          const r = tabBox(side, g);
          const on = g === at[side];
          D.panel(ctx, r.x, r.y, r.w, r.h, on ? 'rgba(90, 216, 255, 0.35)' : 'rgba(43, 15, 21, 0.72)');
          D.text(ctx, group.short, r.x + r.w / 2, r.y + 23, { size: 13, fill: on ? undefined : DIM });
        });
      }
    }

    function drawPanel(ctx, f, progress, touch) {
      const cx = PANEL.x + PANEL.w / 2;
      D.panel(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h);
      D.text(ctx, 'FUSION DEX', cx, 66, { size: 36 });
      D.text(ctx, `${progress.found()} of ${progress.total()} found`, cx, 102, { size: 20, fill: GOLD });
      const name = (id) => AR.animalById(id).name;
      const recipe = f.extra ? `${name(f.base)} + ${name(f.extra)}` : `${name(f.base)}, Purebred`;
      const wins = progress.wins(f.key);
      if (wins) {
        const fighter = showcase.draw(ctx, f, cx, 400, { scale: 1.1 });
        D.text(ctx, fighter.name, cx, 450, { size: 30 });
        D.text(ctx, recipe, cx, 482, { size: 18, fill: DIM });
        D.text(ctx, `Wins: ${wins}`, cx, 525, { size: 22 });
        const clears = progress.clears(f.key);
        D.text(ctx, clears ? `\u2605 Arcade cleared: ${clears}` : 'Not cleared Arcade yet', cx, 556,
          { size: 20, fill: clears ? GOLD : DIM });
      } else {
        D.text(ctx, '?', cx, 360, { size: 200, fill: DIM });
        D.text(ctx, '???', cx, 450, { size: 30 });
        D.text(ctx, recipe, cx, 482, { size: 18, fill: DIM });
        D.text(ctx, 'Win a match with this', cx, 525, { size: 20 });
        D.text(ctx, 'fusion to discover it.', cx, 553, { size: 20 });
      }
      const b = AR.DEX_BACK;
      D.panel(ctx, b.x, b.y, b.w, b.h, 'rgba(90, 216, 255, 0.35)');
      D.text(ctx, touch ? 'BACK' : `BACK (${AR.keyLabel('heavy')})`, b.x + b.w / 2, b.y + b.h / 2 + 8, { size: 24 });
      D.text(ctx, touch ? 'Tap a fusion or a tab' : 'W A S D or arrows: browse', cx, 598, { size: 17, fill: DIM });
    }

    return {
      tick: () => showcase.tick(),
      fusionAt,
      // at: the groups showing and the selected cell ({ rows, row, cols, col }).
      // progress: js/progress/progress.js.
      draw(ctx, at, progress, { touch = false } = {}) {
        drawTabs(ctx, at, touch);
        drawGrid(ctx, at, progress);
        drawPanel(ctx, fusionAt(at), progress, touch);
      },
    };
  };
})(window.AR = window.AR || {});

// ---- js/ui/move-list.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The move list shown beside the pause menu: a fighter's basic controls, then
// each ability (SPECIAL / ULTIMATE / TRAIT) with its key and what it does.
(function (AR) {
  'use strict';

  const D = AR.draw;
  const KIND_COLORS = Object.freeze({ SPECIAL: '#5ad8ff', ULTIMATE: '#ffd23c', TRAIT: '#9be15d' });
  const DIM = '#c9b8a8';
  const PAD = 18;
  const WRAP = 34; // characters per description line

  AR.MOVE_LIST_KIND_COLORS = KIND_COLORS;

  // box: { x, y, w, h }. keys: show this device's keys (false for the CPU, or
  // the friend online). tag: shown after the name, e.g. "(CPU)".
  AR.drawMoveList = function (ctx, f, box, { keys, tag = '', touch = false, color, scheme = null }) {
    const left = { align: 'left' };
    const key = (action) => AR.controlLabel(action, touch, scheme);
    const fp = scheme === 'roam'; // first or third person: walking round the foe
    D.panel(ctx, box.x, box.y, box.w, box.h, 'rgba(29, 10, 16, 0.94)');
    let y = box.y + 34;
    D.text(ctx, `${f.name}${tag ? `  ${tag}` : ''}`, box.x + PAD, y, { ...left, size: 22, fill: color });
    if (keys) {
      y += 26;
      const basics = touch ? (fp ? 'Stick: walk, step round.  JUMP, hold BLOCK.' : 'Stick: move.  JUMP jumps, hold BLOCK.')
        : `${key('light')} punch  ${key('heavy')} kick  both: throw  ${key('block')} block  ${key('jump')} jump`;
      D.text(ctx, basics, box.x + PAD, y, { ...left, size: 14, fill: DIM });
      y += 18;
      const aimed = touch ? 'Up/down + hit: high/low.  PUNCH+KICK: throw.'
        : `Hold ${key('up')}: uppercut, high kick.  ${key('down')}: low jab, sweep.`;
      D.text(ctx, aimed, box.x + PAD, y, { ...left, size: 14, fill: DIM });
    }
    for (const row of AR.describeFighter(f)) {
      y += 30;
      D.text(ctx, row.kind, box.x + PAD, y, { ...left, size: 12, fill: KIND_COLORS[row.kind] });
      const keyText = row.slot && keys ? `${key(row.slot)}  ` : '';
      D.text(ctx, keyText + row.name, box.x + PAD + 82, y, { ...left, size: 17 });
      // Recharge times are left out: the fight screen already shows them counting down.
      const facts = row.facts.filter((t) => !t.startsWith('Recharges'));
      for (const line of facts.flatMap((t) => D.wrap(t, WRAP))) {
        y += 19;
        D.text(ctx, line, box.x + PAD + 82, y, { ...left, size: 13, fill: DIM });
      }
    }
    return y; // where the list ended (tests check it fits)
  };
})(window.AR = window.AR || {});

// ---- js/ui/room-panel.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The online room panel (in index.html): the consent box, Quick play, Create a
// private room, a box for a friend's room code, and (once hosting) the room code
// with its invite link. Only sets text (textContent / value), never HTML.
// view: {
//   help     - instructions at the top
//   choose   - show the consent box, Quick play / Create and the code box
//   consent  - whether the consent box starts ticked
//   joinCode - a code to put in the code box (from a #join= link)
//   code     - the room code to show (or null to hide that part)
//   link     - the invite link that Copy / Share send
//   busy     - working on something: only Back works
// }
(function (AR) {
  'use strict';

  AR.createRoomPanel = function (doc = document) {
    const $ = (id) => doc.getElementById(id);
    const panel = $('room');
    const el = {
      help: $('room-help'), choose: $('room-choose'), consent: $('room-consent'), quick: $('room-quick'),
      create: $('room-create'), joinCode: $('room-join-code'), join: $('room-join'), out: $('room-out'),
      code: $('room-code'), copy: $('room-copy'), share: $('room-share'), status: $('room-status'), back: $('room-back'),
    };
    let handlers = {};
    let view = null;
    let link = '';
    const on = (button, name, arg = () => undefined) => button.addEventListener('click', () => handlers[name]?.(arg()));
    on(el.quick, 'quick');
    on(el.create, 'create');
    on(el.join, 'join', () => el.joinCode.value);
    on(el.back, 'back');
    el.consent.addEventListener('change', () => handlers.consent?.(el.consent.checked));
    el.joinCode.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') handlers.join?.(el.joinCode.value);
    });

    // Copy: the clipboard if allowed, otherwise show the link so it can be copied by hand.
    el.copy.addEventListener('click', async () => {
      try {
        await window.navigator.clipboard.writeText(link);
        el.status.textContent = 'Invite link copied. Paste it into a chat with your friend.';
      } catch {
        el.status.textContent = `Copy this link by hand: ${link}`;
      }
    });
    // Share (phones): send the link straight to a chat app.
    el.share.hidden = typeof window.navigator?.share !== 'function';
    el.share.addEventListener('click', () => {
      window.navigator.share({ text: `Fight me in AniRumble! Room code ${el.code.textContent}`, url: link }).catch(() => {});
    });

    return {
      get view() { return view; },
      // handlers: { quick, create, join(codeText), consent(ticked), back }
      show(newView, newHandlers) {
        view = newView;
        handlers = newHandlers;
        panel.hidden = false;
        el.help.textContent = view.help || '';
        el.choose.hidden = !view.choose;
        if (view.choose) {
          el.consent.checked = Boolean(view.consent);
          if (view.joinCode) el.joinCode.value = view.joinCode;
        }
        el.out.hidden = !view.code;
        el.code.textContent = view.code || '';
        link = view.link || '';
        el.copy.hidden = !link;
        for (const b of [el.quick, el.create, el.join, el.copy, el.share]) b.disabled = Boolean(view.busy);
        el.status.textContent = '';
      },
      status(text) { el.status.textContent = text; },
      hide() {
        panel.hidden = true;
        handlers = {};
        view = null;
        link = '';
        el.code.textContent = '';
        el.status.textContent = '';
        doc.activeElement?.blur?.(); // give the keyboard back to the game
      },
    };
  };
})(window.AR = window.AR || {});

// ---- js/ui/touch-view.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Draws the on-screen touch controls: see-through so the fight shows through,
// brighter while pressed. The stick's knob follows the thumb.
(function (AR) {
  'use strict';

  const D = AR.draw;
  const IDLE = 'rgba(255, 233, 168, 0.18)';
  const PRESSED = 'rgba(90, 216, 255, 0.55)';
  const EDGE = 'rgba(43, 15, 21, 0.55)';

  function circle(ctx, c, r, fill) {
    ctx.fillStyle = fill;
    ctx.strokeStyle = EDGE;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  AR.drawTouchControls = function (ctx, touch, { showBack = false } = {}) {
    const L = AR.touchLayout();
    const held = touch.held();
    if (!touch.pad) return; // menus are tapped directly and draw their own buttons
    if (showBack) {
      circle(ctx, L.back, L.back.r, IDLE);
      D.text(ctx, L.back.label, L.back.x, L.back.y + 5, { size: 15 });
    }

    const push = touch.stickPush();
    circle(ctx, L.stick, L.stick.r, IDLE);
    const reach = push ? Math.min(1, L.stick.r / Math.max(1, Math.hypot(push.dx, push.dy))) : 0;
    const knob = { x: L.stick.x + (push ? push.dx * reach : 0), y: L.stick.y + (push ? push.dy * reach : 0) };
    circle(ctx, knob, 48, push ? PRESSED : IDLE);

    for (const b of L.buttons) {
      circle(ctx, b, b.r, held[b.id] ? PRESSED : IDLE);
      D.text(ctx, b.label, b.x, b.y + 7, { size: b.r > 50 ? 20 : 17 });
    }
  };
})(window.AR = window.AR || {});

// ---- js/ui/screen-fit.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Makes the game fill the screen: sizes the canvas to the screen's shape
// (js/core/view.js), and on phones asks the browser for full screen (no
// address bar) turned sideways, where the browser allows it.
(function (AR) {
  'use strict';

  // Size the canvas for a screen of width x height CSS pixels. The canvas
  // holds the whole view in game units and CSS scales it to the screen.
  AR.fitCanvas = function (canvas, width, height) {
    const v = AR.fitView(width, height);
    if (canvas.width !== v.w) canvas.width = v.w;
    if (canvas.height !== v.h) canvas.height = v.h;
    const scale = Math.min(width / v.w, height / v.h); // fills it, unless the shape is beyond the limits
    canvas.style.width = `${Math.round(v.w * scale)}px`;
    canvas.style.height = `${Math.round(v.h * scale)}px`;
    return v;
  };

  // Full screen, sideways. Browsers only allow this straight after a tap, and
  // some (iPhone) not at all: then nothing happens and the game still works.
  AR.enterFullscreen = function (doc = document, screen = window.screen) {
    const page = doc.documentElement;
    if (doc.fullscreenElement || typeof page?.requestFullscreen !== 'function') return;
    Promise.resolve(page.requestFullscreen({ navigationUI: 'hide' }))
      .then(() => screen?.orientation?.lock?.('landscape'))
      .catch(() => { /* not allowed here: keep playing in the page */ });
  };
})(window.AR = window.AR || {});

// ---- js/scenes/director.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Switches between screens (scenes): title, select, fight.
// Each scene file adds a factory to AR.SCENES: (director, args) -> scene, where
// a scene has update(inputs), draw(ctx) and optionally escape(), tap(x, y),
// scroll(dy), leave() (called when another screen takes over)
// and usesPad (true when it needs the on-screen touch pad).
// director.env holds things every scene shares (arena, HUD, debug options).
(function (AR) {
  'use strict';

  AR.SCENES = {};

  AR.createDirector = function ({ scenes = AR.SCENES, env = {} } = {}) {
    let scene = null;
    const d = {
      env,
      name: null,
      get scene() { return scene; },
      go(name, args = {}) {
        if (!scenes[name]) throw new Error(`Unknown scene: ${name}`);
        scene?.leave?.(); // the old screen tidies up (a 3D fight frees its 3D things)
        d.name = name;
        scene = scenes[name](d, args);
      },
      update: (inputs) => scene.update(inputs),
      draw: (ctx) => scene.draw(ctx),
      escape: () => scene.escape?.(),
      canEscape: () => Boolean(scene.escape), // whether a Back button makes sense here
      usesPad: () => Boolean(scene.usesPad),  // fights need the touch pad; menus are tapped
      tap: (x, y) => scene.tap?.(x, y),       // a touch at game position (x, y)
      scroll: (dy) => scene.scroll?.(dy),     // drag or mouse wheel: move a list by dy (down is positive)
      pause: () => scene.pause?.(),           // the page was hidden: pause a fight
      emit: (type, data) => env.events?.emit(type, data), // report something for sound
    };
    return d;
  };
})(window.AR = window.AR || {});

// ---- js/scenes/title.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Title screen: the logo, two showcase fusions that change every few seconds,
// and the menu as buttons (js/menus/options.js): the kinds of play first, then
// that kind's modes and settings, with a line saying what the picked button does.
// The background shows the chosen stage (or the last one seen, for Random).
(function (AR) {
  'use strict';

  const { WIDTH: W, HEIGHT: H, GROUND_Y } = AR.config;
  const D = AR.draw;
  const SWAP_FRAMES = 180;
  const SELECTED = '#5ad8ff';
  const SOFT = '#f6d9a0';
  const FILL = { on: 'rgba(90, 216, 255, 0.4)', off: 'rgba(43, 15, 21, 0.78)', back: 'rgba(43, 15, 21, 0.55)' };
  const ABOUT_Y = 600;
  const SHOWCASE = [
    [{ base: 'pig', extra: 'chicken' }, { base: 'lion', extra: 'shark' }],
    [{ base: 'turtle', extra: 'porcupine' }, { base: 'frog', extra: 'snake' }],
    [{ base: 'chicken', extra: 'lion' }, { base: 'shark', extra: 'frog' }],
    [{ base: 'snake', extra: 'turtle' }, { base: 'porcupine', extra: 'pig' }],
  ];

  // The screen each mode starts on.
  const STARTS = { cpu: 'select', rumble3d: 'select', firstPerson: 'select', thirdPerson: 'select', arcade: 'select', training: 'select', online: 'online', dex: 'dex' };

  AR.SCENES.title = function (director) {
    const { settings } = director.env;
    const showcase = AR.createShowcase();
    const menu = AR.createOptionsMenu(settings);
    const progress = AR.progressFor(director.env);
    let frame = 0;
    const preview = () => { if (settings.stage && settings.stage !== 'random') director.env.arena.use(settings.stage); };
    preview();
    const start = (mode) => {
      if (mode === 'tutorial') director.go('fight', { picks: AR.TUTORIAL_PICKS, tutorial: true });
      else director.go(STARTS[mode]);
    };
    // What a button press did: a sound, and maybe a new screen.
    function act(result) {
      if (!result) return;
      if (result.start) { director.emit('menuPick'); start(result.start); return; }
      director.emit({ open: 'menuPick', back: 'menuBack', change: 'menuMove', move: 'menuMove', listen: 'menuPick' }[result]);
      preview();
    }
    const goBack = () => act(menu.back() ? 'back' : null);
    const touch = () => director.env.touch?.active;
    // Choosing a key: js/main.js sends the next key pressed here (env.keyCapture).
    // The buttons are then ignored until every one is let go, so the new key
    // doesn't also press the button it now belongs to.
    let hush = false;
    const capture = (code) => { act(menu.takeKey(code)); hush = true; };
    const anyHeld = (inputs) => inputs.some((i) => Object.values(i.held).some(Boolean));

    function drawButton(ctx, b, on) {
      const text = AR.titleButtonText(b, settings, `${progress.found()}/${progress.total()} found`);
      D.panel(ctx, b.x, b.y, b.w, b.h, on ? FILL.on : b.kind === 'back' ? FILL.back : FILL.off);
      if (on) { // a bright ring round the picked button
        ctx.beginPath();
        ctx.roundRect(b.x - 3, b.y - 3, b.w + 6, b.h + 6, 18);
        ctx.strokeStyle = SELECTED;
        ctx.lineWidth = 4;
        ctx.stroke();
      }
      const cx = b.x + b.w / 2;
      if (typeof text === 'string') return D.text(ctx, text, cx, b.y + b.h / 2 + 8, { size: 22, fill: on ? SELECTED : undefined });
      const big = b.h > 85;
      const narrow = b.w < 250; // three across: a smaller name, so FIRST PERSON fits
      D.text(ctx, text.label, cx, b.y + (big ? 42 : 36), { size: big ? 32 : narrow ? 23 : 28, fill: on ? SELECTED : undefined });
      D.text(ctx, text.sub, cx, b.y + (big ? 72 : 62), { size: 17, fill: SOFT });
    }

    return {
      menu,
      tap(x, y) {
        if (menu.listening) { menu.listening = null; act('back'); return; } // a tap stops listening
        act(menu.tap(x, y));
      },
      // Esc goes back a page (on touch screens the page's own BACK button does).
      get escape() { return menu.page === 'main' || touch() ? undefined : goBack; },
      update(inputs) {
        frame++;
        showcase.tick();
        director.env.keyCapture = menu.listening ? capture : null;
        if (menu.listening) return;
        if (hush) { hush = anyHeld(inputs); return; }
        for (const { pressed } of inputs) {
          const result = menu.handle(pressed);
          act(result);
          if (result?.start) return;
        }
        preview();
      },
      draw(ctx) {
        director.env.arena.draw(ctx);
        D.cover(ctx, 'rgba(43, 15, 21, 0.45)');

        const pair = SHOWCASE[Math.floor(frame / SWAP_FRAMES) % SHOWCASE.length];
        pair.forEach((pick, n) => {
          const x = n ? W - 230 : 230;
          const f = showcase.draw(ctx, pick, x, GROUND_Y, { scale: 1.3, facing: n ? -1 : 1 });
          D.text(ctx, f.name, x, GROUND_Y + 50, { size: 26 });
        });

        const page = AR.TITLE_PAGES[menu.page];
        D.text(ctx, 'AniRumble', W / 2, 190, { size: 120 });
        if (page.title) D.text(ctx, page.title, W / 2, 284, { size: 30, fill: SELECTED });
        else D.text(ctx, 'Fuse two animals. Rumble!', W / 2, 250, { size: 30, fill: SELECTED });

        menu.buttons().forEach((b, i) => drawButton(ctx, b, i === menu.focus));
        const listening = menu.listening && AR.KEY_ROWS.find((r) => r.action === menu.listening);
        const about = listening ? `Press a key for ${listening.name}    (Esc: keep ${AR.codeName(AR.keyOf(listening.action))})` : menu.focused().about;
        D.text(ctx, about, W / 2, ABOUT_Y, { size: 20, fill: listening ? SELECTED : undefined });
        const pad = AR.labelStyle !== 'keys';
        const back = menu.page === 'main' ? '' : `    ${AR.keyLabel('heavy')}${pad ? '' : ' or Esc'}: back`;
        const hint = touch() ? 'Tap a button' : `${pad ? 'D-pad' : 'Arrows'}: move    ${AR.keyLabel('light')}: choose${back}`;
        D.text(ctx, hint, W / 2, ABOUT_Y + 30, { size: 16, fill: SOFT });
        D.text(ctx, 'Free to play. No ads, no accounts, nothing collected.', W / 2, H - 34, { size: 15, fill: SOFT });
        D.text(ctx, AR.COPYRIGHT, W / 2, H - 12, { size: 13, fill: '#c9b8a8' });
      },
    };
  };
})(window.AR = window.AR || {});

// ---- js/scenes/select.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Select screen (vs CPU, Training and Arcade): the player picks a body animal, then an
// animal to fuse in. Vs CPU (or the Training dummy), the CPU picks at random once the player is ready;
// in Arcade the rivals come later (js/scenes/arcade.js), so only the player picks.
// When both are ready, a short "GET READY!" and the fight starts.
// Each card can show the details of one ability (special 1 key, or tap/click it).
// Player 1 picks a colour skin for their body animal with the special 2 key
// (or by tapping the colour line); only unlocked skins come up.
// args.picks (optional): last match's choices, so cursors start on them.
(function (AR) {
  'use strict';

  const COUNTDOWN = 45;
  const DEFAULT_STARTS = ['pig', 'lion'];
  const STEPS = ['base', 'extra', 'ready'];

  AR.SCENES.select = function (director, { picks } = {}) {
    const { settings } = director.env;
    const pickers = [0, 1].map((n) => AR.createPicker({
      start: picks ? picks[n].base : DEFAULT_STARTS[n],
      rand: director.env.rand, // for the "?" tile
    }));
    const arcade = settings.mode === 'arcade';
    const training = settings.mode === 'training';
    const cpuPicker = arcade ? null : AR.createCpuPicker(pickers[1], director.env.rand);
    const view = AR.createSelectView();
    // The 3D modes: the cards show each fighter's 3D model (js/render3d/preview-3d.js).
    const in3d = ['rumble3d', 'firstPerson', 'thirdPerson'].includes(settings.mode);
    const preview3d = in3d ? (director.env.create3dPreview || AR.create3dPreview)() : null;
    let countdown = null;
    const info = AR.createAbilityInfo(pickers, director.emit); // ability details on the cards
    let frame = 0;
    const skins = AR.createSkinChooser(AR.progressFor(director.env), pickers[0], picks?.[0]?.skin); // player 1's colour
    let scroll = AR.selectFollow(0, pickers[0].group, pickers[0].cursor); // the animal list: player 1's cursor in view

    // Runs a picker action and reports what changed, for sound:
    // a pick (step forward), an undo (step back) or a cursor move.
    // When player 1's cursor moves, the list scrolls to keep it in view.
    function watch(p, action) {
      const [step, cursor, group] = [STEPS.indexOf(p.step), p.cursor, p.group];
      const result = action();
      const now = STEPS.indexOf(p.step);
      const moved = p.cursor !== cursor || p.group !== group;
      if (moved && p === pickers[0]) scroll = AR.selectFollow(scroll, p.group, p.cursor);
      if (now > step) director.emit('menuPick');
      else if (now < step || result === 'back') director.emit('menuBack');
      else if (moved) director.emit('menuMove');
      return result;
    }

    const nextSkin = () => { if (skins.next()) director.emit('menuMove'); };
    const myPick = () => ({ ...pickers[0].preview(), skin: skins.now() });

    return {
      pickers,
      get skin() { return skins.now(); },
      info: info.open,
      get listScroll() { return scroll; }, // how far the animal list is scrolled
      // Drag or mouse wheel: scroll the animal list.
      scroll(dy) { scroll = AR.clampSelectScroll(scroll + dy); },
      update(inputs) {
        frame++;
        view.tick();
        const { pressed } = inputs[0];
        if (pressed.special1) info.next(0);
        if (pressed.special2 && countdown === null) nextSkin();
        if (watch(pickers[0], () => pickers[0].handle(pressed)) === 'back') return director.go('title');
        if (cpuPicker) watch(pickers[1], () => cpuPicker.update(pickers[0].step === 'ready'));
        info.refresh(); // a different fighter on a card: its old details no longer apply
        const ready = arcade ? pickers[0].step === 'ready' : pickers.every((p) => p.step === 'ready');
        countdown = !ready ? null : countdown === null ? COUNTDOWN : countdown - 1;
        if (countdown !== 0) return;
        if (arcade) {
          director.go('arcade', { run: AR.createArcadeRun({ pick: myPick(), rand: director.env.rand }) });
        } else {
          director.go('fight', { picks: [myPick(), pickers[1].preview()], training, view3d: in3d,
            firstPerson: settings.mode === 'firstPerson', thirdPerson: settings.mode === 'thirdPerson' });
        }
      },
      draw(ctx) {
        director.env.arena.draw(ctx);
        view.draw(ctx, pickers, countdown, frame, {
          cpuLevel: AR.CPU_LEVELS[settings.level].name,
          dummy: training,
          skins: [skins.now(), 'classic'],
          skinLine: skins.line(),
          touch: Boolean(director.env.touch?.active),
          arcade,
          info: info.open,
          scroll,
          preview3d,
        });
      },
      // Touch or mouse (player 1): tap a tile to select it, tap it again or
      // CONFIRM to confirm; BACK undoes. Tapping an ability shows its details.
      tap(x, y) {
        if (countdown === null && AR.math.inside(x, y, AR.selectSkinBox(0))) return nextSkin();
        const onRivalCard = arcade && AR.selectCardAt(x, y) === 1; // Arcade: that card has no abilities yet
        if (!onRivalCard && info.tap(x, y)) return;
        const button = AR.selectButtonAt(x, y);
        if (button === 'confirm') return watch(pickers[0], pickers[0].confirm);
        if (button === 'back') return this.escape();
        const tile = AR.selectTileAt(x, y, scroll);
        if (tile) watch(pickers[0], () => pickers[0].tapTile(tile.index, tile.group));
      },
      leave: () => preview3d?.dispose(), // frees the 3D models (the fight builds its own)
      // Esc / BACK: undo player 1's last pick, or leave when there is none.
      escape() {
        director.emit('menuBack');
        if (pickers[0].step === 'base') director.go('title');
        else pickers[0].handle({ heavy: true });
      },
    };
  };
})(window.AR = window.AR || {});

// ---- js/scenes/online-select.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Online select screen: each player picks on their own device, with their own
// controls (player 1's keys, or touch); the friend's choices arrive over the
// connection and show on their card. Each player picks a colour skin for their
// body (special 2 key, or tap the colour line) from the skins unlocked on their
// own device; the friend sees it. When both are ready, the host starts the
// fight and tells the guest which fight, with which animals (and colours), what
// delay, and which stage (the host's title-screen choice).
// args: session (the room), picks (last fight's choices), fight (fights so far).
(function (AR) {
  'use strict';

  const COUNTDOWN = 45;
  const STEPS = ['base', 'extra', 'ready'];
  const DEFAULT_STARTS = ['pig', 'lion'];
  const GUESS_RTT = 120; // ms, until the connection delay has been measured

  AR.SCENES.onlineSelect = function (director, { session, picks = null, fight = 0 }) {
    const me = session.me;
    const pickers = [0, 1].map((n) => AR.createPicker({
      start: picks ? picks[n].base : DEFAULT_STARTS[n],
      rand: director.env.rand,
    }));
    const mine = pickers[me];
    const friend = pickers[1 - me];
    const skins = AR.createSkinChooser(AR.progressFor(director.env), mine, picks?.[me]?.skin);
    let friendSkin = picks?.[1 - me]?.skin || 'classic';
    const view = AR.createSelectView();
    const info = AR.createAbilityInfo(pickers, director.emit); // ability details on the cards
    let sent = '';
    let countdown = null;
    let frame = 0;
    let scroll = AR.selectFollow(0, mine.group, mine.cursor); // the animal list: our cursor in view

    const state = (p) => ({ group: p.group, cursor: p.cursor, step: p.step, base: p.base, extra: p.extra });
    const shared = () => ({ ...state(mine), skin: skins.now() });
    // Each card's colour: ours, and the friend's (shown only on a real animal).
    const cardSkins = () => {
      const out = ['classic', 'classic'];
      out[me] = skins.now();
      out[1 - me] = AR.animalById(friend.preview().base) ? friendSkin : 'classic';
      return out;
    };

    // Tell the friend about our picker whenever it changes.
    function share() {
      const now = JSON.stringify(shared());
      if (now !== sent) {
        sent = now;
        session.send('sel', shared());
      }
    }

    const nextSkin = () => { if (skins.next()) director.emit('menuMove'); };

    function act(action) {
      const before = STEPS.indexOf(mine.step);
      const { cursor, group } = mine;
      const result = action();
      const after = STEPS.indexOf(mine.step);
      const moved = mine.cursor !== cursor || mine.group !== group;
      if (moved) scroll = AR.selectFollow(scroll, mine.group, mine.cursor);
      if (after > before) director.emit('menuPick');
      else if (after < before || result === 'back') director.emit('menuBack');
      else if (moved) director.emit('menuMove');
      if (result === 'back') leave();
      return result;
    }

    function leave(reason = '') {
      director.go('online', session.handOff(reason));
    }

    function startFight(number, delay, chosen, stage) {
      director.go('fight', { picks: chosen, online: { session, fight: number, delay, stage } });
    }

    // The host starts the fight once both are ready (after a short countdown).
    function hostStart() {
      const real = (id) => AR.ROSTER.some((x) => x.id === id);
      const ready = pickers.every((p) => p.step === 'ready' && real(p.base) && (p.extra === null || real(p.extra)));
      countdown = !ready ? null : countdown === null ? COUNTDOWN : countdown - 1;
      if (countdown !== 0) return;
      const colours = cardSkins();
      const chosen = pickers.map((p, n) => ({ base: p.base, extra: p.extra, skin: colours[n] }));
      const delay = AR.rollbackDelay(session.rtt ?? GUESS_RTT);
      const stage = AR.pickStage(director.env.settings?.stage ?? 'random');
      session.send('go', { s: fight + 1, delay, picks: chosen, stage });
      startFight(fight + 1, delay, chosen, stage);
    }

    return {
      pickers,
      info: info.open,
      get listScroll() { return scroll; }, // how far the animal list is scrolled
      // Drag or mouse wheel: scroll the animal list.
      scroll(dy) { scroll = AR.clampSelectScroll(scroll + dy); },
      update(inputs) {
        frame++;
        view.tick();
        session.tick();
        if (session.status === 'closed') return director.go('online', session.handOff(session.reason));

        for (const m of session.take((msg) => msg.t === 'sel' || msg.t === 'go')) {
          if (m.t === 'sel') { Object.assign(friend, state(m)); friendSkin = m.skin; }
          else if (me === 1 && m.s === fight + 1) return startFight(m.s, m.delay, m.picks, m.stage);
        }
        if (inputs[0].pressed.special1) info.next(me);
        if (inputs[0].pressed.special2 && countdown === null) nextSkin();
        if (act(() => mine.handle(inputs[0].pressed)) === 'back') return;
        info.refresh();
        share();
        if (me === 0) hostStart();
        else countdown = pickers.every((p) => p.step === 'ready') ? 1 : null; // shows GET READY
      },
      draw(ctx) {
        director.env.arena.draw(ctx);
        view.draw(ctx, pickers, countdown, frame, {
          online: { me }, info: info.open, touch: Boolean(director.env.touch?.active), scroll,
          skins: cardSkins(), skinLine: skins.line(), skinCard: me,
        });
      },
      // Touch: tiles and the CONFIRM / BACK buttons work for this player;
      // ability lines on either card open their details.
      tap(x, y) {
        if (countdown === null && AR.math.inside(x, y, AR.selectSkinBox(me))) return nextSkin();
        if (info.tap(x, y)) return;
        const button = AR.selectButtonAt(x, y);
        if (button === 'confirm') return act(mine.confirm);
        if (button === 'back') return this.escape();
        const tile = AR.selectTileAt(x, y, scroll);
        if (tile) act(() => mine.tapTile(tile.index, tile.group));
      },
      // Esc / BACK: undo the last pick, or leave the room.
      escape() {
        if (mine.step === 'base') {
          director.emit('menuBack');
          return leave('You left the room.');
        }
        act(() => mine.handle({ heavy: true }));
      },
    };
  };
})(window.AR = window.AR || {});

// ---- js/scenes/lobby.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Online lobby: Quick play, Create a private room (get a code like K7QX2 to
// send), or Join with a code (or a #join=K7QX2 link). Players first tick a box
// agreeing to how online play works (the PeerJS phone book, and the other player
// seeing their IP address). Rooms: js/net/rooms.js. Once both games say hello
// (same version), both go to the online select screen.
// Coming back after a friend left: a host keeps waiting in its room; a guest
// in a private room reconnects, or takes the room over under the same code.
// The panel itself is in index.html (js/ui/room-panel.js); env.room drives it.
// args: { reason (why we're back), room (the room we're still in), joinCode }
(function (AR) {
  'use strict';

  const C = AR.ROOM_CODES;

  const HELP = {
    choose: 'Fight a friend on another device. Quick play finds an opponent; a private room gives you a code to send.',
    consent: 'Tick the box above first.',
    hostPrivate: 'Send this code (or the invite link) to your friend. The fight starts as soon as they join.',
    hostQuick: (arena) => `Quick play arena ${arena}: waiting for an opponent to arrive...`,
    badCode: 'A room code is 5 letters and numbers, like K7QX2.',
  };

  AR.SCENES.online = function (director, { reason = '', room: kept = null, joinCode = null } = {}) {
    const { env } = director;
    const panel = env.room;
    const transport = env.transport || AR.transport;
    let attempt = 0;    // every new try (or Back) bumps this: answers to older tries are ignored
    let room = null;    // the room we're in
    let session = null; // talking to the other player's game
    let quickFrom = 1;  // quick play: the first arena to try

    function drop() {
      attempt++;
      if (room) room.onGuestWaiting = null;
      if (session && session.status !== 'closed') session.leave();
      session = null;
      room?.close();
      room = null;
    }

    function choose(status = '') {
      drop();
      panel.show({ help: HELP.choose, choose: true, consent: Boolean(env.onlineConsent), joinCode: joinCode || '' },
        { quick: () => { quickFrom = 1; quick(); }, create, join, consent, back: toTitle });
      panel.status(status);
    }

    function consent(agreed) { env.onlineConsent = Boolean(agreed); }

    function waitScreen(text) {
      panel.show({ help: text, busy: true }, { back: () => choose() });
    }

    function hosting(status) {
      const link = room.kind === 'private' ? C.joinLink(room.code, window.location) : '';
      panel.show({ help: room.kind === 'private' ? HELP.hostPrivate : HELP.hostQuick(room.arena),
        code: room.kind === 'private' ? room.code : null, link }, { back: () => choose() });
      panel.status(status);
    }

    // Starts talking to the other player's game over a link.
    function talk(role, link) {
      session = (env.createSession || AR.createSession)({ role, link, room });
      room.session = session;
    }

    // Hosting: greet a guest who arrived. Runs as they arrive (the hello goes
    // out even if this page is in the background, e.g. while the code is being
    // sent from a chat app), and every frame in case one is waiting.
    function greet() {
      if (room?.role !== 'host' || session) return;
      const link = room.nextGuest();
      if (!link) return;
      talk('host', link);
      panel.status('Someone is here. Connecting...');
    }
    function stay(r) {
      room = r;
      if (r.role === 'host') r.onGuestWaiting = greet;
    }

    // Runs one try at getting into a room (task resolves to { room, link? } or a room).
    async function attemptTo(text, task) {
      if (!env.onlineConsent) return panel.status(HELP.consent);
      drop();
      const mine = attempt;
      waitScreen(text);
      try {
        const got = await task();
        const r = got.room || got;
        if (mine !== attempt) { got.link?.close(); r.close(); return; } // the player went back meanwhile
        stay(r);
        if (got.link) {
          talk('guest', got.link);
          panel.status('Connecting to your opponent...');
        } else {
          hosting(room.kind === 'quick' ? '' : 'Waiting for your friend to join...');
        }
      } catch (e) {
        if (mine === attempt) choose(message(e));
      }
    }

    const message = (e) => (e.kind === 'blocked'
      ? 'Could not connect directly. Some school or work networks block this: try home Wi-Fi or a phone hotspot.'
      : e.message || 'Something went wrong. Please try again.');

    const quick = () => attemptTo('Looking for an opponent...', () => AR.rooms.quick(transport, quickFrom));
    const create = () => attemptTo('Making your room...', () => AR.rooms.create(transport));
    function join(text) {
      const code = C.normalize(text);
      if (!code) return panel.status(HELP.badCode);
      joinCode = code;
      return attemptTo(`Joining room ${code}...`, () => AR.rooms.join(transport, code));
    }

    // Back after the other player left: stay in the room if we can.
    async function resume(r, why) {
      stay(r);
      room.session = null;
      if (r.role === 'host') return hosting(`${why} Waiting in the room for them to come back (or someone new).`);
      if (r.kind !== 'private') return choose(why);
      // A guest: reconnect to the host if it's still there, else take the room over.
      const mine = ++attempt;
      waitScreen(`${why} Keeping room ${r.code} open...`);
      try {
        const back = await AR.rooms.join(transport, r.code).catch((e) => (e.kind === 'unavailable' ? null : Promise.reject(e)));
        if (mine !== attempt) { back?.link.close(); return; }
        if (back) {
          stay(back.room);
          talk('guest', back.link);
          return panel.status('Reconnecting...');
        }
        const mineRoom = await AR.rooms.takeOver(transport, r);
        if (mine !== attempt) { mineRoom.close(); return; }
        stay(mineRoom);
        hosting(`${why} You now host room ${r.code}: they can rejoin with the same code.`);
      } catch (e) {
        if (mine === attempt) choose(`${why} ${message(e)}`);
      }
    }

    function toTitle() {
      drop();
      panel.hide();
      director.go('title');
    }

    if (kept && !kept.closed) resume(kept, reason);
    else choose(joinCode ? `Tick the box, then press Join to join room ${joinCode}.` : reason);

    return {
      get session() { return session; },
      get room() { return room; },
      update() {
        greet();
        if (!session) return;
        session.tick();
        if (session.status === 'ready') {
          room.onGuestWaiting = null; // the next screens look after the room now
          panel.hide();
          director.emit('menuPick');
          director.go('onlineSelect', { session });
        } else if (session.status === 'closed') {
          const why = session.reason;
          session = null;
          if (room.role === 'host') {
            room.session = null;
            panel.status(`${why} Still waiting...`);
          } else if (room.kind === 'quick' && room.arena < C.QUICK_ARENAS) {
            quickFrom = room.arena + 1; // that arena was busy (or didn't answer): try the next
            quick();
          } else {
            choose(why);
          }
        }
      },
      draw(ctx) {
        env.arena.draw(ctx);
        AR.draw.cover(ctx, 'rgba(43, 15, 21, 0.6)');
      },
      // Esc / BACK: out of a room (or a try) to the first choice, or to the title from there.
      escape() {
        director.emit('menuBack');
        if (room || session || panel.view?.busy) choose();
        else toTitle();
      },
    };
  };
})(window.AR = window.AR || {});

// ---- js/replay/recorder.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Records a fight so its highlights can be replayed (js/replay/highlights.js).
// The rules always do the same thing with the same buttons, so a fight can be
// played again exactly from what was pressed each frame (and, walking round in
// 3D, which way each fighter sidestepped). Alongside, it notes the big moments:
// knockouts, ultimates and hard hits (a combo counts as one).
// The victory replay keeps to the winner's own moments, ending on the blow
// that won the match (kind 'final') when the last round ended in a knockout.
//   AR.createRecorder() -> { reset(roam), record(inputs, strafes, before, match), snapshot(match),
//                            recording, clips(max), victory(winner, max) }
(function (AR) {
  'use strict';

  const CLIP = Object.freeze({
    before: 120,    // frames shown before a moment
    after: 60,      // and after it
    afterKo: 100,   // a knockout gets longer to land
    finisher: 150,  // and a finisher (shown after the winning blow, or on its own) longer still
    apart: 150,     // two moments closer than this make one clip
    combo: 60,      // hits by the same fighter this close together add up
    most: 3,        // clips at most
  });
  AR.REPLAY_CLIP = CLIP;
  const SCORE = Object.freeze({ ko: 100, ultimate: 40, finisher: 150 }); // a hit scores its damage

  const copy = (i) => ({ held: { ...i.held }, pressed: { ...i.pressed } });

  AR.createRecorder = function () {
    let frames = [];  // [[input, input], [strafe, strafe]] per frame the rules ran
    let moments = []; // { frame, score, hero (who did it: 0 or 1), kind }
    let start = null; // where the walking-round line was when it began
    let lastEnd = -1;  // the frame the latest round ended on
    let chosen = null; // the clips last worked out, until the next frame: { key, list }

    return {
      // A new match begins (roam: the walking-round line, or null).
      reset(roam = null) {
        frames = [];
        moments = [];
        lastEnd = -1;
        chosen = null;
        start = roam ? { angle: roam.angle, at: [...roam.at], deck: { at: [...roam.deck.at] } } : null;
      },

      // How things stand just before a frame runs, for record() to compare with.
      snapshot: (match) => ({ hp: match.fighters.map((f) => f.hp), phase: match.phase, banner: match.battle.banner, finisher: match.finisher }),

      // A frame the rules just ran with these buttons (and sidesteps, [player 1, CPU]); `before` from snapshot().
      record(inputs, strafes, before, match) {
        frames.push([inputs.map(copy), [...strafes]]);
        const frame = frames.length - 1;
        chosen = null;
        match.fighters.forEach((f, k) => {
          const damage = before.hp[k] - f.hp;
          if (damage > 0) moments.push({ frame, score: damage, hero: 1 - k, kind: 'hit' });
        });
        const banner = match.battle.banner;
        if (banner && banner !== before.banner) {
          moments.push({ frame, score: SCORE.ultimate, hero: Math.max(0, match.fighters.indexOf(banner.owner)), kind: 'ultimate' });
        }
        if (before.phase === 'fight' && match.phase === 'roundEnd') lastEnd = frame;
        if (match.finisher && !before.finisher) moments.push({ frame, score: SCORE.finisher, hero: match.roundWinner, kind: 'finisher' });
        if (before.phase === 'fight' && match.phase === 'roundEnd' && match.roundWinner >= 0 && match.fighters[1 - match.roundWinner].hp <= 0) {
          moments.push({ frame, score: SCORE.ko, hero: match.roundWinner, kind: 'ko' });
        }
      },

      get recording() { return { frames, start }; },

      // Something worth showing happened (so there are highlights).
      get any() { return moments.length > 0; },

      // The best moments as clips, in the order they happened:
      // [{ from, to, key (the moment's frame), hero, kind }].
      clips(most = CLIP.most) { return remember(`all ${most}`, () => pick(most, moments, null)); },

      // How the winner (0 or 1) won: their own best moments, the last the
      // match-winning knockout. A draw has no winner: the usual clips then.
      victory(winner, most = CLIP.most) {
        if (winner !== 0 && winner !== 1) return this.clips(most);
        const mine = moments.filter((m) => m.hero === winner);
        const final = mine.find((m) => m.kind === 'ko' && m.frame === lastEnd) || null;
        return remember(`won ${winner} ${most}`, () => pick(most, mine, final));
      },
    };

    function remember(key, work) {
      if (chosen?.key !== key) chosen = { key, list: work() };
      return chosen.list;
    }

    // Where a clip round moment m ends: a finisher's plays out; the winning blow runs on into the finisher after it.
    function endOf(m, must) {
      if (m.kind === 'finisher') return m.frame + CLIP.finisher;
      const fin = m === must && moments.find((o) => o.kind === 'finisher' && o.frame > m.frame);
      return fin ? fin.frame + CLIP.finisher : m.frame + (m.kind === 'ko' ? CLIP.afterKo : CLIP.after);
    }

    // -> near(m): the score of the hits by m's fighter within CLIP.combo frames of it (m itself not counted).
    // Moments are kept in frame order, so running totals and a binary search keep this quick in long fights.
    function comboScores() {
      const hits = [0, 1].map((hero) => moments.filter((o) => o.kind === 'hit' && o.hero === hero));
      const sums = hits.map((list) => list.reduce((acc, o) => { acc.push(acc[acc.length - 1] + o.score); return acc; }, [0]));
      const firstAfter = (list, frame) => { // the first index whose frame is > frame
        let lo = 0, hi = list.length;
        while (lo < hi) { const mid = (lo + hi) >> 1; if (list[mid].frame > frame) hi = mid; else lo = mid + 1; }
        return lo;
      };
      return (m) => {
        const list = hits[m.hero], sum = sums[m.hero];
        if (!list) return 0;
        const total = sum[firstAfter(list, m.frame + CLIP.combo)] - sum[firstAfter(list, m.frame - CLIP.combo - 1)];
        return m.kind === 'hit' ? total - m.score : total;
      };
    }

    // Works out the clips from these moments (see clips()); `must`, if any, is always one of them.
    function pick(most, from, must) {
      // A combo scores all its hits; a knockout or ultimate also scores the hits round it.
      const near = comboScores();
      const scored = from.map((m) => ({ ...m, total: m.score + near(m) }));
      const best = must ? [scored[from.indexOf(must)]] : [];
      for (const m of scored.sort((a, b) => b.total - a.total || a.frame - b.frame)) {
        if (best.length >= most) break;
        if (best.includes(m) || best.some((c) => Math.abs(c.frame - m.frame) < CLIP.apart)) continue;
        best.push(m);
      }
      return best.sort((a, b) => a.frame - b.frame).map((m) => Object.freeze({
        from: Math.max(0, m.frame - CLIP.before),
        to: Math.min(frames.length, endOf(m, must)),
        key: m.frame, hero: m.hero, kind: must && m.frame === must.frame && m.kind === 'ko' ? 'final' : m.kind,
      }));
    }
  };
})(window.AR = window.AR || {});

// ---- js/replay/highlights.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Highlights: after a match, its best moments (js/replay/recorder.js) played
// again in 3D, filmed from just behind whoever pulls the moment off, the
// camera swinging slowly round them, and in slow motion as the blow lands.
// The fight is played again from the start, unseen, with the same buttons
// (the rules always do the same with them), then shown from just before each
// moment. Without 3D (still loading, or no WebGL) the fight scene draws it in 2D.
//   AR.replayFight(picks, recording) -> { match, roam, events, frame, step() }  the fight played again
//   AR.createHighlights({ picks, recording, clips, stageId, title, caption }) -> { match, update(inputs), draw(ctx),
//                                  drawBadge(ctx), events(), done, clip, slow, note, stop(), dispose() }
(function (AR) {
  'use strict';

  const { WIDTH: W, HEIGHT: H } = AR.config;
  const D = AR.draw;
  const SLOW = Object.freeze({ rate: 0.35, before: 24, after: 36 }); // slow motion round each moment (frames)
  const SWING = 0.011; // how fast the camera swings round the hero (radians a frame)
  const TITLES = Object.freeze({ ko: 'KNOCKOUT!', final: 'THE WINNING BLOW!', finisher: 'FINISHER!', ultimate: 'ULTIMATE!', hit: 'BIG HIT!' });

  // The recorded fight, played again from its start: step() runs one more frame
  // (false once there are none left). Walking round in 3D, the line moves as it did.
  AR.replayFight = function (picks, { frames, start }) {
    const fighters = picks.map((p) => AR.buildFighter(p));
    const roam = AR.createRoam();
    if (start) Object.assign(roam, { angle: start.angle, at: [...start.at], deck: { at: [...start.deck.at] } });
    const events = AR.createEvents();
    const match = AR.createMatch({ fighters, events, ...(start ? { platforms: AR.roamPlatforms() } : {}) });
    let frame = 0;
    return {
      match, roam, events,
      get frame() { return frame; },
      step() {
        if (frame >= frames.length) return false;
        const [inputs, strafes] = frames[frame++];
        if (start) roam.frame(match, ...strafes);
        match.update(inputs);
        return true;
      },
    };
  };

  // stageId: the fight's stage; title / caption: the badge's heading and the line
  // under it (the victory replay's "HOW THE LION WON"); create3d: makes the 3D picture (tests pass a fake).
  AR.createHighlights = function ({ picks, recording, clips, stageId, title = 'REPLAY', caption = null, create3d = AR.create3dFight }) {
    const fight = AR.replayFight(picks, recording);
    let at = -1;      // which clip is showing
    let shown = 0;    // frames this clip has been showing
    let pace = 0;     // part frames owed (slow motion)
    let cutting = false;
    let done = false;
    let heard = [];   // sounds from the frames shown

    const clip = () => clips[at];
    const replay = {
      hero: () => clip()?.hero ?? 0,
      side: () => AR.camera3d.BEHIND.side * Math.cos(shown * SWING),
      cut: () => { const c = cutting; cutting = false; return c; },
    };
    const scene3d = create3d({ match: fight.match, stageId, roam: fight.roam, replay });

    // Moves on to the next clip: the fight runs on unseen (and unheard) to just before it.
    function next() {
      at++;
      if (at >= clips.length) { done = true; return; }
      if (fight.frame < clip().from) {
        while (fight.frame < clip().from && fight.step());
        fight.events.drain();
        cutting = true;
      }
      shown = 0;
      pace = 0;
    }
    next();

    const slow = () => fight.frame >= clip().key - SLOW.before && fight.frame <= clip().key + SLOW.after;

    return {
      match: fight.match,
      get done() { return done; },
      get clip() { return done ? null : { ...clip(), number: at + 1, of: clips.length }; },
      get slow() { return !done && slow(); },

      // One display frame: punch skips to the next clip, kick stops.
      update(inputs) {
        if (done) return;
        if (inputs.some((i) => i.pressed.heavy)) { done = true; return; }
        if (inputs.some((i) => i.pressed.light)) { next(); return; }
        shown++;
        pace += slow() ? SLOW.rate : 1;
        for (; pace >= 1; pace--) if (!fight.step()) break;
        heard.push(...fight.events.drain());
        if (fight.frame >= clip().to || fight.frame >= recording.frames.length) next();
      },

      // The sounds of the frames shown since this was last asked.
      events() { return heard.splice(0); },

      // Draws the replay in 3D. Returns false if 3D can't show (draw it in 2D then).
      draw: (ctx) => scene3d.draw(ctx),
      get note() { return scene3d.note; }, // why 3D isn't showing yet, or null

      // The badge over the picture (and the HUD): which highlight, and how to skip it.
      drawBadge(ctx) {
        if (done) return;
        const c = clip();
        if (caption) D.text(ctx, caption, W / 2, H - 186, { size: 24, fill: '#f6d9a0' });
        D.text(ctx, `${title}  ${at + 1} / ${clips.length}`, W / 2, H - 150, { size: 30, fill: '#ff6a5a' });
        D.text(ctx, TITLES[c.kind] || TITLES.hit, W / 2, H - 112, { size: 26, fill: '#ffd23c' });
        if (slow()) D.text(ctx, 'SLOW MOTION', W / 2, H - 80, { size: 18, fill: '#5ad8ff' });
        D.text(ctx, 'Punch: next     Kick: stop', W / 2, H - 46, { size: 20, fill: '#f6d9a0' });
      },

      stop() { done = true; },
      dispose() { done = true; scene3d.dispose(); },
    };
  };
})(window.AR = window.AR || {});

// ---- js/scenes/fight.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Fight screen: runs a match between the two picked fighters. How the two
// players' buttons arrive depends on the mode:
//   vs CPU - player 1 on this device (keyboard / touch), player 2 is the CPU (js/ai/cpu-play.js)
//   arcade - the same, against the next rival of an Arcade run (js/arcade/arcade-play.js)
//   training - player 1 against a practice dummy (js/training/training-play.js)
//   online - the friend's buttons come over the connection (js/net/online-play.js)
// After the match: punch = rematch (handled by the match), kick = back to the
// select screen; Arcade moves on to its ladder instead. A win on this device
// is recorded in the Fusion Dex. Esc / BACK opens the pause menu with both move lists. Offline
// it pauses the fight (also automatic when the page is hidden); online the
// fight keeps going, since the friend is still playing.
// Against the CPU (and in Arcade), a moment after the match ends its victory
// replay plays by itself: how the winner won, filmed in 3D from just behind
// them. Special after the match replays all its highlights (js/replay/).
(function (AR) {
  'use strict';

  const { WIDTH: W, HEIGHT: H } = AR.config;
  const D = AR.draw;
  const PAUSE_Y = 300;   // first pause menu row
  const PAUSE_GAP = 60;  // between rows (a long menu, as Training's, packs them closer)
  const pauseGap = (rows) => (rows > 5 ? 48 : PAUSE_GAP);
  // Move lists left and right of the pause menu, below the health bars.
  const MOVE_LISTS = [{ x: 16, y: 200, w: 380, h: 505 }, { x: W - 396, y: 200, w: 380, h: 505 }];
  AR.PAUSE_MOVE_LISTS = MOVE_LISTS;
  const VICTORY_DELAY = 120; // frames the result shows before the victory replay starts

  // Which mode runs this fight: online, Arcade, Training, How to play, or a single fight vs the CPU.
  function createMode(director, match, picks, { online, arcade, training, tutorial }) {
    if (online) return AR.createOnlinePlay(director, match, picks, online);
    if (arcade) return AR.createArcadePlay(director, match, picks, arcade);
    if (training) return AR.createTrainingPlay(director, match, picks);
    if (tutorial) return AR.createTutorialPlay(director, match);
    return AR.createCpuPlay(director, match, picks);
  }

  // args: { picks, online (a room, see js/net/online-play.js), arcade (a run, js/arcade/ladder.js),
  //   training (true: practise on a dummy), tutorial (true: How to play, js/tutorial/),
  //   view3d (true: the 3D Rumble mode, drawn in 3D by js/render3d/fight-3d.js),
  //   firstPerson (true: 3D, seen through player 1's eyes; forward walks towards the foe),
  //   thirdPerson (true: the same, seen from just behind player 1) }
  AR.SCENES.fight = function (director, { picks, online = null, arcade = null, training = false, tutorial = false, view3d = false,
    firstPerson = false, thirdPerson = false }) {
    const { env } = director;
    const roaming = firstPerson || thirdPerson; // walking round the foe, in 3D
    env.controls = roaming ? 'roam' : null; // which keys do what (js/input/bindings.js)
    const fighters = picks.map((p) => AR.buildFighter(p));
    // Walking round in 3D: the fight's line moves over the stage (js/render3d/roam-3d.js),
    // with platforms of its own that it lays under the line each frame.
    const roam = roaming ? AR.createRoam() : null;
    const match = AR.createMatch({ fighters, events: env.events, ...(roam ? { platforms: AR.roamPlatforms() } : {}) });
    const mode = createMode(director, match, picks, { online, arcade, training, tutorial });
    // The stage: the Arcade rival's, the online host's, or the title screen's choice (Random picks one).
    env.arena.use(arcade ? arcade.rival.stageId : online?.stage ?? AR.pickStage(env.settings?.stage ?? 'random'));
    // The same fight, drawn in 3D (2D until it has loaded, or if this device can't).
    const scene3d = view3d || roaming
      ? (env.create3dFight || AR.create3dFight)({ match, stageId: env.arena.stage, firstPerson, thirdPerson, roam }) : null;
    let paused = null; // the pause menu while open
    let reported = false; // this match's result has been recorded
    let newInDex = false; // this match's win discovered a fusion for the Fusion Dex
    let newSkins = [];    // colour skins this win unlocked
    // Highlights to replay after the match: not online, nor practising.
    const recorder = online || training || tutorial ? null : AR.createRecorder();
    recorder?.reset(roam);
    let watching = null;  // the highlights while they play
    let overFor = 0;      // frames since the match ended
    let replayed = false; // this match's highlights have been shown (or started)

    // Plays the highlights: all of them, or (victory) how the winner won. True if they started.
    function watch(victory = false) {
      const winner = match.winner;
      const clips = victory ? recorder.victory(winner) : recorder.clips();
      if (!clips.length) return false;
      replayed = true;
      director.emit('menuPick');
      const won = victory && winner >= 0;
      watching = AR.createHighlights({ picks, recording: recorder.recording, clips, stageId: env.arena.stage,
        title: won ? 'VICTORY REPLAY' : 'REPLAY', caption: won ? `HOW ${fighters[winner].name.toUpperCase()} WON` : null,
        create3d: env.create3dFight || AR.create3dFight });
      return true;
    }

    // A moment after the match ends, its victory replay starts by itself (once a match).
    function autoReplay() {
      if (match.phase !== 'over') { overFor = 0; replayed = false; return false; }
      if (!recorder || replayed || ++overFor < VICTORY_DELAY) return false;
      replayed = true;
      return watch(true);
    }

    function stopWatching() {
      watching?.dispose();
      watching = null;
    }

    // The match's own frame, recorded for its highlights until it is over
    // (a rematch starts a new recording).
    function play(both, strafes) {
      const before = recorder?.snapshot(match);
      match.update(both);
      if (!recorder) return;
      if (before.phase !== 'over') recorder.record(both, strafes, before, match);
      else if (match.phase !== 'over') recorder.reset(roam);
    }

    // Once per match: a win on this device goes into the Fusion Dex.
    function report() {
      if (match.phase !== 'over') { reported = false; newInDex = false; newSkins = []; return; }
      if (reported) return;
      reported = true;
      if (match.winner !== mode.me) return;
      const progress = AR.progressFor(env);
      ({ result: newInDex, earned: newSkins } = AR.skinsEarnedBy(progress, picks[mode.me].base, () => progress.recordWin(picks[mode.me])));
    }

    function pause() {
      if (paused || (match.phase === 'over' && mode.pauseStops) || mode.problem()) return;
      paused = AR.createListMenu(mode.pauseItems);
      director.emit('pause');
    }

    function choose(id) {
      if (!id) return;
      director.emit(id === 'resume' || id === 'back' ? 'menuBack' : 'menuPick');
      const own = id === 'resume' || id === 'back' ? false : mode.choose?.(id); // a mode's own option (Training)
      if (id === 'resume' || id === 'back' || own === 'close') paused = null; // ('close': it starts something, as recording the dummy)
      else if (own) { // show its new setting
        const row = paused.row;
        paused = AR.createListMenu(mode.pauseItems);
        paused.row = row;
      } else if (id === 'select') mode.toSelect();
      else mode.leave();
    }

    function drawPause(ctx) {
      D.cover(ctx, 'rgba(26, 18, 32, 0.6)');
      fighters.forEach((f, n) => AR.drawMoveList(ctx, f, MOVE_LISTS[n], {
        keys: mode.keys[n], tag: mode.tags[n], touch: Boolean(env.touch?.active), color: AR.config.PLAYER_COLORS[n], scheme: env.controls,
      }));
      const gap = pauseGap(mode.pauseItems.length);
      D.panel(ctx, W / 2 - 230, PAUSE_Y - 130, 460, Math.max(330, 160 + mode.pauseItems.length * gap));
      D.text(ctx, mode.pauseStops ? 'PAUSED' : 'MENU', W / 2, PAUSE_Y - 60, { size: 56 });
      mode.pauseItems.forEach((item, i) => {
        const on = i === paused.row;
        D.text(ctx, on ? `>  ${item.label}  <` : item.label, W / 2, PAUSE_Y + 20 + i * gap,
          { size: 30, fill: on ? '#5ad8ff' : undefined });
      });
    }

    // What to press after the match: the mode's choices, and Special for the highlights.
    function overHint() {
      const hint = mode.overHint?.(match.winner) || AR.OVER_HINT;
      return recorder?.any ? `${hint}     Special: highlights` : hint;
    }

    // The highlights: in 3D (or 2D until it can), under the health bars and the REPLAY badge.
    function drawWatching(ctx) {
      if (!watching.draw(ctx)) {
        env.arena.draw(ctx);
        watching.match.battle.draw(ctx, false);
      }
      if (watching.note) D.text(ctx, watching.note, W / 2, 124, { size: 18, fill: '#5ad8ff' });
      env.hud.draw(ctx, watching.match, { keys: [false, false], help: false });
      watching.drawBadge(ctx);
    }

    // A full-screen message (online problems), e.g. "Your friend left".
    function drawProblem(ctx, text) {
      D.cover(ctx, 'rgba(26, 18, 32, 0.75)');
      D.text(ctx, text, W / 2, H / 2 - 10, { size: 36 });
      D.text(ctx, 'Press any button to go back', W / 2, H / 2 + 45, { size: 22, fill: '#f6d9a0' });
    }

    return {
      match,
      mode, // which mode runs it (vs CPU, Arcade, Training, How to play, online)
      get paused() { return Boolean(paused); },
      get pauseMenu() { return paused; }, // the open menu ({ items, row }), or null
      get usesPad() { return !paused && !mode.problem(); }, // menus are tapped instead
      update(inputs) {
        if (watching) {
          watching.update(inputs);
          for (const e of watching.events()) env.events?.emit(e.type, e); // its sounds
          if (watching.done) stopWatching();
          return;
        }
        if (mode.problem()) {
          if (inputs.some((i) => Object.values(i.pressed).some(Boolean))) mode.leave();
          return;
        }
        if (paused) {
          const row = paused.row;
          choose(paused.handle(inputs[0].pressed));
          if (paused && paused.row !== row) director.emit('menuMove');
          if (mode.pauseStops || !paused) return;
          inputs = [AR.NO_INPUT]; // online: our fighter stands still while the menu is open
        }
        if (autoReplay()) return;
        let both = mode.frame(inputs);
        if (!both) return; // waiting for the friend's buttons
        let strafes = [0, 0]; // sidesteps: player 1's, the CPU's
        if (roaming) { // forward walks towards the foe; left and right step round it
          const fp = AR.roamInput(both[0], fighters[0].facing);
          strafes = [fp.strafe, mode.strafe?.() ?? 0];
          scene3d?.step(fp.strafe);
          roam.frame(match, ...strafes);
          both = [fp.input, both[1]];
        }
        if (match.awaitingChoice() && recorder && both.some((i) => i.pressed.special1)) return watch();
        if (match.awaitingChoice() && mode.afterMatch) {
          // Arcade: punch or kick moves on (no rematch here).
          if (both.some((i) => i.pressed.light || i.pressed.heavy)) return mode.afterMatch(match.winner);
          play([AR.NO_INPUT, AR.NO_INPUT], strafes);
          return;
        }
        if (match.awaitingChoice() && both.some((i) => i.pressed.heavy)) return mode.toSelect();
        play(both, strafes);
        mode.played();
        report();
      },
      draw(ctx) {
        if (watching) return drawWatching(ctx);
        const s = paused && mode.pauseStops ? 0 : AR.comfort.shake(match.battle.shake);
        ctx.save();
        if (s) ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
        if (!scene3d?.draw(ctx, env.showBoxes)) {
          env.arena.draw(ctx);
          match.battle.draw(ctx, env.showBoxes);
        }
        ctx.restore();
        if (scene3d?.note) D.text(ctx, scene3d.note, W / 2, 124, { size: 18, fill: '#5ad8ff' });
        env.hud.draw(ctx, match, { keys: mode.keys, note: mode.note, touch: Boolean(env.touch?.active), scheme: env.controls,
          overHint: overHint() });
        if (mode.info) D.text(ctx, mode.info(), W / 2, 124, { size: 18, fill: '#5ad8ff' });
        mode.drawOver?.(ctx); // a mode's own panel (How to play's lessons)
        if (newInDex && match.phase === 'over') {
          D.text(ctx, 'NEW in your Fusion Dex!', W / 2, H / 2 + 60, { size: 30, fill: '#ffd23c' });
        }
        if (newSkins.length && match.phase === 'over') {
          D.text(ctx, `NEW COLOUR for the ${AR.animalById(picks[mode.me].base).name}: ${newSkins.join(', ')}!`,
            W / 2, H / 2 + 100, { size: 26, fill: '#ffd23c' });
        }
        if (mode.waiting()) D.text(ctx, 'Waiting for your friend...', W / 2, H - 110, { size: 26, fill: '#5ad8ff' });
        if (paused) drawPause(ctx);
        const problem = mode.problem();
        if (problem) drawProblem(ctx, problem);
      },
      // Touch: tap a menu row while the menu is open, or anywhere on a problem message.
      tap(x, y) {
        if (watching) return stopWatching();
        if (mode.problem()) return mode.leave();
        if (!paused || Math.abs(x - W / 2) > 230) return;
        choose(paused.tapRow(Math.round((y - (PAUSE_Y + 8)) / pauseGap(mode.pauseItems.length))));
      },
      // Esc / BACK: open the menu, or close it. After the match it goes
      // straight back to the select screen. Watching the highlights, it stops them.
      escape() {
        if (watching) return stopWatching();
        if (mode.problem()) return mode.leave();
        if (match.phase === 'over' && mode.pauseStops) return mode.toSelect();
        if (paused) choose('resume');
        else pause();
      },
      pause: () => (watching ? null : pause()),
      get watching() { return Boolean(watching); }, // the highlights are playing
      leave: () => {
        stopWatching();
        env.controls = null;
        scene3d?.dispose();
      },
    };
  };
})(window.AR = window.AR || {});

// ---- js/scenes/arcade.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Arcade screen, between fights (js/arcade/ladder.js holds the run):
//   next rival   - punch: fight   kick / Esc: give up (back to the title)
//   after a loss - punch: try again (a continue)   kick / Esc: give up
//   cleared      - the results; any button: back to the title
// Clearing Arcade puts a star on the fusion in the Fusion Dex.
(function (AR) {
  'use strict';

  AR.SCENES.arcade = function (director, { run }) {
    const view = AR.createArcadeView();
    let newStar = false;
    let newSkins = []; // colour skins this clear unlocked (Golden)
    if (run.cleared && !run.recorded) {
      run.recorded = true; // only once, even if this screen is shown again
      const progress = AR.progressFor(director.env);
      ({ result: newStar, earned: newSkins } = AR.skinsEarnedBy(progress, run.pick.base, () => progress.recordClear(run.pick)));
    }

    function fight() {
      director.emit('menuPick');
      run.retry(); // only counts after a loss
      director.go('fight', { picks: [run.pick, run.rival], arcade: run });
    }

    function quit() {
      director.emit('menuBack');
      director.go('title');
    }

    const go = () => (run.cleared ? quit() : fight());

    return {
      run,
      update(inputs) {
        view.tick();
        const { pressed } = inputs[0];
        if (pressed.light) return go();
        if (pressed.heavy) return quit();
      },
      draw(ctx) {
        if (run.rival) director.env.arena.use(run.rival.stageId); // a preview of the next fight's stage
        director.env.arena.draw(ctx);
        AR.draw.cover(ctx, 'rgba(43, 15, 21, 0.55)');
        view.draw(ctx, run, { newStar, newSkins, touch: Boolean(director.env.touch?.active) });
      },
      // Touch or mouse: the two big buttons. On the results, a tap anywhere is OK.
      tap(x, y) {
        if (run.cleared) return quit();
        const button = AR.arcadeButtonAt(x, y);
        if (button === 'go') fight();
        if (button === 'quit') quit();
      },
      escape: quit,
    };
  };
})(window.AR = window.AR || {});

// ---- js/scenes/dex.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Fusion Dex screen: browse every fusion and see which ones you have found
// (js/ui/dex-view.js draws it). The grid shows one animal group down the side
// (body animals) and one across the top (fusion animals); the tabs, or the
// special 1 / special 2 keys, change them. Directions move around the grid,
// wrapping at the edges; kick, Esc or BACK goes back to the title. Tap a cell to select it.
(function (AR) {
  'use strict';

  const groupCount = () => AR.ANIMAL_GROUPS.length;
  const size = (g) => AR.ANIMAL_GROUPS[g].animals.length;

  AR.SCENES.dex = function (director) {
    const progress = AR.progressFor(director.env);
    const view = AR.createDexView();
    // rows: the body group and row; cols: the fusion group and column.
    const at = { rows: 0, row: 0, cols: 0, col: 0 };

    function move(dx, dy) {
      at.row = (at.row + dy + size(at.rows)) % size(at.rows);
      at.col = (at.col + dx + size(at.cols)) % size(at.cols);
      director.emit('menuMove');
    }

    // Show another group down the side ('rows') or across the top ('cols').
    function showGroup(side, g) {
      at[side] = ((g % groupCount()) + groupCount()) % groupCount();
      if (side === 'rows') at.row = Math.min(at.row, size(at.rows) - 1);
      else at.col = Math.min(at.col, size(at.cols) - 1);
      director.emit('menuMove');
    }

    function back() {
      director.emit('menuBack');
      director.go('title');
    }

    return {
      // Where the cursor is, and the fusion it is on.
      get at() { return { ...at }; },
      selected: () => view.fusionAt(at),
      update(inputs) {
        view.tick();
        const p = inputs[0].pressed;
        if (p.heavy) return back();
        if (p.special1) showGroup('rows', at.rows + 1);
        if (p.special2) showGroup('cols', at.cols + 1);
        const dx = (p.right ? 1 : 0) - (p.left ? 1 : 0);
        const dy = (p.down ? 1 : 0) - (p.up ? 1 : 0);
        if (dx || dy) move(dx, dy);
      },
      draw(ctx) {
        director.env.arena.draw(ctx);
        AR.draw.cover(ctx, 'rgba(43, 15, 21, 0.6)');
        view.draw(ctx, at, progress, { touch: Boolean(director.env.touch?.active) });
      },
      tap(x, y) {
        if (AR.dexBackAt(x, y)) return back();
        const tab = AR.dexTabAt(x, y);
        if (tab) return tab.group === at[tab.side] ? undefined : showGroup(tab.side, tab.group);
        const cell = AR.dexCellAt(x, y, at);
        if (cell && (cell.row !== at.row || cell.col !== at.col)) {
          Object.assign(at, cell);
          director.emit('menuMove');
        }
      },
      escape: back,
    };
  };
})(window.AR = window.AR || {});

// ---- js/main.js ----
// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Entry point: wires the canvas, keyboard, game controller, touch, sound and
// music to the screens (title, select, fight).
(function (AR) {
  'use strict';

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');

  // Fill the screen, whatever its shape, and again whenever it changes
  // (turning the phone, browser bars sliding away, full screen).
  const fit = () => AR.fitCanvas(canvas, window.innerWidth, window.innerHeight);
  fit();
  window.addEventListener('resize', fit);
  window.visualViewport?.addEventListener('resize', fit);
  document.addEventListener('fullscreenchange', fit);
  // Phones: a tap on the game (or on "turn sideways") goes full screen.
  const fullscreen = (e) => { if (e.pointerType === 'touch') AR.enterFullscreen(document); };
  canvas.addEventListener('pointerdown', fullscreen);
  document.getElementById('rotate').addEventListener('pointerdown', fullscreen);
  const keyboard = AR.createKeyboard(window, () => AR.allBoundKeys()); // (follows keys changed in Settings)
  const gamepad = AR.createGamepad();
  const touch = AR.createTouch(canvas, {
    onBack: () => director.escape(),
    startActive: Boolean(window.matchMedia?.('(pointer: coarse)').matches), // phones and tablets
  });
  // This device's player: keyboard, game controller and touch together. (The
  // other fighter is the CPU, or a friend online.)
  const padHow = () => ({ menus: !director.usesPad(), roam: director.env.controls === 'roam' });
  const controllers = [AR.createController(AR.combineSources(
    AR.keyboardSource(keyboard, () => AR.bindingsFor(director.env.controls)), touch.held, () => gamepad.read(padHow())))];
  // Mode, CPU difficulty, sound and Settings: set on the title screen, remembered on this device.
  const saved = AR.createSavedSettings(AR.browserStorage());
  const settings = saved.load();
  AR.useKeys(settings.keys);
  const events = AR.createEvents();
  const sound = AR.createSoundPlayer({ settings });
  const announcer = AR.createAnnouncer({ settings }); // the voice calling the fight (js/audio/announcer.js)
  const director = AR.createDirector({
    env: {
      arena: AR.createArena(),
      hud: AR.createHud(),
      settings,
      progress: AR.createProgress(AR.browserStorage()), // Fusion Dex: saved on this device only
      events,                         // what happened, for sound
      rand: Math.random,              // CPU choices (tests pass a seeded one)
      touch,
      room: AR.createRoomPanel(document), // the online lobby's buttons and room code
      showBoxes: false,
    },
  });

  // Esc goes back a screen or pauses. M turns sound on/off.
  // ` (the key left of 1) shows hitboxes (red) and hurtboxes (blue).
  window.addEventListener('keydown', (e) => {
    sound.unlock(); // browsers only allow sound after the player presses something
    gamepad.active = false; // show key names on screen
    if (e.repeat || AR.isTyping(e)) return;
    // Settings > Keys is waiting for a new key: it gets this one (Esc keeps the old key).
    if (director.env.keyCapture) { e.preventDefault(); director.env.keyCapture(e.code); director.env.keyCapture = null; return; }
    if (e.code === 'Escape') director.escape();
    if (e.code === 'KeyM') { settings.sound = !settings.sound; events.emit('menuMove'); }
    if (e.code === 'Backquote') director.env.showBoxes = !director.env.showBoxes;
  });
  window.addEventListener('pointerdown', () => { sound.unlock(); gamepad.active = false; });

  // Switching apps or tabs: let go of every finger and pause the fight
  // (online, this only opens the menu: the friend is still playing).
  function away() {
    touch.release();
    director.pause();
  }
  window.addEventListener('blur', away);
  document.addEventListener('visibilitychange', () => { if (document.hidden) away(); });

  function update() {
    touch.pad = director.usesPad();
    if (gamepad.takeMenu()) director.escape(); // Start: pause, or back a screen
    AR.labelStyle = gamepad.active ? (director.usesPad() ? 'pad' : 'padMenu') : 'keys';
    AR.comfort.calm = Boolean(settings.calm);
    for (const { x, y } of touch.takeTaps()) director.tap(x, y);
    const scrolled = touch.takeScroll();
    if (scrolled) director.scroll(scrolled);
    director.update(controllers.map((c) => c.poll()));
    keyboard.endStep();
    touch.endStep();
  }

  function render() {
    const happened = events.drain();
    sound.update(director.name === 'fight' ? 'fight' : 'menu');
    sound.play(happened);
    announcer.play(happened);
    saved.save(settings); // only writes when a setting changed
    ctx.setTransform(1, 0, 0, 1, AR.view.x, AR.view.y); // game (0, 0) sits inside the wider view
    director.draw(ctx);
    if (touch.active) AR.drawTouchControls(ctx, touch, { showBack: director.canEscape() });
  }

  // An invite link (…#join=K7QX2) opens the online lobby with that code filled
  // in. The code is cleared from the address bar so a reload doesn't rejoin.
  const joinCode = AR.ROOM_CODES.fromHash(window.location.hash);
  if (window.location.hash) window.history.replaceState(null, '', window.location.pathname + window.location.search);
  director.go(joinCode ? 'online' : 'title', joinCode ? { joinCode } : undefined);
  touch.pad = director.usesPad(); // menus first: no pad until a fight starts
  AR.createLoop({ update, render }).start();

  // The live site keeps a copy of itself for next time and for playing offline
  // (sw.js; only the public build has it, so testing on this computer is unaffected).
  if (window.location.protocol === 'https:' && window.navigator?.serviceWorker) {
    window.navigator.serviceWorker.register('sw.js').catch(() => { /* not allowed here: the game works the same without it */ });
  }
})(window.AR = window.AR || {});
