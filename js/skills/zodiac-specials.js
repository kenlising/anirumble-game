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

  // The Rat's trick: takes up to `amount` of the foe's ultimate meter for itself.
  const STEAL = 30;
  function stealMeter(att, def, amount) {
    const took = Math.min(def.meter, amount);
    def.meter -= took;
    att.meter = Math.min(AR.config.METER_MAX, att.meter + took);
  }

  // The Rabbit's vault: a high hop aimed to land just past the foe. Returns its sideways speed.
  const VAULT_UP = 16;
  const VAULT_AIRTIME = (2 * VAULT_UP) / AR.config.GRAVITY;
  function vault(f, foe) {
    const dir = Math.sign(foe.x - f.x) || f.facing;
    const across = Math.abs(foe.x - f.x) + 110;
    f.vy = -VAULT_UP;
    f.grounded = false;
    return dir * Math.min(10, Math.max(3, across / VAULT_AIRTIME));
  }

  const ZODIAC = {
    // Rat
    // The Rat won the Great Race by a trick (riding the Ox), so its nip steals
    // some of the foe's ultimate meter for itself.
    gnaw: skill({
      name: 'Great Race Trick', desc: "Dart in like the clever Rat and nibble the foe's ultimate meter.", cooldown: 160,
      pose: 'lunge', reach: [0, 200],
      update(f, a) {
        if (a.frame <= 10) f.vx = f.facing * 13; else plant(f);
        if (a.frame === 6) {
          a.hitbox = hitbox(box(10, 115, 85, 65), melee({ damage: 10 * a.power, knockback: 5, hitstun: 22,
            onHit: (att, def) => stealMeter(att, def, STEAL * a.power) }));
        }
        if (a.frame === 16) a.hitbox = null;
        return a.frame >= 24;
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
    // Vaults right over the foe (passThrough: the bodies don't push apart) and
    // kicks down on the way, landing on the other side. Switches sides: out of
    // a corner, or pins the foe into one. Two vaults in an ultimate.
    thumpKick: skill({
      name: 'Moon Vault', desc: 'Vault over the foe like the Jade Rabbit and kick on the way.', cooldown: 190, pose: 'kick',
      reach: [60, 240],
      start(f, a, world) { a.passThrough = true; a.data.vx = vault(f, world.opponent); },
      update(f, a, world) {
        const foe = world.opponent;
        f.vx = a.data.vx;
        // The kick comes out once the Rabbit is over the foe (not on the way up,
        // which would knock the foe away before the Rabbit gets there).
        // It knocks the foe back the way the Rabbit came, so the Rabbit lands clear on the far side.
        const over = Math.sign(a.data.vx) * (foe.x - f.x) < 0; // truly past, so a blocker has turned to face it
        if (over && !a.hitbox) {
          f.facing = -Math.sign(a.data.vx); // turn in mid-air to kick back at the foe
          a.hitbox = hitbox(box(-55, 40, 110, 80), melee({ damage: 10 * a.power, knockback: 10, hitstun: 24, launch: 5,
            dir: -Math.sign(a.data.vx) }));
        }
        const landed = f.grounded && a.frame > 4;
        if (!landed && a.frame < 70) return false;
        a.hitbox = null;
        f.facing = Math.sign(foe.x - f.x) || f.facing;
        if (a.power > 1 && !a.data.again && landed) { a.data.again = true; a.data.vx = vault(f, foe); return false; }
        plant(f);
        return true;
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
