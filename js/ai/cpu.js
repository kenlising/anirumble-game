// The CPU opponent. It plays through the same controller as a person:
// AR.createController(AR.createCpu({...})) gives it held/pressed buttons, so it
// follows exactly the same rules (cooldowns, meter, blocking) as a human.
// It reacts to what it saw `reaction` frames ago, like a person's reflexes,
// and makes a new decision every `think` frames.
(function (AR) {
  'use strict';

  const { METER_MAX } = AR.config;
  const CLOSE = 115;        // punching distance
  const THREAT_RANGE = 240; // block attacks started closer than this
  const SHOT_RANGE = 260;   // block projectiles closer than this
  const WARY_FRAMES = 40;   // after seeing an attack, expect another for this long

  const inReach = (skillId, dist) => {
    const [min, max] = AR.SPECIALS[skillId].reach;
    return dist >= min && dist <= max;
  };

  AR.createCpu = function ({ self, foe, battle, level = 'normal', rand = Math.random }) {
    const L = AR.CPU_LEVELS[level];
    if (!L) throw new Error(`Unknown CPU level: ${level}`);
    const memory = []; // what the CPU has seen of its foe, oldest first
    let plan = { move: 0 };
    let tap = null;
    let frame = 0;
    let sinceAttack = Infinity; // frames since the CPU last saw its foe attack

    function see() {
      memory.push({ x: foe.x, attacking: foe.state === 'attack' || foe.state === 'special' });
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
      if (danger && rand() < L.block) return { move: 0, block: true };

      const ult = self.ultimate;
      if (ult && self.meter >= METER_MAX && inReach(ult.steps[0].skill, dist) && rand() < L.special) {
        return { move: 0, tap: 'ultimate' };
      }
      const ready = ['special1', 'special2']
        .filter((s) => self.skills[s] && self.cooldowns[s] <= 0 && inReach(self.skills[s], dist));
      if (ready.length && rand() < L.special) return { move: 0, tap: ready[Math.floor(rand() * ready.length)] };

      if (dist < CLOSE) {
        if (rand() < L.attack) return { move: 0, tap: rand() < 0.6 ? 'light' : 'heavy' };
        return { move: rand() < L.retreat ? -toward : 0 };
      }
      if (rand() < L.jump) return { move: toward, tap: 'up' };
      return { move: rand() < L.retreat ? -toward : toward };
    }

    // Called once per frame by the controller.
    return function readHeld() {
      const seen = see();
      if (frame++ % L.think === 0) {
        plan = choose(seen);
        tap = plan.tap || null;
      }
      const held = { left: plan.move < 0, right: plan.move > 0, down: Boolean(plan.block) };
      if (tap) { held[tap] = true; tap = null; } // a tap is held for one frame only
      return held;
    };
  };
})(window.AR = window.AR || {});
