// Tracks which keys are down. Only key codes are kept, nothing is stored or sent.
(function (AR) {
  'use strict';

  AR.createKeyboard = function (target = window, preventKeys = new Set()) {
    const down = new Set();
    // Keys tapped since the last logic step: a very quick tap still counts.
    const tapped = new Set();

    target.addEventListener('keydown', (e) => {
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
