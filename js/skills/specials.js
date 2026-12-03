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
      name: 'Egg Toss', desc: 'Lob an arcing egg. Three in an ultimate.', cooldown: 120, pose: 'throw', reach: [200, 650],
      update(f, a, world) {
        plant(f);
        if (a.frame === 8) {
          const count = a.power > 1 ? 3 : 1;
          for (let i = 0; i < count; i++) {
            world.spawn({ owner: f, kind: 'egg', x: f.x + f.facing * 40, y: f.y - 120,
              vx: f.facing * (8 + i * 2.5), vy: -9 - i, gravity: 0.45, w: 22, h: 28, life: 180,
              hit: { damage: 7 * a.power, knockback: 4, hitstun: 18, blockstun: 10, dir: f.facing } });
          }
        }
        return a.frame >= 20;
      },
    }),

    pounce: skill({
      name: 'Pounce', breaksBlock: true, desc: 'Leap forward claws-first.', cooldown: 210, pose: 'lunge', reach: [120, 280],
      start(f) { f.vy = -8; f.grounded = false; },
      update(f, a) {
        f.vx = f.facing * 13;
        a.hitbox ||= hitbox(box(-10, 130, 95, 100), melee({ damage: 12 * a.power, knockback: 10, hitstun: 26, launch: 7, breaker: true }));
        if (f.grounded && a.frame > 2) { f.vx = 0; return true; }
        return false;
      },
    }),

    shellSpin: skill({
      name: 'Shell Spin', desc: 'Spin forward hitting repeatedly. Cannot be stopped.', cooldown: 300, pose: 'spin', reach: [0, 170],
      start(f, a) { a.armor = true; },
      update(f, a) {
        if (f.grounded) f.vx = f.facing * 8;
        if (a.frame % 10 === 1) {
          a.hitbox = hitbox(box(-45, 115, 100, 105), melee({ damage: 4 * a.power, knockback: 3, hitstun: 14, blockstun: 8 }));
        }
        if (a.frame < (a.power > 1 ? 70 : 48)) return false;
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
            hit: { damage: 4 * a.power, knockback: 2, hitstun: 12, blockstun: 8, dir: f.facing,
              onHit: (att, def) => AR.status.poison(def, 12 * a.power, 180) } });
        }
        return a.frame >= 22;
      },
    }),

    frenzyBite: skill({
      name: 'Frenzy Bite', breaksBlock: true, desc: 'Lunging bite that heals you.', cooldown: 240, pose: 'lunge', reach: [0, 170],
      update(f, a) {
        if (a.frame <= 12) f.vx = f.facing * 10; else plant(f);
        if (a.frame === 6) {
          a.hitbox = hitbox(box(10, 165, 85, 70), melee({ damage: 14 * a.power, knockback: 6, hitstun: 24, breaker: true,
            onHit: (att, def, dealt) => AR.status.heal(att, dealt * 0.5) }));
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
          const count = a.power > 1 ? 9 : 5;
          for (let i = 0; i < count; i++) {
            const angle = -0.45 + (0.9 * i) / (count - 1);
            world.spawn({ owner: f, kind: 'quill', x: f.x + f.facing * 35, y: f.y - 95,
              vx: f.facing * Math.cos(angle) * 11, vy: Math.sin(angle) * 11, w: 20, h: 12, life: 70,
              hit: { damage: 3 * a.power, knockback: 2, hitstun: 10, blockstun: 6, dir: f.facing } });
          }
        }
        return a.frame >= 22;
      },
    }),
  });
})(window.AR = window.AR || {});
