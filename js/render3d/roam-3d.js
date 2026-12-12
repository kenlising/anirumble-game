// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// First and third person: walking round the stage in 3D. The fight stays on
// its straight line (the rules are the 2D game's), but the line lies on the
// stage's land wherever the fighters are: stepping left or right turns it
// round the foe, and walking slides it along with the fighters (so the 2D
// walls never stop you: only the edge of the land does). The platforms are
// round: a high disc in the middle and a lower ring round it (AR.ROUND_PLATFORMS),
// so a line through their middle, whichever way it runs, crosses them just as
// the side-on game's three platforms lie (ring, disc, ring). They float: they
// don't move with each step you take, but glide slowly after the fight across
// the land, never needing to turn (and hold still while anyone stands on one).
// The rules get, each frame, the stretch of each platform the line crosses now
// (so you can jump onto one from any side).
// Shots and traps stay put on the land too, so stepping round the foe
// sidesteps them: one far enough off the line has missed ("DODGE!"). A
// homing shot turns to follow, so it can't be sidestepped.
// Only these walking-round modes (against the CPU) do this; the 2D game, 3D
// Rumble and online fights keep the fixed line.
// As plain maths (no Three.js), in game pixels:
//   land:  the stage's ground, x across (its middle at x = W/2), z depth
//   line:  the fight's line, its middle (line x = W/2) at land point `at`,
//          running along `angle` (0: along the land's x)
//   deck:  where the platforms float: their middle at land point `deck.at`
//   AR.createRoam() -> { angle, at: [x, z], deck: { at }, step(strafe, me, foe, shots), follow(match),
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
    dodge: 40,        // a shot this far off the line (game pixels) has missed
    drift: 0.015,     // the platforms close this share of the way to the fight each frame,
    glide: 2.5,       // moving at most this far (game pixels a frame)
  });
  AR.ROAM = ROAM;
  const STEPS = new Set(['idle', 'walk', 'air', 'takeoff', 'dash']); // states that can sidestep
  AR.ROAM_STATES = STEPS;
  const AWAY = 1e7; // where a platform the line misses is put (no one can reach it)

  // The round platforms, from the side-on ones (which are the same either side
  // of the middle): the middle one becomes a disc as wide, the two side ones a
  // ring reaching from the inner end of one to the outer end.
  const [SIDE, MIDDLE] = AR.config.PLATFORMS;
  AR.ROUND_PLATFORMS = Object.freeze({
    disc: Object.freeze({ r: (MIDDLE.x2 - MIDDLE.x1) / 2, y: MIDDLE.y }),
    ring: Object.freeze({ inner: W / 2 - SIDE.x2, outer: W / 2 - SIDE.x1, y: SIDE.y }),
  });
  const { disc: DISC, ring: RING } = AR.ROUND_PLATFORMS;
  const half = (radius, off) => (off < radius ? Math.sqrt(radius * radius - off * off) : null); // half a chord

  // A point on the line (s from its middle) as a land point.
  const onLand = (r, s) => [r.at[0] + Math.cos(r.angle) * s, r.at[1] + Math.sin(r.angle) * s];

  AR.createRoam = function () {
    const r = { angle: 0, at: [W / 2, 0], deck: { at: [W / 2, 0] } };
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

    // The platforms float slowly after the fight, towards the line's middle (being
    // round, they never need to turn). Not while anyone stands on one, so they
    // never slide from under them.
    r.drift = function (match) {
      if (match.fighters.some((f) => f.grounded && f.y <= TOP)) return;
      const { deck } = r;
      const [dx, dz] = [r.at[0] - deck.at[0], r.at[1] - deck.at[1]];
      const far = Math.hypot(dx, dz);
      if (far < 1e-6) return;
      const go = Math.min(far * ROAM.drift, ROAM.glide) / far;
      deck.at = [deck.at[0] + dx * go, deck.at[1] + dz * go];
    };

    // The rules' platforms (changed in place, so the battle keeps the same list
    // of three): the stretches of the line over the ring (one each side of the
    // disc, or one across if the line passes outside the disc's hole) and the disc.
    r.platforms = function (list) {
      const [ux, uz] = [Math.cos(r.angle), Math.sin(r.angle)];
      const [dx, dz] = [r.deck.at[0] - r.at[0], r.deck.at[1] - r.at[1]];
      const along = dx * ux + dz * uz;          // the platforms' middle, along the line from its middle
      const off = Math.abs(dz * ux - dx * uz);  // and how far off the line
      const put = (i, lo, hi, y) => Object.assign(list[i], lo === null ? { x1: AWAY, x2: AWAY, y } : { x1: W / 2 + along + lo, x2: W / 2 + along + hi, y });
      const [outer, inner, disc] = [half(RING.outer, off), half(RING.inner, off), half(DISC.r, off)];
      if (outer === null) { put(0, null, null, RING.y); put(2, null, null, RING.y); }
      else if (inner === null) { put(0, -outer, outer, RING.y); put(2, null, null, RING.y); }
      else { put(0, -outer, -inner, RING.y); put(2, inner, outer, RING.y); }
      if (disc === null) put(1, null, null, DISC.y);
      else put(1, -disc, disc, DISC.y);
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
    // and the platforms on the land (`deck`: shifted from the land's middle to where they float now).
    r.place = function () {
      const [ax, az] = r.at;
      const c = Math.cos(r.angle);
      const s = Math.sin(r.angle);
      // The line's middle (land `at`) comes to the arena's middle, its direction to +x.
      return { spin: r.angle, x: W / 2 - (ax * c + az * s), z: ax * s - az * c,
        deck: { spin: 0, x: r.deck.at[0] - W / 2, z: r.deck.at[1] } };
    };

    return r;
  };

  // The platforms for a walking-round fight: copies the roam can move (one per land platform).
  AR.roamPlatforms = () => AR.config.PLATFORMS.map((p) => ({ ...p }));
})(window.AR = window.AR || {});
