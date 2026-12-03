// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Tracks which keys are down. Only key codes are kept, nothing is stored or sent.
(function (AR) {
  'use strict';

  // True while the player is typing in a text box (the online room codes):
  // then keys are text, not game buttons.
  AR.isTyping = (e) => /^(INPUT|TEXTAREA)$/.test(e.target?.tagName || '');

  AR.createKeyboard = function (target = window, preventKeys = new Set()) {
    const down = new Set();
    // Keys tapped since the last logic step: a very quick tap still counts.
    const tapped = new Set();

    target.addEventListener('keydown', (e) => {
      if (AR.isTyping(e)) return;
      if (preventKeys.has(e.code)) e.preventDefault();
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
