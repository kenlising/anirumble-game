// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Special moves of the Chinese zodiac animals, each from its zodiac legend:
// the Great Race that set the order of the years, the Jade Rabbit on the Moon,
// the Dragon's flaming pearl, Sagittarius the archer (the Horse), the Monkey
// King... (the rules for specials are in js/skills/specials.js). Added to
// AR.SPECIALS, so they work exactly like the originals: in fusions, ultimates,
// the CPU and the move lists.
(function (AR) {
  'use strict';

  const { skill, box, hitbox, melee, plant } = AR.specialKit;

  // Hits at regular frames: a fresh hitbox each time, so each can land.
  const every = (a, first, gap, count) => a.frame >= first && a.frame < first + gap * count && (a.frame - first) % gap === 0;

  const ZODIAC = {
    // Rat
    gnaw: skill({
      name: 'Great Race Dash', desc: 'Dash ahead like the Rat that won the Great Race, nipping 3 times.', cooldown: 200,
      pose: 'lunge', reach: [0, 200],
      update(f, a) {
        const nips = a.power > 1 ? 5 : 3;
        if (a.frame <= 10) f.vx = f.facing * 12; else plant(f);
        if (every(a, 8, 8, nips)) {
          a.hitbox = hitbox(box(10, 115, 80, 65), melee({ damage: 3 * a.power, knockback: 2, hitstun: 14, blockstun: 8, wear: 6 }));
        }
        return a.frame >= 8 + nips * 8 + 4;
      },
    }),

    // Ox: in both zodiacs, so the special is the Chinese Ox and the ultimate Taurus.
    bullRush: skill({
      name: 'Ploughing Charge', desc: 'Plough on like the hard-working Chinese Ox. Cannot be stopped.', cooldown: 300, pose: 'charge',
      reach: [80, 330],
      start(f, a) { a.armor = true; },
      update(f, a) {
        if (f.grounded) f.vx = f.facing * 11;
        a.hitbox ||= hitbox(box(0, 125, 90, 95), melee({ damage: 10 * a.power, knockback: 12, hitstun: 28, launch: 8 }));
        if (!a.hitbox.connected && a.frame < (a.power > 1 ? 40 : 28)) return false;
        plant(f);
        return true;
      },
    }),

    // Tiger
    clawSwipe: skill({
      name: 'Brave Claws', desc: 'Three fearless claw slashes, the last one launches.', cooldown: 220, pose: 'swipe',
      reach: [0, 160],
      update(f, a) {
        f.vx = a.frame < 24 ? f.facing * 3 : 0;
        const last = a.frame === 22;
        if (every(a, 6, 8, 3)) {
          a.hitbox = hitbox(box(15, 140, 90, 90), melee({ damage: (last ? 6 : 4) * a.power, knockback: last ? 8 : 3,
            hitstun: last ? 26 : 14, blockstun: 8, ...(last ? { launch: 9 } : {}) }));
        }
        if (a.frame === 28) a.hitbox = null;
        return a.frame >= 32;
      },
    }),

    // Rabbit
    thumpKick: skill({
      name: 'Moon Hop Kick', desc: 'Hop like the Jade Rabbit on the Moon and kick with both feet.', cooldown: 210, pose: 'kick',
      reach: [0, 170],
      start(f) { if (f.grounded) { f.vy = -7; f.grounded = false; } },
      update(f, a) {
        f.vx = a.frame < 14 ? f.facing * 7 : f.vx;
        if (a.frame === 6) {
          a.hitbox = hitbox(box(20, 105, 85, 70), melee({ damage: 9 * a.power, knockback: 16, hitstun: 26, launch: 6 }));
        }
        if (a.frame === 16) a.hitbox = null;
        if ((f.grounded && a.frame > 4) || a.frame >= 30) { plant(f); return true; }
        return false;
      },
    }),

    // Dragon
    // The Dragon chases its flaming pearl: a slow pearl that steers after the
    // foe, so it must be outrun, jumped or blocked. Three in an ultimate.
    fireball: skill({
      name: 'Flaming Pearl', desc: 'A slow flaming pearl that follows the foe. Three in an ultimate.', cooldown: 200,
      pose: 'breath', reach: [150, 700],
      update(f, a, world) {
        plant(f);
        if (a.frame === 10 || (a.power > 1 && (a.frame === 22 || a.frame === 34))) {
          world.spawn({ owner: f, kind: 'pearl', x: f.x + f.facing * 50, y: f.y - 128, vx: f.facing * 4.5,
            chase: world.opponent, speed: 4.5, steer: 0.025, w: 36, h: 36, life: 170,
            hit: { damage: 8 * a.power, knockback: 6, hitstun: 20, blockstun: 12, dir: f.facing } });
        }
        return a.frame >= (a.power > 1 ? 42 : 24);
      },
    }),

    // Horse: Sagittarius, the centaur archer. One arrow; a volley of three in an ultimate.
    archerArrow: skill({
      name: "Archer's Arrow", desc: 'Fire an arrow from the bow of Sagittarius. A volley in an ultimate.',
      cooldown: 160, pose: 'bow', reach: [180, 750],
      update(f, a, world) {
        plant(f);
        const volley = a.power > 1;
        const shots = volley ? [[10, -1.2], [16, 0], [22, 1.2]] : [[12, 0]]; // [frame, rise]
        for (const [frame, rise] of shots) {
          if (a.frame !== frame) continue;
          world.spawn({ owner: f, kind: 'arrow', x: f.x + f.facing * 55, y: f.y - 118, vx: f.facing * 16, vy: rise,
            w: 40, h: 10, life: 70,
            hit: { damage: 8 * a.power, knockback: 4, hitstun: 18, blockstun: 8, dir: f.facing } });
        }
        return a.frame >= (volley ? 30 : 22);
      },
    }),

    // Goat: in both zodiacs, so the special is the Chinese Goat (who crossed
    // the Great Race river on a raft) and the ultimate Capricorn. A leap up
    // and a horns-first dive down that breaks blocks (the Ox charges along
    // the ground; the Goat comes from above).
    headbutt: skill({
      name: 'Raft Leap', breaksBlock: true, desc: 'Leap off the Great Race raft and dive down horns-first.',
      cooldown: 240, pose: 'dive', reach: [90, 300],
      start(f) {
        if (f.grounded) { f.vy = -14; f.grounded = false; }
        f.vx = f.facing * 5;
      },
      update(f, a, world) {
        if (f.vy > 0 && !f.grounded) { // coming down: dive at the foe
          f.vx = f.facing * 9;
          f.vy += 0.6;
          if (!a.hitbox) {
            a.hitbox = hitbox(box(0, 150, 100, 130), melee({ damage: 10 * a.power, knockback: 9, hitstun: 24, launch: 6, breaker: true }));
          }
        }
        if (f.grounded && a.frame > 4) {
          if (a.hitbox) world.shake(3);
          a.hitbox = null;
          plant(f);
          return true;
        }
        return a.frame >= 70;
      },
    }),

    // Monkey
    bananaPeel: skill({
      name: "Monkey King's Peel", desc: 'A Monkey King trick: a banana peel that trips whoever steps on it.',
      cooldown: 240, pose: 'throw', reach: [120, 420],
      update(f, a, world) {
        plant(f);
        if (a.frame === 8) {
          for (const speed of a.power > 1 ? [4, 6, 8] : [6]) {
            world.spawn({ owner: f, kind: 'peel', x: f.x + f.facing * 40, y: f.y - 110, vx: f.facing * speed, vy: -6,
              gravity: 0.5, w: 34, h: 14, life: 420, rests: true,
              hit: { damage: 5 * a.power, knockback: 2, hitstun: 40, blockstun: 6, launch: 7, dir: f.facing } });
          }
        }
        return a.frame >= 20;
      },
    }),

    // Dog
    bark: skill({
      name: 'Guard Dog Bark', desc: "The loyal guard dog's bark: blasts the foe back and stuns them.", cooldown: 230,
      pose: 'bark', reach: [0, 220],
      update(f, a) {
        plant(f);
        if (a.frame === 8) {
          a.hitbox = hitbox(box(20, 165, 170 * (a.power > 1 ? 1.3 : 1), 135),
            melee({ damage: 7 * a.power, knockback: 14, hitstun: 36, blockstun: 16 }));
        }
        if (a.frame === 14) a.hitbox = null;
        return a.frame >= 26;
      },
      draw(ctx, f, a) {
        if (a.frame < 8 || a.frame > 20) return; // sound waves
        ctx.strokeStyle = 'rgba(255, 233, 168, 0.8)';
        ctx.lineWidth = 4;
        for (let i = 1; i <= 3; i++) {
          const r = (a.frame - 6) * 6 + i * 22;
          ctx.beginPath();
          ctx.arc(f.x + f.facing * 40, f.y - 128, r, f.facing > 0 ? -0.6 : Math.PI - 0.6, f.facing > 0 ? 0.6 : Math.PI + 0.6);
          ctx.stroke();
        }
      },
    }),
  };

  AR.SPECIALS = Object.freeze({ ...AR.SPECIALS, ...ZODIAC });
})(window.AR = window.AR || {});
