// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Special moves of the Chinese zodiac animals (the rules for specials are in
// js/skills/specials.js). Added to AR.SPECIALS, so they work exactly like the
// originals: in fusions, ultimates, the CPU and the move lists.
(function (AR) {
  'use strict';

  const { skill, box, hitbox, melee, plant } = AR.specialKit;

  // Hits at regular frames: a fresh hitbox each time, so each can land.
  const every = (a, first, gap, count) => a.frame >= first && a.frame < first + gap * count && (a.frame - first) % gap === 0;

  const ZODIAC = {
    // Rat
    gnaw: skill({
      name: 'Gnaw', desc: 'Scurry in and nip three times. Wears guards down fast.', cooldown: 200, pose: 'lunge', reach: [0, 200],
      update(f, a) {
        const nips = a.power > 1 ? 5 : 3;
        if (a.frame <= 10) f.vx = f.facing * 12; else plant(f);
        if (every(a, 8, 8, nips)) {
          a.hitbox = hitbox(box(10, 115, 80, 65), melee({ damage: 3 * a.power, knockback: 2, hitstun: 14, blockstun: 8, wear: 6 }));
        }
        return a.frame >= 8 + nips * 8 + 4;
      },
    }),

    // Ox
    bullRush: skill({
      name: 'Bull Rush', desc: 'Charge horns-first. Cannot be stopped.', cooldown: 300, pose: 'charge', reach: [80, 330],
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
      name: 'Claw Swipe', desc: 'Three fast claw slashes. The last one launches.', cooldown: 220, pose: 'swipe', reach: [0, 160],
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
      name: 'Thump Kick', desc: 'Hop and kick with both feet, sending the foe flying.', cooldown: 210, pose: 'kick', reach: [0, 170],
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
    fireball: skill({
      name: 'Fireball', desc: 'Breathe a big fireball. Three in an ultimate.', cooldown: 120, pose: 'breath', reach: [220, 750],
      update(f, a, world) {
        plant(f);
        if (a.frame === 10 || (a.power > 1 && (a.frame === 18 || a.frame === 26))) {
          world.spawn({ owner: f, kind: 'fire', x: f.x + f.facing * 50, y: f.y - 128, vx: f.facing * 12,
            w: 40, h: 30, life: 90,
            hit: { damage: 11 * a.power, knockback: 6, hitstun: 20, blockstun: 12, dir: f.facing } });
        }
        return a.frame >= (a.power > 1 ? 34 : 24);
      },
    }),

    // Horse
    buck: skill({
      name: 'Buck', desc: 'Kick hard in front, then behind you. Hits both sides.', cooldown: 240, pose: 'buck', reach: [0, 150],
      update(f, a) {
        plant(f);
        if (a.frame === 6) {
          a.hitbox = hitbox(box(15, 105, 95, 75), melee({ damage: 10 * a.power, knockback: 10, hitstun: 24, launch: 7 }));
        }
        if (a.frame === 16) {
          a.hitbox = hitbox(box(-110, 105, 100, 75), melee({ damage: 7 * a.power, knockback: 10, hitstun: 24, launch: 7, dir: -f.facing }));
        }
        if (a.frame === 24) a.hitbox = null;
        return a.frame >= 28;
      },
    }),

    // Goat
    headbutt: skill({
      name: 'Headbutt', breaksBlock: true, desc: 'Lower your horns and ram the foe.', cooldown: 240, pose: 'charge', reach: [60, 220],
      update(f, a) {
        if (a.frame <= 14) f.vx = f.facing * 10; else plant(f);
        if (a.frame === 4) {
          a.hitbox = hitbox(box(10, 155, 85, 75), melee({ damage: 7 * a.power, knockback: 9, hitstun: 24, launch: 5, breaker: true }));
        }
        if (a.frame === 15) a.hitbox = null;
        return a.frame >= 22;
      },
    }),

    // Monkey
    bananaPeel: skill({
      name: 'Banana Peel', desc: 'Toss a banana peel. Whoever steps on it slips over.', cooldown: 240, pose: 'throw', reach: [120, 420],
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
      name: 'Bark', desc: 'A loud bark that blasts the foe back and stuns them.', cooldown: 230, pose: 'bark', reach: [0, 220],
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
