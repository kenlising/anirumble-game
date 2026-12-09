// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Remembers the title-screen settings (mode, CPU difficulty, stage, sound) between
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
  };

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
        last = JSON.stringify(settings);
        return settings;
      },

      // Call any time; writes only when something changed.
      save(settings) {
        const now = JSON.stringify({ mode: settings.mode, level: settings.level, stage: settings.stage, sound: settings.sound });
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
