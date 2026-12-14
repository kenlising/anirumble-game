// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The CPU opponent. It plays through the same controller as a person:
// AR.createController(AR.createCpu({...})) gives it held/pressed buttons, so it
// follows exactly the same rules (cooldowns, meter, blocking) as a human.
// It reacts to what it saw `reaction` frames ago, like a person's reflexes,
// and makes a new decision every `think` frames. It stops blocking before its
// guard breaks, and throws (or grabs) a foe who hides behind their block. When
// its punch lands it may chain a kick after it, and a special after a kick
// (more often the harder it is: its level's `combo`). Some CPUs like
// the high ground (more often the harder they are): they climb a nearby
// platform when the foe is far off and shuffle along the top, and come down
// when hurt or after a while up there.
(function (AR) {
  'use strict';

  const { METER_MAX, GRAVITY } = AR.config;
  const CLOSE = 115;        // punching distance
  const THREAT_RANGE = 240; // block attacks started closer than this
  // Up close the CPU mixes its attacks: some low (ducking punches), some high,
  // and an uppercut or high kick for a foe jumping in.
  const AIM = Object.freeze({ low: 0.3, up: 0.1, antiAirRange: 130, antiAirAbove: 40, antiAir: 0.3 });
  const SHOT_RANGE = 260;   // block projectiles closer than this
  const WARY_FRAMES = 40;   // after seeing an attack, expect another for this long
  const GUARD_LIMIT = 0.6;  // stop blocking once the guard is this worn (it would break)
  const DASH_RANGE = 380;   // farther than this, it may dash in
  const THROW_RANGE = 105;  // throws a blocking foe this close (centre to centre)
  const THROW = 0.6;        // how often, as a share of its level's `attack`
  const HIGHER = 40;        // a foe standing this much higher is up on a platform
  const CHASE_UP = 220;     // jump up after a foe on a platform this close
  const CHASE_DOWN = 360;   // drop off a platform after a foe below this close
  const CHASE = 0.15;       // how often it follows a foe up or down (plus twice the level's jumpiness)
  const HIGH = Object.freeze({
    near: 260,  // climbs a platform at most this far away
    far: 230,   // only while the foe is at least this far off
    edge: 40,   // on top, steps back from an edge this close
    hold: 300,  // frames it stays up before coming down
    rest: 360,  // then frames before it climbs again
    hurt: 0.4,  // comes down below this much health
  });

  // Where a special works best against this foe (Mimic depends on what it copies).
  const reachOf = (skillId, foe) => AR.SPECIALS[skillId].reachAgainst?.(foe) ?? AR.SPECIALS[skillId].reach;
  const inReach = (skillId, dist, foe) => {
    const [min, max] = reachOf(skillId, foe);
    return dist >= min && dist <= max;
  };

  AR.createCpu = function ({ self, foe, battle, level = 'normal', rand = Math.random, likesHigh: forced }) {
    const L = AR.CPU_LEVELS[level];
    if (!L) throw new Error(`Unknown CPU level: ${level}`);
    const memory = []; // what the CPU has seen of its foe, oldest first
    let plan = { move: 0 };
    let tap = null;
    let script = []; // moves for the next few frames: a dash is let go, tap, let go, tap
    let frame = 0;
    let sinceAttack = Infinity; // frames since the CPU last saw its foe attack
    const chance = rand();
    const likesHigh = forced ?? chance < L.highGround; // decided once per match (or set, for tests)
    let upFor = 0;     // frames spent up on a platform
    let restFor = 0;   // frames before it may climb again
    let target = null; // the platform it is jumping up onto
    let judged = null; // its last attack that connected, once it has decided whether to chain
    let wake = undefined; // knocked down: how it gets up ('quick', 'roll' or null), once decided
    let finishing; // the foe knocked out: whether it does its finisher (once decided)
    const reach = (self.stats.jump ** 2) / (2 * GRAVITY) - self.stats.jump; // how high its jump rises (a little under)

    // The high ground, for a CPU that likes it: a plan, or null to fight as usual.
    function highGround(seen, dist, toward) {
      if (!likesHigh) return null;
      const hurt = self.hp < self.maxHp * HIGH.hurt;
      if (self.platform != null) {
        if (hurt || upFor > HIGH.hold) {
          restFor = HIGH.rest;
          return seen.y > self.y + HIGHER ? { move: 0, drop: true } : null;
        }
        if (dist < CLOSE * 1.5) return null; // the foe came to it: fight
        const p = battle.platforms[self.platform];
        const room = toward > 0 ? p.x2 - self.x : self.x - p.x1;
        if (room < HIGH.edge) return { move: rand() < 0.5 ? -toward : 0 }; // wait near the edge
        return { move: rand() < 0.6 ? toward : -toward }; // shuffle along the top
      }
      const centreOf = (p) => (p.x1 + p.x2) / 2;
      if (!self.grounded) return target ? { move: Math.sign(centreOf(target) - self.x) } : null; // steer onto it
      target = null;
      if (hurt || restFor > 0 || dist < HIGH.far) return null;
      const gap = (p) => Math.max(p.x1 - self.x, self.x - p.x2, 0);
      const above = battle.platforms.filter((p) => p.y < self.y - HIGHER && self.y - p.y < reach && gap(p) <= HIGH.near)
        .sort((a, b) => gap(a) - gap(b))[0];
      if (!above) return null;
      const centre = centreOf(above);
      if (gap(above) === 0 && Math.abs(self.x - centre) < (above.x2 - above.x1) / 2 - 20) {
        target = above;
        return { move: 0, tap: 'jump' };
      }
      return { move: Math.sign(centre - self.x) };
    }

    function see() {
      memory.push({ x: foe.x, y: foe.y, grounded: foe.grounded, attacking: foe.state === 'attack' || foe.state === 'special',
        blocking: foe.state === 'block' || foe.state === 'blockstun' });
      if (memory.length > L.reaction) memory.shift();
      sinceAttack = memory[0].attacking ? 0 : sinceAttack + 1;
      return memory[0];
    }

    // A punch or kick, aimed: held up or down with the button (js/combat/moves.js).
    function strike(seen) {
      const tap = rand() < 0.6 ? 'light' : 'heavy';
      if (!seen.grounded && seen.y < self.y - AIM.antiAirAbove) return { move: 0, tap, aim: 'up' };
      const r = rand();
      return { move: 0, tap, aim: r < AIM.low ? 'low' : r < AIM.low + AIM.up ? 'up' : null };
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
      // Or throws them, up close (punch and kick together).
      if (seen.blocking && seen.grounded && self.grounded && dist < THROW_RANGE && rand() < L.attack * THROW) return { move: 0, tap: 'throw' };
      if (ready.length && rand() < L.special) return { move: 0, tap: ready[Math.floor(rand() * ready.length)] };
      // A ready ranged special (egg, venom...) but the foe is too close for it: step back into range.
      const backOff = ['special1', 'special2'].some((s) => self.skills[s] && self.cooldowns[s] <= 0
        && dist >= CLOSE && dist < reachOf(self.skills[s], foe)[0]);
      if (backOff && rand() < L.special) return { move: -toward };

      // A foe jumping in close gets an uppercut or high kick.
      if (self.grounded && !seen.grounded && seen.y < self.y - AIM.antiAirAbove && dist < AIM.antiAirRange
        && rand() < L.attack * AIM.antiAir) return strike(seen);

      const high = highGround(seen, dist, toward);
      if (high) return high;
      // Platforms: follow a foe up onto one, or drop down after a foe below.
      const chase = CHASE + L.jump * 2;
      if (self.grounded && seen.grounded && seen.y < self.y - HIGHER && dist < CHASE_UP && rand() < chase) {
        return { move: toward, tap: 'jump' };
      }
      if (self.platform != null && seen.y > self.y + HIGHER && dist < CHASE_DOWN && rand() < chase) {
        return { move: 0, drop: true };
      }

      if (dist < CLOSE) {
        if (rand() < L.attack) return strike(seen);
        return { move: rand() < L.retreat ? -toward : 0 };
      }
      if (dist > DASH_RANGE && rand() < L.dash) return { move: toward, dash: toward };
      if (rand() < L.jump) return { move: toward, tap: 'jump' };
      return { move: rand() < L.retreat ? -toward : toward };
    }

    // Its punch or kick just landed: maybe follow it with a kick, or a special
    // that reaches (a chain, js/fighters/actions.js). Decided once per attack.
    function chain() {
      const a = self.attack;
      if (self.state !== 'attack' || !a.hitbox.connected || judged === a || foe.state !== 'hitstun') return null;
      judged = a;
      if (rand() >= L.combo) return null;
      if (a.move.kind === 'punch') return 'heavy';
      const dist = Math.abs(foe.x - self.x);
      return ['special1', 'special2'].find((s) => self.skills[s] && self.cooldowns[s] <= 0 && inReach(self.skills[s], dist, foe)) || null;
    }

    // Knocked down: spring up, roll away from the foe, or just get up.
    function wakeUp() {
      if (self.state !== 'down') { wake = undefined; return null; }
      if (wake === undefined) wake = rand() < L.wake ? (rand() < 0.5 ? 'quick' : 'roll') : null;
      if (wake === 'quick') return { jump: true };
      const away = Math.sign(self.x - foe.x) || 1;
      return wake === 'roll' ? { left: away < 0, right: away > 0 } : {};
    }

    // Called once per frame by the controller.
    function readHeld() {
      const up = wakeUp();
      if (up) return up;
      // The foe knocked out (the match won): its finisher, now and then.
      // (It taps Ultimate on and off: only the match's "FINISH IT!" listens.)
      if (foe.state === 'ko' && self.state !== 'ko') {
        if (finishing === undefined) finishing = rand() < L.finish;
        return finishing && frame++ % 2 === 0 ? { ultimate: true } : {};
      }
      finishing = undefined;
      const seen = see();
      const next = chain();
      if (next) tap = next;
      upFor = self.platform != null ? upFor + 1 : 0;
      if (restFor > 0) restFor--;
      if (frame++ % L.think === 0) {
        plan = choose(seen);
        tap = plan.tap || null;
        // A dash is right, let go, right; a drop is down, let go, down (tapped twice).
        script = plan.dash ? [0, plan.dash, 0, plan.dash].map((move) => ({ move }))
          : plan.drop ? [{ down: true }, {}, { down: true }, {}] : [];
      }
      const step = script.length ? script.shift() : { move: plan.move, block: Boolean(plan.block) };
      const move = step.move || 0;
      const held = { left: move < 0, right: move > 0, down: Boolean(step.down), block: Boolean(step.block) };
      if (tap) { // a tap is held for one frame only, with its aim (up or down) if any
        if (tap === 'throw') Object.assign(held, { light: true, heavy: true });
        else held[tap] = true;
        if (plan.aim === 'up') held.up = true;
        if (plan.aim === 'low') held.down = true;
        tap = null;
      }
      return held;
    }
    readHeld.likesHigh = likesHigh;
    return readHeld;
  };
})(window.AR = window.AR || {});
