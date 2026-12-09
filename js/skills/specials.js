// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Special moves. Each animal brings one; a hybrid can use both (R/T keys).
// A special runs as the fighter's 'special' state:
//   start(f, a, world)   - once, when it begins
//   update(f, a, world)  - every frame (a.frame counts up); return true when done
//   draw(ctx, f, a)      - optional extra visuals (the frog's tongue)
// reach: [min, max] distance to the target where the move works best (used by the CPU).
// breaksBlock: a grab. Its hits carry breaker: true, which tears a blocking foe out of
// their guard and throws them up (js/combat/hits.js).
// a.power is 1 normally and higher inside an ultimate: bigger, stronger, more.
// world gives: opponent, spawn(projectile), shake(amount).
(function (AR) {
  'use strict';

  const { GROUND_Y } = AR.config;
  const skill = (s) => Object.freeze(s);
  const box = (x, y, w, h) => ({ x, y, w, h });
  const hitbox = (b, hit) => ({ box: b, hit, connected: false });
  const melee = (hit) => ({ knockback: 6, hitstun: 20, blockstun: 12, melee: true, ...hit });
  const plant = (f) => { if (f.grounded) f.vx = 0; };
  // Shared with js/skills/zodiac-specials.js.
  AR.specialKit = Object.freeze({ skill, box, hitbox, melee, plant });
  // Quill directions (cos, sin of angles from -0.45 to 0.45 radians), written
  // out so every browser computes exactly the same thing (needed for online play).
  const QUILL_FAN = Object.freeze({
    normal: [[0.9004, -0.435], [0.9748, -0.2231], [1, 0], [0.9748, 0.2231], [0.9004, 0.435]],
    ultimate: [[0.9004, -0.435], [0.9553, -0.2955], [0.9888, -0.1494], [1, 0], [0.9888, 0.1494],
      [0.9553, 0.2955], [0.9004, 0.435]],
  });
  const EGG_LIFT = 9;
  const EGG_GRAVITY = 0.45;
  // Frames an egg takes to come down `drop` pixels below where it was thrown.
  const EGG_FLIGHT = (drop) => (EGG_LIFT + Math.sqrt(EGG_LIFT ** 2 + 2 * EGG_GRAVITY * Math.max(0, drop))) / EGG_GRAVITY;

  AR.SPECIALS = Object.freeze({
    mudSlam: skill({
      name: 'Mud Slam', desc: 'Leap and crash down, sending shockwaves both ways.', cooldown: 240, pose: 'dive', reach: [60, 260],
      start(f) {
        f.vx = 0;
        if (f.grounded) { f.vy = -15; f.grounded = false; }
      },
      update(f, a, world) {
        if (!a.data.diving) {
          if (f.vy >= 0 || a.frame > 30) a.data.diving = true;
          return false;
        }
        if (!f.grounded) {
          f.vx = 0;
          f.vy = 22;
          a.hitbox ||= hitbox(box(-45, 70, 90, 70), melee({ damage: 8 * a.power, launch: 6 }));
          return false;
        }
        a.hitbox = null;
        const size = a.power;
        for (const dir of [-1, 1]) {
          world.spawn({ owner: f, kind: 'shock', x: f.x + dir * 50, y: GROUND_Y - 20 * size, vx: dir * 9,
            w: 50 * size, h: 40 * size, life: 45,
            hit: { damage: 9 * a.power, knockback: 6, hitstun: 24, blockstun: 12, launch: 9, dir } });
        }
        world.shake(10 * size);
        return true;
      },
    }),

    eggToss: skill({
      name: 'Egg Toss', desc: 'Lob an arcing egg. Three in an ultimate.', cooldown: 100, pose: 'throw', reach: [200, 650],
      update(f, a, world) {
        plant(f);
        if (a.frame === 8) {
          // Aimed lob: lands where the foe stands now. An ultimate's three eggs
          // land short of, on and past that spot.
          const x = f.x + f.facing * 40;
          const y = f.y - 120;
          const foe = world.opponent;
          const t = EGG_FLIGHT(foe.y - foe.h / 2 - y);
          const ahead = Math.max(0, (foe.x - x) * f.facing);
          const count = a.power > 1 ? 3 : 1;
          for (let i = 0; i < count; i++) {
            const spread = count > 1 ? 0.75 + i * 0.25 : 1;
            world.spawn({ owner: f, kind: 'egg', x, y,
              vx: f.facing * AR.math.clamp((ahead * spread) / t, 3, 14), vy: -EGG_LIFT, gravity: EGG_GRAVITY, w: 22, h: 28, life: 180,
              hit: { damage: 12 * a.power, knockback: 4, hitstun: 18, blockstun: 10, dir: f.facing } });
          }
        }
        return a.frame >= 20;
      },
    }),

    pounce: skill({
      name: 'Pounce', breaksBlock: true, desc: 'Leap forward claws-first.', cooldown: 240, pose: 'lunge', reach: [120, 280],
      start(f) { f.vy = -8; f.grounded = false; },
      update(f, a) {
        f.vx = f.facing * 13;
        a.hitbox ||= hitbox(box(-10, 130, 95, 100), melee({ damage: 9 * a.power, knockback: 10, hitstun: 26, launch: 7, breaker: true }));
        if (f.grounded && a.frame > 2) { f.vx = 0; return true; }
        return false;
      },
    }),

    shellSpin: skill({
      name: 'Shell Spin', desc: 'Spin forward hitting repeatedly. Cannot be stopped.', cooldown: 420, pose: 'spin', reach: [0, 170],
      start(f, a) { a.armor = true; },
      update(f, a) {
        if (f.grounded) f.vx = f.facing * 8;
        if (a.frame % 12 === 1) {
          a.hitbox = hitbox(box(-45, 115, 100, 105), melee({ damage: 3 * a.power, knockback: 3, hitstun: 14, blockstun: 8, wear: 3 }));
        }
        if (a.frame < (a.power > 1 ? 56 : 48)) return false;
        f.vx = 0;
        return true;
      },
    }),

    venomSpit: skill({
      name: 'Venom Spit', desc: 'Fast spit that poisons.', cooldown: 150, pose: 'throw', reach: [180, 700],
      update(f, a, world) {
        plant(f);
        if (a.frame === 6 || (a.power > 1 && a.frame === 14)) {
          world.spawn({ owner: f, kind: 'venom', x: f.x + f.facing * 45, y: f.y - 122, vx: f.facing * 14,
            w: 26, h: 18, life: 90,
            hit: { damage: 6 * a.power, knockback: 2, hitstun: 12, blockstun: 8, dir: f.facing,
              onHit: (att, def) => AR.status.poison(def, 12 * a.power, 180) } });
        }
        return a.frame >= 22;
      },
    }),

    frenzyBite: skill({
      name: 'Frenzy Bite', breaksBlock: true, desc: 'Lunging bite that heals you.', cooldown: 270, pose: 'lunge', reach: [0, 170],
      update(f, a) {
        if (a.frame <= 12) f.vx = f.facing * 10; else plant(f);
        if (a.frame === 6) {
          a.hitbox = hitbox(box(10, 165, 85, 70), melee({ damage: 11 * a.power, knockback: 6, hitstun: 24, breaker: true,
            onHit: (att, def, dealt) => AR.status.heal(att, dealt * 0.2) }));
        }
        if (a.frame === 16) a.hitbox = null;
        return a.frame >= 26;
      },
    }),

    tongueLash: skill({
      name: 'Tongue Lash', breaksBlock: true, desc: 'Long tongue that grabs and pulls.', cooldown: 180, pose: 'tongue', reach: [150, 300],
      update(f, a) {
        plant(f);
        if (a.frame === 8) {
          a.hitbox = hitbox(box(30, 135, 300 * (a.power > 1 ? 1.25 : 1), 26), melee({ damage: 6 * a.power,
            knockback: 0, hitstun: 34, blockstun: 10, breaker: true,
            onHit: (att, def) => { def.vx = Math.sign(att.x - def.x) * 14; } }));
        }
        if (a.frame === 16) a.hitbox = null;
        return a.frame >= 26;
      },
      draw(ctx, f, a) {
        if (!a.hitbox) return;
        const b = AR.combat.worldBox(f, a.hitbox.box);
        const tipX = f.facing > 0 ? b.x + b.w : b.x;
        AR.draw.line(ctx, f.x + f.facing * 38, f.y - 120, tipX, b.y + b.h / 2, '#ff7aa0', 8);
      },
    }),

    quillBurst: skill({
      name: 'Quill Burst', desc: 'Fire a fan of quills.', cooldown: 210, pose: 'throw', reach: [100, 330],
      update(f, a, world) {
        plant(f);
        if (a.frame === 8) {
          for (const [dx, dy] of a.power > 1 ? QUILL_FAN.ultimate : QUILL_FAN.normal) {
            world.spawn({ owner: f, kind: 'quill', x: f.x + f.facing * 35, y: f.y - 95,
              vx: f.facing * dx * 11, vy: dy * 11, w: 20, h: 12, life: 70,
              hit: { damage: 2.5 * a.power, knockback: 2, hitstun: 10, blockstun: 6, wear: 2, dir: f.facing } });
          }
        }
        return a.frame >= 22;
      },
    }),

    // Elephant: a stream of droplets.
    waterSpray: skill({
      name: 'Water Spray', desc: 'Spray a stream of water from the trunk.', cooldown: 220, pose: 'breath', reach: [80, 400],
      update(f, a, world) {
        plant(f);
        const last = a.power > 1 ? 32 : 20;
        if (a.frame >= 8 && a.frame <= last && a.frame % 4 === 0) {
          world.spawn({ owner: f, kind: 'water', x: f.x + f.facing * 55, y: f.y - 118, vx: f.facing * 10, vy: -2,
            gravity: 0.15, w: 22, h: 22, life: 50,
            hit: { damage: 2.5 * a.power, knockback: 3, hitstun: 12, blockstun: 6, wear: 2, dir: f.facing } });
        }
        return a.frame >= last + 6;
      },
    }),

    // Flamingo: a gust of wind that travels.
    wingGust: skill({
      name: 'Wing Gust', desc: 'Flap up a gust of wind that blows the foe away.', cooldown: 170, pose: 'flap',
      reach: [100, 450],
      update(f, a, world) {
        plant(f);
        if (a.frame === 10) {
          const big = a.power > 1;
          world.spawn({ owner: f, kind: 'gust', x: f.x + f.facing * 50, y: f.y - 80, vx: f.facing * 8,
            w: 50, h: big ? 130 : 90, life: 70,
            hit: { damage: (big ? 10 : 8) * a.power, knockback: 12, hitstun: 22, blockstun: 14, dir: f.facing } });
        }
        return a.frame >= 24;
      },
    }),
  });
})(window.AR = window.AR || {});
