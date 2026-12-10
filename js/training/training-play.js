// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The Training mode of the fight screen (see js/scenes/fight.js): practise on
// a dummy, under the practice rules (js/training/practice.js: nobody is
// knocked out, the clock stands still, health refills). The pause menu sets
// what the dummy does (stand, block, jump, or fight back like a Normal CPU)
// and can keep your ultimate meter full.
(function (AR) {
  'use strict';

  const { METER_MAX } = AR.config;
  const JUMP_EVERY = 70;   // the jumping dummy hops this often (frames)
  const HOLD_BLOCK = Object.freeze({ held: Object.freeze({ block: true }), pressed: Object.freeze({}) });
  const HOP = Object.freeze({ held: Object.freeze({ jump: true }), pressed: Object.freeze({ jump: true }) });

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
    const practice = AR.createPractice(match);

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
      // Every frame: the practice rules, and top up the meter if asked.
      played() {
        if (match.phase !== 'fight') return;
        practice.played();
        if (options.fullMeter && me.state !== 'special') me.meter = METER_MAX;
      },
      // A line under the timer: what the dummy does and the last hit's damage.
      info: () => `TRAINING   Dummy: ${actionName()}${practice.lastHit === null ? '' : `   Last hit: ${practice.lastHit}`}`,
      problem: () => null,
      waiting: () => false,
      toSelect: () => director.go('select', { picks }),
      leave: () => director.go('title'),
    };
  };
})(window.AR = window.AR || {});
