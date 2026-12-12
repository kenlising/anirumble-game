// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// First and third person: walking round the stage in 3D. The fight stays on
// its straight line (the rules are the 2D game's), but the line lies on the
// stage's land wherever the fighters are: stepping left or right turns it
// round the foe, and walking slides it along with the fighters (so the 2D
// walls never stop you: only the edge of the land does). The platforms float:
// they don't move with each step you take, but drift slowly after the fight
// across the land, turning to line up with it again (and hold still while
// anyone stands on one). The rules get, each frame, the stretch of each
// platform the line crosses now (so you can jump onto one from any side).
// Shots and traps stay put on the land too, so stepping round the foe
// sidesteps them: one far enough off the line has missed ("DODGE!"). A
// homing shot turns to follow, so it can't be sidestepped.
// Only these walking-round modes (against the CPU) do this; the 2D game, 3D
// Rumble and online fights keep the fixed line.
// As plain maths (no Three.js), in game pixels:
//   land:  the stage's ground, x across (its middle at x = W/2), z depth
//   line:  the fight's line, its middle (line x = W/2) at land point `at`,
//          running along `angle` (0: along the land's x)
//   deck:  where the platforms float: their layout's middle (x = W/2) at land
//          point `deck.at`, turned by `deck.angle`
//   AR.createRoam() -> { angle, at: [x, z], deck: { angle, at }, step(strafe, me, foe, shots), follow(match),
//                        drift(match), platforms(list), frame(match, strafe, foeStrafe), landOf(x), place(), takeShift() }
(function (AR) {
  'use strict';

  const { WIDTH: W } = AR.config;
  const ROAM = Object.freeze({
    most: 0.045,      // the most it swings round in a frame (radians), close up
    near: 90,         // closer than this to the foe, it turns as if this far
    wander: 450,      // how far the line's middle may go from the land's middle
    speed: 0.9,       // sidestepping speed, a share of walking speed
    clear: 1100,      // the land is kept clear of scenery this far from its middle
    depth: 150,       // a platform's depth across the land (as drawn: js/render3d/platforms-3d.js)
    dodge: 40,        // a shot this far off the line (game pixels) has missed
    drift: 0.015,     // the platforms close this share of the way to the fight each frame,
    glide: 2.5,       // moving at most this far (game pixels a frame)
    swivel: 0.008,    // and turning at most this much (radians a frame)
  });
  AR.ROAM = ROAM;
  const STEPS = new Set(['idle', 'walk', 'air', 'takeoff', 'dash']); // states that can sidestep
  AR.ROAM_STATES = STEPS;
  const AWAY = 1e7; // where a platform the line misses is put (no one can reach it)

  // A point on the line (s from its middle) as a land point.
  const onLand = (r, s) => [r.at[0] + Math.cos(r.angle) * s, r.at[1] + Math.sin(r.angle) * s];

  // Where (s from the line's middle) the line crosses the strip lo..hi along one land axis:
  // `start` is the line's middle on that axis and `dir` how fast it moves along it.
  function slab(start, dir, lo, hi) {
    if (Math.abs(dir) < 1e-9) return start >= lo && start <= hi ? [-Infinity, Infinity] : null;
    const [a, b] = [(lo - start) / dir, (hi - start) / dir];
    return [Math.min(a, b), Math.max(a, b)];
  }

  AR.createRoam = function () {
    const r = { angle: 0, at: [W / 2, 0], deck: { angle: 0, at: [W / 2, 0] } };
    const TOP = Math.max(...AR.config.PLATFORMS.map((p) => p.y)); // standing this high or higher: on a platform
    let shifted = 0; // how far the fighters were slid along the line since the picture last asked

    // Keep the line's middle within `wander` of the land's middle, moving it as little as possible.
    function keepNear() {
      const dx = r.at[0] - W / 2;
      const dz = r.at[1];
      const off = Math.hypot(dx, dz);
      if (off > ROAM.wander) r.at = [W / 2 + (dx * ROAM.wander) / off, (dz * ROAM.wander) / off];
    }

    // One frame of sidestepping (strafe -1 left, 1 right, as `me` sees it):
    // `me` circles `foe`, who stays where they are on the land. Shots (the
    // battle's projectiles, changed in place) stay put on the land too, each
    // keeping how far off the line it now is (p.off); one too far off has
    // missed. Returns the shots that missed `me`: dodged.
    r.step = function (strafe, me, foe, shots = []) {
      if (!strafe) return [];
      const sf = foe.x - W / 2;
      const gap = Math.max(Math.abs(me.x - foe.x), ROAM.near);
      const pivot = onLand(r, sf);
      const swing = AR.math.clamp((me.stats.speed * ROAM.speed) / gap, 0, ROAM.most);
      const lying = shots.filter((p) => !p.chase); // a homing shot turns to follow
      const was = lying.map((p) => landOfShot(p));
      r.angle -= strafe * swing;
      r.at = [pivot[0] - Math.cos(r.angle) * sf, pivot[1] - Math.sin(r.angle) * sf];
      keepNear();
      const [ux, uz] = [Math.cos(r.angle), Math.sin(r.angle)];
      return lying.filter((p, i) => {
        const [dx, dz] = [was[i][0] - r.at[0], was[i][1] - r.at[1]];
        p.x = W / 2 + dx * ux + dz * uz; // its place along the turned line
        p.off = dz * ux - dx * uz;       // and how far off it
        if (Math.abs(p.off) < ROAM.dodge) return false;
        p.dead = true;
        return p.owner !== me;
      });
    };

    // Where a shot is on the land: its place on the line, and off it by p.off (to the line's left).
    function landOfShot(p) {
      const [x, z] = onLand(r, p.x - W / 2);
      const off = p.off || 0;
      return [x - Math.sin(r.angle) * off, z + Math.cos(r.angle) * off];
    }

    // Slides the line along itself so the fighters stay in its middle (as far
    // as the land allows), moving them, their projectiles and sparks back by as
    // much: on the land nothing moves, but the walls stay out of reach.
    r.follow = function (match) {
      const [a, b] = match.fighters;
      const want = (a.x + b.x) / 2 - W / 2; // how far along to move the line's middle
      if (!want) return 0;
      // How far it can go along its own direction and stay on the land: |at + u t - mid| <= wander.
      const [ux, uz] = [Math.cos(r.angle), Math.sin(r.angle)];
      const [px, pz] = [r.at[0] - W / 2, r.at[1]];
      const half = px * ux + pz * uz;
      const room = half * half - (px * px + pz * pz - ROAM.wander ** 2);
      if (room < 0) return 0;
      const t = AR.math.clamp(want, -half - Math.sqrt(room), -half + Math.sqrt(room));
      if (!t) return 0;
      r.at = [r.at[0] + ux * t, r.at[1] + uz * t];
      for (const f of match.fighters) f.x -= t;
      for (const p of match.battle.projectiles) p.x -= t;
      match.battle.effects.shift?.(-t);
      shifted += t;
      return t;
    };

    // The platforms float slowly after the fight: towards the line's middle, and
    // turning to lie along it (the shorter way: the layout is the same turned half
    // round). Not while anyone stands on one, so it never slides from under them.
    r.drift = function (match) {
      if (match.fighters.some((f) => f.grounded && f.y <= TOP)) return;
      const { deck } = r;
      const half = r.angle - deck.angle;
      const turn = half - Math.PI * Math.round(half / Math.PI);
      deck.angle += AR.math.clamp(turn * ROAM.drift, -ROAM.swivel, ROAM.swivel);
      const [dx, dz] = [r.at[0] - deck.at[0], r.at[1] - deck.at[1]];
      const far = Math.hypot(dx, dz);
      if (far < 1e-6) return;
      const go = Math.min(far * ROAM.drift, ROAM.glide) / far;
      deck.at = [deck.at[0] + dx * go, deck.at[1] + dz * go];
    };

    // The rules' platforms (changed in place, so the battle keeps the same list):
    // each platform as the stretch of the line over it now, or out of reach.
    // The line is worked out in the platforms' own layout (where they float).
    r.platforms = function (list, land = AR.config.PLATFORMS) {
      const { deck } = r;
      const [c, s] = [Math.cos(deck.angle), Math.sin(deck.angle)];
      const [rx, rz] = [r.at[0] - deck.at[0], r.at[1] - deck.at[1]];
      const mid = [W / 2 + rx * c + rz * s, rz * c - rx * s]; // the line's middle, in the layout
      const [ux, uz] = [Math.cos(r.angle - deck.angle), Math.sin(r.angle - deck.angle)];
      land.forEach((p, i) => {
        const across = slab(mid[0], ux, p.x1, p.x2);
        const deep = slab(mid[1], uz, -ROAM.depth / 2, ROAM.depth / 2);
        const [lo, hi] = across && deep ? [Math.max(across[0], deep[0]), Math.min(across[1], deep[1])] : [1, 0];
        Object.assign(list[i], hi > lo ? { x1: W / 2 + lo, x2: W / 2 + hi, y: p.y } : { x1: AWAY, x2: AWAY, y: p.y });
      });
      return list;
    };

    // One fight frame, before the rules run: player 1 sidesteps (strafe), and
    // the CPU too (foeStrafe), each if it can, dodging shots; then slide the
    // line along with the fighters, let the platforms drift, and lay them under it.
    r.frame = function (match, strafe, foeStrafe = 0) {
      const [me, foe] = match.fighters;
      const { effects } = match.battle;
      const sidestep = (s, who, other) => {
        if (!s || match.phase !== 'fight' || !STEPS.has(who.state)) return;
        if (r.step(s, who, other, match.battle.projectiles).length) effects.label?.(who.x, who.y - who.h - 30, 'DODGE!', { color: '#7dffb0' });
      };
      sidestep(strafe, me, foe);
      sidestep(foeStrafe, foe, me);
      r.follow(match);
      r.drift(match);
      r.platforms(match.battle.platforms);
    };

    // Where a fighter at line x stands on the land.
    r.landOf = (x) => onLand(r, x - W / 2);

    // How far the fighters were slid along the line since this was last asked
    // (the camera moves by as much, so the picture doesn't jump): then 0.
    r.takeShift = () => { const s = shifted; shifted = 0; return s; };

    // How to place the land under the line, for Three.js: spin it by
    // `spin` (radians) about the up axis, then shift it by [x, z] (game pixels);
    // and the platforms on the land the same way (`deck`: where they float now).
    r.place = function () {
      const [ax, az] = r.at;
      const c = Math.cos(r.angle);
      const s = Math.sin(r.angle);
      const [dc, ds] = [Math.cos(r.deck.angle), Math.sin(r.deck.angle)];
      // The line's middle (land `at`) comes to the arena's middle, its direction to +x;
      // the platforms' layout middle (x = W/2) to deck.at, turned by deck.angle.
      return { spin: r.angle, x: W / 2 - (ax * c + az * s), z: ax * s - az * c,
        deck: { spin: -r.deck.angle, x: r.deck.at[0] - (W / 2) * dc, z: r.deck.at[1] - (W / 2) * ds } };
    };

    return r;
  };

  // The platforms for a walking-round fight: copies the roam can move (one per land platform).
  AR.roamPlatforms = () => AR.config.PLATFORMS.map((p) => ({ ...p }));
})(window.AR = window.AR || {});
