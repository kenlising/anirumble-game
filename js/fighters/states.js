// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The fighter state machine: one rule per state. Each runs once per frame
// with (fighter, input, world).
(function (AR) {
  'use strict';

  const MAX_SKILL_FRAMES = 240; // safety net: no special can run forever

  const axis = (held) => (held.right ? 1 : 0) - (held.left ? 1 : 0);
  const settle = (f) => (f.grounded ? 'idle' : 'air');
  const STOPPED = 0.05; // a slide slower than this (pixels per frame) stops, rather than creeping forever
  // Slows a slide on the ground by share k each frame, down to a stop.
  function slowDown(f, k) {
    if (!f.grounded) return;
    f.vx *= k;
    if (Math.abs(f.vx) < STOPPED) f.vx = 0;
  }

  function jump(f, power) {
    f.vy = -f.stats.jump * power;
    f.grounded = false;
    f.state = 'air';
  }

  // A jump leaves the ground a few frames after jump is pressed. Punch or kick in
  // that moment makes an attack instead (on a keyboard, W is both jump and aim
  // up: W then punch is an uppercut), so the two keys needn't land on the same frame.
  const TAKE_OFF = 3;
  function takeOff(f, input, world) {
    if (AR.actions.tryStart(f, input, world)) { if (f.state === 'attack') f.vx = 0; return; }
    if (++f.squat >= TAKE_OFF) jump(f, 1);
  }

  // Down tapped twice quickly while standing on a platform: drop through it.
  const DROP_TAP = 14;   // frames allowed between the two taps
  const DROP_FRAMES = 10; // frames the dropping fighter ignores platforms
  function dropTapped(f, input) {
    if (!input.pressed.down) return false;
    const again = f.lastDown !== null && f.age - f.lastDown <= DROP_TAP;
    f.lastDown = again ? null : f.age;
    return again && f.platform != null;
  }
  function drop(f) {
    Object.assign(f, { grounded: false, platform: null, drop: DROP_FRAMES, vy: 1, vx: 0, state: 'air' });
  }

  function onGround(f, input, world) {
    if (AR.actions.tryStart(f, input, world)) { if (f.state === 'attack') f.vx = 0; return; }
    if (dropTapped(f, input)) return drop(f);
    if (input.held.block) { f.vx = 0; f.state = 'block'; return; }
    const dash = AR.dash.tapped(f, input); // left or right tapped twice (js/fighters/dash.js)
    if (dash) return AR.dash.start(f, dash);
    const dir = axis(input.held);
    f.vx = dir * f.stats.speed;
    if (input.pressed.jump) { f.state = 'takeoff'; f.squat = 0; return; }
    f.state = dir ? 'walk' : 'idle';
  }

  function inAir(f, input, world) {
    if (AR.actions.tryStart(f, input, world)) return; // air actions keep their momentum
    const s = f.stats;
    f.vx = AR.math.clamp(f.vx + axis(input.held) * s.airControl, -s.speed, s.speed);
    if (input.pressed.jump && f.airJumpsLeft > 0) {
      f.airJumpsLeft--;
      jump(f, 0.85);
    }
  }

  function block(f, input, world) {
    f.vx = 0;
    if (AR.actions.tryStart(f, input, world)) return;
    if (!input.held.block) f.state = 'idle';
  }

  function attack(f, input, world) {
    slowDown(f, 0.7);
    if (AR.actions.tryFollowUp(f, input, world)) { if (f.state === 'attack') f.vx = 0; return; }
    if (++f.attack.frame >= AR.moveLength(f.attack.move)) {
      f.attack = null;
      f.state = settle(f);
    }
  }

  function special(f, input, world) {
    const a = f.action;
    a.frame++;
    if (a.skill.update(f, a, world) || a.frame > MAX_SKILL_FRAMES) AR.actions.finish(f, world);
  }

  // A blocker still holding block stays in their block when blockstun ends, so
  // a follow-up hit on that very frame is blocked too (not let through).
  function stunned(f, input) {
    slowDown(f, 0.85);
    if (--f.stun > 0) return;
    f.state = f.state === 'blockstun' && f.grounded && input.held.block ? 'block' : settle(f);
  }

  // Knocked down: lies on the floor a moment, out of reach of every hit, then
  // gets up. While down it can choose how: jump to spring up quickly, or hold
  // away from the foe to roll back first (out of the foe's reach).
  const DOWN_FRAMES = 36;
  const WAKE = Object.freeze({ quick: 12, roll: 7, rollFrames: 24 }); // frames left after a quick rise; roll speed; roll length
  AR.DOWN = Object.freeze({ FRAMES: DOWN_FRAMES, WAKE });
  function lyingDown(f, input, world) {
    if (!f.woke && f.stun > WAKE.quick) {
      const away = Math.sign(f.x - world.opponent.x) || -f.facing;
      if (input.pressed.jump) {
        Object.assign(f, { woke: 'quick', stun: WAKE.quick });
        AR.inputBuffer.clear(f); // the press is spent getting up
      } else if (axis(input.held) === away) Object.assign(f, { woke: 'roll', vx: away * WAKE.roll, stun: Math.min(f.stun, WAKE.rollFrames) });
    }
    slowDown(f, f.woke === 'roll' ? 0.97 : 0.8);
    if (--f.stun <= 0) { f.state = settle(f); f.woke = null; }
  }

  // Its finisher (js/combat/finishers.js): the pose, then back to celebrating.
  function finishing(f) {
    f.vx = 0;
    if (++f.finish.frame >= AR.FINISH.length) Object.assign(f, { state: settle(f), cheer: 0 });
  }

  // Grab and throw (js/combat/throws.js): the thrower holds the foe up, and
  // holding back (away from the foe) means it will throw them behind it.
  function throwing(f, input) {
    f.vx = 0;
    f.hold.frame++;
    const dir = axis(input.held);
    if (dir) f.hold.back = dir === -f.facing;
  }
  // Held up in the thrower's arms, until thrown (or let go, if the thrower is hit).
  function held(f) {
    if (f.heldBy?.state === 'throwing') return AR.throws.place(f);
    f.heldBy = null;
    f.state = 'air';
  }

  function knockedOut(f) {
    slowDown(f, 0.9);
  }

  AR.FIGHTER_STATES = Object.freeze({
    idle: onGround, walk: onGround, takeoff: takeOff, dash: AR.dash.update, air: inAir, block, attack, special,
    hitstun: stunned, blockstun: stunned, down: lyingDown, throwing, held, finishing, ko: knockedOut,
  });

  // States in which a fighter automatically turns to face the opponent.
  AR.FACING_STATES = new Set(['idle', 'walk', 'block']);
  // States that turn into falling when the fighter walks off a platform.
  AR.FALL_STATES = new Set(['idle', 'walk', 'takeoff', 'block', 'dash']);
  AR.DROP = Object.freeze({ TAP: DROP_TAP, FRAMES: DROP_FRAMES });
  AR.TAKE_OFF = TAKE_OFF;
})(window.AR = window.AR || {});
