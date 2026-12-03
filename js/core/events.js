// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// A queue of things that just happened ("hit", "jump", "ko", "menuPick"...).
// Game code emits them; sound reads them once per frame. This keeps sound code
// out of the game rules: the rules only say what happened, not how it sounds.
(function (AR) {
  'use strict';

  const MAX_QUEUED = 200; // if nobody is listening (tests), old events are dropped

  AR.createEvents = function () {
    const queue = [];
    return {
      emit(type, data = {}) {
        queue.push({ ...data, type });
        if (queue.length > MAX_QUEUED) queue.shift();
      },
      drain: () => queue.splice(0), // take everything queued so far
    };
  };
})(window.AR = window.AR || {});
