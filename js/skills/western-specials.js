// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Special moves of the Western zodiac animals, each from its star sign: the
// fiery Ram of Aries, the Gemini twins, Libra (an air sign), the two fish of
// Pisces... (the rules for specials are in js/skills/specials.js). Added to
// AR.SPECIALS, so they work exactly like the originals: in fusions, ultimates,
// the CPU and the move lists.
(function (AR) {
  'use strict';

  const { skill, box, hitbox, melee, plant } = AR.specialKit;
  const { GROUND_Y, WIDTH } = AR.config;
  const BEAM_COLORS = ['#ff8fb1', '#ffd23c', '#8fd3ff'];
  const CLAMP_GUARD = [3, 36]; // frames the Crab's pincers are up, ready to catch

  // The Parrot's own squawk: two blasts, one high and one low. Mimic uses it
  // when there is nothing to copy (a Parrot facing another Mimic).
  const TWIN_SQUAWK = skill({
    name: 'Twin Squawk', desc: 'Squawk twice: one blast high, one low.', cooldown: 170, pose: 'bark', reach: [150, 600],
    update(f, a, world) {
      plant(f);
      const shots = a.power > 1 ? [8, 14, 20, 26] : [8, 16];
      const n = shots.indexOf(a.frame);
      if (n >= 0) {
        world.spawn({ owner: f, kind: 'squawk', x: f.x + f.facing * 50, y: f.y - (n % 2 ? 70 : 128), vx: f.facing * 11,
          w: 34, h: 34, life: 80,
          hit: { damage: 6 * a.power, knockback: 4, hitstun: 16, blockstun: 8, dir: f.facing } });
      }
      return a.frame >= shots[shots.length - 1] + 8;
    },
  });

  // The special a Parrot copies from this foe: its body's special (or its
  // other one, or the squawk, if that is a Mimic too).
  const copyFrom = (foe) => [foe?.skills?.special1, foe?.skills?.special2]
    .map((id) => AR.SPECIALS[id]).find((s) => s && s !== AR.SPECIALS.mimic) || TWIN_SQUAWK;
  const STAMPEDE = [2, 12, 22]; // frames a sheep sets off in the Ram's ultimate

  const WESTERN = {
    // Ram (Aries): in an ultimate, a flock of sheep stampedes along the floor too.
    hornUppercut: skill({
      name: 'Aries Uppercut', desc: 'Leap up horns-first like Aries. Sheep stampede in an ultimate.', cooldown: 210,
      pose: 'uppercut',
      reach: [0, 140],
      start(f, a) {
        if (f.grounded) { f.vy = -13 * (a.power > 1 ? 1.15 : 1); f.grounded = false; }
        f.vx = f.facing * 3;
      },
      update(f, a, world) {
        if (a.frame === 2) {
          a.hitbox = hitbox(box(0, 200, 80, 140), melee({ damage: 9 * a.power, knockback: 6, hitstun: 26, launch: 13 }));
        }
        if (a.power > 1 && STAMPEDE.includes(a.frame)) {
          if (a.frame === STAMPEDE[0]) a.from = { x: f.x, facing: f.facing }; // the flock runs from where the leap began
          const { x, facing } = a.from;
          world.spawn({ owner: f, kind: 'sheep', x: x - facing * 40, y: GROUND_Y - 24, vx: facing * 10,
            w: 56, h: 48, life: 140, groundOnly: true,
            hit: { damage: 1.5 * a.power, knockback: 8, hitstun: 8, blockstun: 6, dir: facing } });
        }
        if (a.frame === 16) a.hitbox = null;
        if ((f.grounded && a.frame > 4) || a.frame >= 50) { plant(f); return true; }
        return false;
      },
    }),

    // Parrot (Gemini, the twins): copies the foe's own special move, at the
    // Parrot's power (so in an ultimate it's a powered-up copy).
    mimic: skill({
      name: 'Gemini Mimic', desc: "Copy the foe's own special, like a Gemini twin.", cooldown: 160, pose: 'bark',
      reach: [0, 600],
      reachAgainst: (foe) => copyFrom(foe).reach, // the CPU uses it at the copied move's range
      start(f, a, world) {
        a.copy = copyFrom(world.opponent);
        a.pose = a.copy.pose;
        a.copy.start?.(f, a, world);
      },
      update: (f, a, world) => a.copy.update(f, a, world),
      draw: (ctx, f, a) => a.copy?.draw?.(ctx, f, a),
    }),

    // Crab (Cancer, the Moon's crab in its shell): a counter. The pincers go
    // up; a close attack that lands on them is caught and the Crab squeezes
    // back, and shots just bounce off. If nothing comes, a quick pinch.
    clawClamp: skill({
      name: 'Cancer Clamp', desc: 'Raise the pincers of Cancer: catch an attack and squeeze back.', cooldown: 220,
      pose: 'pincers', reach: [0, 160],
      update(f, a) {
        plant(f);
        if (a.caught) {
          a.caught++;
          if (a.caught === 3) {
            a.hitbox = hitbox(box(0, 170, 130, 150), melee({ damage: 11 * a.power, knockback: 8, hitstun: 30, launch: 12 }));
          }
          if (a.caught === 12) a.hitbox = null;
          return a.caught >= 24;
        }
        a.guarding = a.frame >= CLAMP_GUARD[0] && a.frame < CLAMP_GUARD[1];
        if (a.frame === CLAMP_GUARD[1]) a.hitbox = hitbox(box(10, 140, 90, 80), melee({ damage: 6 * a.power, knockback: 5, hitstun: 18 }));
        if (a.frame === CLAMP_GUARD[1] + 6) a.hitbox = null;
        return a.frame >= CLAMP_GUARD[1] + 14;
      },
      // A hit landed on the raised pincers (see js/combat/resolve.js).
      counter(f, a, att, hit) {
        a.guarding = false;
        if (hit.melee || hit.name) a.caught = 1; // close enough to squeeze back
        return 'counter';
      },
    }),

    // Unicorn (Virgo)
    hornBeam: skill({
      name: 'Starlight Beam', desc: "Shine Virgo's brightest star from the horn in a long beam.", cooldown: 200, pose: 'breath',
      reach: [120, 380],
      update(f, a) {
        plant(f);
        if (a.frame === 10) {
          a.hitbox = hitbox(box(30, 150, 340 * (a.power > 1 ? 1.3 : 1), 24),
            melee({ damage: 9 * a.power, knockback: 7, hitstun: 22, blockstun: 12 }));
        }
        if (a.frame === 18) a.hitbox = null;
        return a.frame >= 26;
      },
      draw(ctx, f, a) {
        if (a.frame < 10 || a.frame >= 18) return;
        const length = 340 * (a.power > 1 ? 1.3 : 1);
        const x = f.facing > 0 ? f.x + 30 : f.x - 30 - length;
        BEAM_COLORS.forEach((color, i) => {
          ctx.fillStyle = color;
          ctx.fillRect(x, f.y - 150 + i * 8, length, 8);
        });
      },
    }),

    // Wolf (Libra): spirit wolves run in from both edges of the arena, like the
    // two pans of the scales. flank: the one from behind hits a foe's back, so
    // blocking the Wolf doesn't stop it. They run along the floor: a jump clears them.
    packHowl: skill({
      name: 'Libra Pack Howl', desc: 'Howl in spirit wolves from both sides, like the two scales.', cooldown: 320,
      pose: 'bark', reach: [150, 900], flank: true,
      update(f, a, world) {
        plant(f);
        if ((a.power > 1 ? [10, 28] : [10]).includes(a.frame)) {
          for (const dir of [1, -1]) {
            world.spawn({ owner: f, kind: 'spiritWolf', x: dir > 0 ? -60 : WIDTH + 60, y: GROUND_Y - 26, vx: dir * 10,
              w: 64, h: 44, life: 160, groundOnly: true,
              hit: { damage: 4 * a.power, knockback: 7, hitstun: 20, blockstun: 10, dir } });
          }
        }
        return a.frame >= (a.power > 1 ? 42 : 24);
      },
    }),

    // Scorpion (Scorpio)
    tailSting: skill({
      name: 'Scorpio Sting', desc: 'Strike over your head with the sting of Scorpio. Poisons.', cooldown: 200, pose: 'sting',
      reach: [60, 210],
      update(f, a) {
        plant(f);
        if (a.frame === 10) {
          a.hitbox = hitbox(box(40, 170, 130, 90), melee({ damage: 6 * a.power, knockback: 5, hitstun: 22,
            onHit: (att, def) => AR.status.poison(def, 14 * a.power, 180) }));
        }
        if (a.frame === 18) a.hitbox = null;
        return a.frame >= 28;
      },
    }),

    // Dolphin (Aquarius): a wave that rolls along the floor.
    tidalWave: skill({
      name: "Water Bearer's Wave", desc: 'Pour a wave along the floor like Aquarius, the water bearer.', cooldown: 150,
      pose: 'charge', reach: [100, 550],
      update(f, a, world) {
        plant(f);
        if (a.frame === 10) {
          const size = a.power > 1 ? 1.4 : 1;
          world.spawn({ owner: f, kind: 'wave', x: f.x + f.facing * 50, y: GROUND_Y - 25 * size, vx: f.facing * 7,
            w: 60 * size, h: 50 * size, life: 80,
            hit: { damage: 9 * a.power, knockback: 6, hitstun: 24, blockstun: 12, launch: 8, dir: f.facing } });
        }
        return a.frame >= 24;
      },
    }),

    // Fish (Pisces): the two fish of Pisces swim apart, tied together: one
    // bubble drifts forward, the other swims backward, turns and follows it
    // (two of each in an ultimate).
    bubbleBurst: skill({
      name: 'Twin Fish Bubbles', desc: 'Two bubbles swim apart like the fish of Pisces, then meet.', cooldown: 200,
      pose: 'throw', reach: [100, 500],
      update(f, a, world) {
        plant(f);
        if (a.frame === 8) {
          const bubbles = a.power > 1 ? [[128, 4.5, 1], [80, 3.5, 1], [128, 4.5, -1], [80, 3.5, -1]] : [[128, 4.5, 1], [80, 3.5, -1]];
          for (const [height, speed, way] of bubbles) {
            // The backward fish slows, turns round and swims forward (ax pulls it forward).
            const back = way < 0;
            world.spawn({ owner: f, kind: 'bubble', x: f.x + f.facing * way * 45, y: f.y - height,
              vx: f.facing * (back ? -2.5 : speed), ax: back ? f.facing * 0.12 : 0, maxSpeed: speed, vy: -0.2,
              w: 36, h: 36, life: back ? 160 : 110,
              hit: { damage: 5 * a.power, knockback: 5, hitstun: 20, blockstun: 10, dir: f.facing } });
          }
        }
        return a.frame >= 22;
      },
    }),
  };

  AR.SPECIALS = Object.freeze({ ...AR.SPECIALS, ...WESTERN });
})(window.AR = window.AR || {});
