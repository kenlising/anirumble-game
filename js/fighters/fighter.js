// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// A fighter is plain data; js/fighters/states.js holds the rules that move it.
(function (AR) {
  'use strict';

  const DEFAULT_STATS = Object.freeze({
    hp: 100,         // max health
    power: 1,        // damage multiplier
    speed: 5,        // walk speed, pixels per frame
    jump: 18,        // jump launch speed
    airJumps: 0,     // extra jumps in mid-air (the Wings trait adds one)
    airControl: 0.6, // how much you can steer while airborne
    meterGain: 1,    // how fast the ultimate meter fills (the Stamina trait raises it)
    kickReach: 1,    // how far kicks reach (the Long Legs trait raises it)
  });

  const NO_KIT = Object.freeze({
    skills: Object.freeze({ special1: null, special2: null }),
    traits: Object.freeze([]),
    ultimate: null,
    cooldownScale: 1,
  });

  // Put a fighter back to full health at a start position (new round), its
  // injuries and marks healed (js/combat/injuries.js). The ultimate meter is kept between rounds.
  AR.resetFighter = function (f, x, facing) {
    Object.assign(f, {
      x, y: AR.config.GROUND_Y, vx: 0, vy: 0, facing,
      hp: f.stats.hp, grounded: true, airJumpsLeft: f.stats.airJumps,
      state: 'idle', attack: null, action: null, actionQueue: [], stun: 0, flash: 0, age: 0,
      cooldowns: { special1: 0, special2: 0 }, poison: null, guard: 0, guardRest: 0, dash: null, lastTap: null,
      platform: null, drop: 0, lastDown: null, squat: 0,
      buffered: {},   // presses remembered a few frames (js/fighters/buffer.js)
      comboTaken: 0,  // hits taken in the combo now landing on it (later ones do less damage)
      launched: false, // knocked into the air by the last hit: lands knocked down
      hold: null, heldBy: null, // grab and throw: whom it holds, or who holds it (js/combat/throws.js)
      juggle: 0,    // hits taken in the air since it last stood (js/combat/hits.js)
      woke: null,   // knocked down: how it chose to get up ('quick' or 'roll'), if it chose
      finish: null, // its finisher while it plays (js/combat/finishers.js)
      cheer: null, // frames since winning the round (the victory animation, js/animals/victory.js)
    });
    AR.injuries.heal(f);
    return f;
  };

  // look: how it is drawn. kit: skills, traits, ultimate (from js/animals/fusion.js).
  AR.createFighter = function ({ name, x, facing = 1, stats = {}, look = null, kit = NO_KIT }) {
    const s = { ...DEFAULT_STATS, ...stats };
    const f = { name, look, stats: s, maxHp: s.hp, w: 80, h: 150, meter: 0, ...NO_KIT, ...kit };
    return AR.resetFighter(f, x, facing);
  };

  function onLand(f) {
    f.airJumpsLeft = f.stats.airJumps;
    // Knocked into the air, still reeling: hits the floor and lies there a moment (js/fighters/states.js).
    if (f.state === 'hitstun' && f.launched) Object.assign(f, { state: 'down', stun: AR.DOWN.FRAMES, vx: f.vx * 0.5, woke: null });
    f.launched = false;
    f.juggle = 0;
    if (f.state === 'air' || f.state === 'attack') {
      f.state = 'idle';
      f.attack = null;
    }
  }

  AR.updateFighter = function (f, input, world) {
    f.age++; // drives idle breathing, walk cycle, wing flaps
    if (f.flash > 0) f.flash--;
    for (const slot in f.cooldowns) if (f.cooldowns[slot] > 0) f.cooldowns[slot]--;
    AR.status.tick(f);
    if (f.grounded && AR.FACING_STATES.has(f.state)) f.facing = world.opponent.x >= f.x ? 1 : -1;
    const was = AR.inputBuffer.snapshot(f);
    AR.FIGHTER_STATES[f.state](f, AR.inputBuffer.with(f, input), world);
    AR.inputBuffer.tick(f, was);
    AR.guard.tick(f);
    for (const t of f.traits) t.update?.(f, input);
    if (f.state === 'held') return; // held up in the air: no falling until thrown
    const wasGrounded = f.grounded;
    if (AR.physics.step(f, world.platforms)) onLand(f);
    else if (wasGrounded && !f.grounded) onFall(f);
  };

  // Walked (or dashed, or got pushed) off the end of a platform.
  function onFall(f) {
    if (!AR.FALL_STATES.has(f.state)) return; // attacks and specials play out, then settle
    f.state = 'air';
    f.dash = null;
  }
})(window.AR = window.AR || {});
