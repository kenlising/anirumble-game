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
