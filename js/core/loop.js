// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Fixed-timestep game loop: logic always advances in exact 1/60 s steps,
// so moves take the same number of frames on fast and slow devices.
(function (AR) {
  'use strict';

  AR.createLoop = function ({
    update,
    render,
    step = AR.config.STEP,
    maxSteps = AR.config.MAX_STEPS_PER_FRAME,
    schedule = (fn) => window.requestAnimationFrame(fn),
  }) {
    let acc = 0;
    let last = null;
    let running = false;

    // Advance to time t (ms). Returns how many logic steps ran.
    function frame(t) {
      if (last === null) last = t;
      // Cap the catch-up time: after a lag spike or a hidden tab we skip ahead
      // instead of running hundreds of steps at once (which looks like a freeze).
      acc += AR.math.clamp((t - last) / 1000, 0, step * maxSteps);
      last = t;
      let steps = 0;
      while (acc >= step && steps < maxSteps) {
        update(step);
        acc -= step;
        steps++;
      }
      render();
      return steps;
    }

    function tick(t) {
      if (!running) return;
      frame(t);
      schedule(tick);
    }

    return {
      frame,
      start() {
        if (running) return;
        running = true;
        last = null;
        schedule(tick);
      },
      stop() { running = false; },
      get running() { return running; },
    };
  };
})(window.AR = window.AR || {});
