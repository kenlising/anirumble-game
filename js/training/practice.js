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
