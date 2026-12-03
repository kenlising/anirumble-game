// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The Training mode of the fight screen (see js/scenes/fight.js): practise on
// a dummy. Nobody can be knocked out, the clock stands still, and health
// refills once a combo is over. The pause menu sets what the dummy does
// (stand, block, jump, or fight back like a Normal CPU) and can keep your
// ultimate meter full. Training wins never go into the Fusion Dex (the match
// never ends).
(function (AR) {
  'use strict';

  const { METER_MAX } = AR.config;
  const REFILL_AFTER = 60; // frames after the dummy recovers before health refills
  const JUMP_EVERY = 70;   // the jumping dummy hops this often (frames)
  const HOLD_BLOCK = Object.freeze({ held: Object.freeze({ down: true }), pressed: Object.freeze({}) });
  const HOP = Object.freeze({ held: Object.freeze({ up: true }), pressed: Object.freeze({ up: true }) });

  AR.DUMMY_ACTIONS = Object.freeze([
    Object.freeze({ id: 'stand', name: 'Stand' }),
    Object.freeze({ id: 'block', name: 'Block' }),
    Object.freeze({ id: 'jump', name: 'Jump' }),
    Object.freeze({ id: 'fight', name: 'Fight back' }),
  ]);

  AR.createTrainingPlay = function (director, match, picks) {
    // Kept for this visit (in director.env), so "Change animals" keeps the same set-up.
    const options = director.env.training || (director.env.training = { dummy: 'stand', fullMeter: false });
    const [me, dummy] = match.fighters;
    const cpu = AR.createController(AR.createCpu({ self: dummy, foe: me, battle: match.battle, level: 'normal', rand: director.env.rand }));
    const fullTime = match.timer;
    let calm = 0;       // frames since the dummy last reeled from a hit
    let lastHit = null; // damage of the last hit on the dummy
    let hp = dummy.hp;
    for (const f of match.fighters) f.keepAlive = true; // health never drops below 1
    match.battle.tags[1].text = 'DUMMY';

    const actionName = () => AR.DUMMY_ACTIONS.find((a) => a.id === options.dummy).name;
    const cycle = () => {
      const ids = AR.DUMMY_ACTIONS.map((a) => a.id);
      options.dummy = ids[(ids.indexOf(options.dummy) + 1) % ids.length];
    };

    function dummyInput(frame) {
      if (match.phase !== 'fight') return AR.NO_INPUT;
      if (options.dummy === 'block') return HOLD_BLOCK;
      if (options.dummy === 'jump') return frame % JUMP_EVERY === 0 ? HOP : AR.NO_INPUT;
      if (options.dummy === 'fight') return cpu.poll();
      return AR.NO_INPUT;
    }

    let frames = 0;
    return {
      me: 0,
      get pauseItems() {
        return [{ id: 'resume', label: 'Resume' },
          { id: 'dummy', label: `Dummy: ${actionName()}` },
          { id: 'meter', label: `Ultimate meter: ${options.fullMeter ? 'Always full' : 'Normal'}` },
          { id: 'select', label: 'Change animals' },
          { id: 'title', label: 'Title screen' }];
      },
      pauseStops: true,
      keys: [true, false],
      tags: ['', '(DUMMY)'],
      note: 'Training: Esc for dummy and meter options',
      // A training option was chosen in the pause menu: true if it was one of ours.
      choose(id) {
        if (id === 'dummy') cycle();
        else if (id === 'meter') options.fullMeter = !options.fullMeter;
        else return false;
        return true;
      },
      frame: (inputs) => [inputs[0], dummyInput(frames++)],
      // Every frame: keep the clock still, note the last hit, refill health
      // once a combo is over, and top up the meter if asked.
      played() {
        if (match.phase !== 'fight') return;
        match.timer = fullTime;
        if (dummy.hp < hp) lastHit = Math.round(hp - dummy.hp);
        hp = dummy.hp;
        calm = dummy.state === 'hitstun' ? 0 : calm + 1;
        if (calm >= REFILL_AFTER) {
          for (const f of match.fighters) { f.hp = f.maxHp; f.poison = null; }
          hp = dummy.hp;
        }
        if (options.fullMeter && me.state !== 'special') me.meter = METER_MAX;
      },
      // A line under the timer: what the dummy does and the last hit's damage.
      info: () => `TRAINING   Dummy: ${actionName()}${lastHit === null ? '' : `   Last hit: ${lastHit}`}`,
      problem: () => null,
      waiting: () => false,
      toSelect: () => director.go('select', { picks }),
      leave: () => director.go('title'),
    };
  };
})(window.AR = window.AR || {});
