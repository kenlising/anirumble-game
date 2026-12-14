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
      Object.assign(u, VOICE, { voice: v, lang: v.lang });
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
