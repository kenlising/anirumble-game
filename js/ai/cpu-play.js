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
    match.battle.tags[1].text = 'CPU';
    return {
      me: 0, // the fighter played on this device
      pauseItems: [{ id: 'resume', label: 'Resume' }, { id: 'select', label: 'Change animals' },
        { id: 'title', label: 'Title screen' }],
      pauseStops: true,
      keys: [true, false],
      tags: ['', '(CPU)'],
      note: `vs CPU (${AR.CPU_LEVELS[level].name})`,
      // The CPU only plays during the fight itself, so it never presses rematch.
      frame: (inputs) => [inputs[0], match.phase === 'fight' ? cpu.poll() : AR.NO_INPUT],
      played() {},
      problem: () => null,
      waiting: () => false,
      toSelect: () => director.go('select', { picks }),
      leave: () => director.go('title'),
    };
  };
})(window.AR = window.AR || {});
