// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The CPU opponent. It plays through the same controller as a person:
// AR.createController(AR.createCpu({...})) gives it held/pressed buttons, so it
// follows exactly the same rules (cooldowns, meter, blocking) as a human.
// It reacts to what it saw `reaction` frames ago, like a person's reflexes,
// and makes a new decision every `think` frames. It stops blocking before its
// guard breaks, and grabs a foe who hides behind their block.
(function (AR) {
  'use strict';

  const { METER_MAX } = AR.config;
  const CLOSE = 115;        // punching distance
  const THREAT_RANGE = 240; // block attacks started closer than this
  const SHOT_RANGE = 260;   // block projectiles closer than this
  const WARY_FRAMES = 40;   // after seeing an attack, expect another for this long
  const GUARD_LIMIT = 0.6;  // stop blocking once the guard is this worn (it would break)
  const DASH_RANGE = 380;   // farther than this, it may dash in
  const HIGHER = 40;        // a foe standing this much higher is up on a platform
  const CHASE_UP = 220;     // jump up after a foe on a platform this close
  const CHASE_DOWN = 360;   // drop off a platform after a foe below this close
  const CHASE = 0.15;       // how often it follows a foe up or down (plus twice the level's jumpiness)

  // Where a special works best against this foe (Mimic depends on what it copies).
  const reachOf = (skillId, foe) => AR.SPECIALS[skillId].reachAgainst?.(foe) ?? AR.SPECIALS[skillId].reach;
  const inReach = (skillId, dist, foe) => {
    const [min, max] = reachOf(skillId, foe);
    return dist >= min && dist <= max;
  };

  AR.createCpu = function ({ self, foe, battle, level = 'normal', rand = Math.random }) {
    const L = AR.CPU_LEVELS[level];
    if (!L) throw new Error(`Unknown CPU level: ${level}`);
    const memory = []; // what the CPU has seen of its foe, oldest first
    let plan = { move: 0 };
    let tap = null;
    let script = []; // moves for the next few frames: a dash is let go, tap, let go, tap
    let frame = 0;
    let sinceAttack = Infinity; // frames since the CPU last saw its foe attack

    function see() {
      memory.push({ x: foe.x, y: foe.y, grounded: foe.grounded, attacking: foe.state === 'attack' || foe.state === 'special',
        blocking: foe.state === 'block' || foe.state === 'blockstun' });
      if (memory.length > L.reaction) memory.shift();
      sinceAttack = memory[0].attacking ? 0 : sinceAttack + 1;
      return memory[0];
    }

    const shotIncoming = () => battle.projectiles.some((p) => p.owner === foe
      && Math.sign(self.x - p.x) === Math.sign(p.vx) && Math.abs(self.x - p.x) < SHOT_RANGE);

    function choose(seen) {
      const dist = Math.abs(seen.x - self.x);
      const toward = Math.sign(seen.x - self.x) || 1;
      // Blocks what it sees coming, and keeps its guard up against a foe who
      // has just been attacking (a fast punch is quicker than any reaction).
      const danger = (sinceAttack < WARY_FRAMES && dist < THREAT_RANGE) || shotIncoming();
      if (danger && rand() < L.block) {
        // A worn guard is about to break: back off instead of blocking.
        if (self.guard >= AR.GUARD.MAX * GUARD_LIMIT) return { move: -toward };
        return { move: 0, block: true };
      }

      const ult = self.ultimate;
      if (ult && self.meter >= METER_MAX && inReach(ult.steps[0].skill, dist, foe) && rand() < L.special) {
        return { move: 0, tap: 'ultimate' };
      }
      const ready = ['special1', 'special2']
        .filter((s) => self.skills[s] && self.cooldowns[s] <= 0 && inReach(self.skills[s], dist, foe));
      // A blocking foe gets grabbed if the CPU has a block-breaking special.
      const grabs = ready.filter((s) => AR.SPECIALS[self.skills[s]].breaksBlock);
      if (seen.blocking && grabs.length && rand() < L.special) return { move: 0, tap: grabs[0] };
      if (ready.length && rand() < L.special) return { move: 0, tap: ready[Math.floor(rand() * ready.length)] };
      // A ready ranged special (egg, venom...) but the foe is too close for it: step back into range.
      const backOff = ['special1', 'special2'].some((s) => self.skills[s] && self.cooldowns[s] <= 0
        && dist >= CLOSE && dist < reachOf(self.skills[s], foe)[0]);
      if (backOff && rand() < L.special) return { move: -toward };

      // Platforms: follow a foe up onto one, or drop down after a foe below.
      const chase = CHASE + L.jump * 2;
      if (self.grounded && seen.grounded && seen.y < self.y - HIGHER && dist < CHASE_UP && rand() < chase) {
        return { move: toward, tap: 'up' };
      }
      if (self.platform != null && seen.y > self.y + HIGHER && dist < CHASE_DOWN && rand() < chase) {
        return { move: 0, drop: true };
      }

      if (dist < CLOSE) {
        if (rand() < L.attack) return { move: 0, tap: rand() < 0.6 ? 'light' : 'heavy' };
        return { move: rand() < L.retreat ? -toward : 0 };
      }
      if (dist > DASH_RANGE && rand() < L.dash) return { move: toward, dash: toward };
      if (rand() < L.jump) return { move: toward, tap: 'up' };
      return { move: rand() < L.retreat ? -toward : toward };
    }

    // Called once per frame by the controller.
    return function readHeld() {
      const seen = see();
      if (frame++ % L.think === 0) {
        plan = choose(seen);
        tap = plan.tap || null;
        // A dash is right, let go, right; a drop is down, let go, down (tapped twice).
        script = plan.dash ? [0, plan.dash, 0, plan.dash].map((move) => ({ move }))
          : plan.drop ? [{ down: true }, {}, { down: true }, {}] : [];
      }
      const step = script.length ? script.shift() : { move: plan.move, down: Boolean(plan.block) };
      const move = step.move || 0;
      const held = { left: move < 0, right: move > 0, down: Boolean(step.down) };
      if (tap) { held[tap] = true; tap = null; } // a tap is held for one frame only
      return held;
    };
  };
})(window.AR = window.AR || {});
