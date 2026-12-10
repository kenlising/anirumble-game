// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Passive traits. Each animal brings one; a hybrid has both parents' traits.
// A trait is a set of optional hooks:
//   build(stats)                 - adjust stats when the fighter is made
//   cooldown                     - a number: specials recharge in this share of the time
//   update(f, input)             - every frame
//   outgoing(hit, att, def)      - change a hit you (att) are about to land on def
//   incoming(hit, def, att)      - change a hit about to land on you (def) from att
//   dealt(att, def, hit, dmg)    - after you land a hit
//   taken(def, att, hit, dmg)    - after you get hit
//   blocked(def, att, hit)       - after you block a hit
(function (AR) {
  'use strict';

  const trait = (t) => Object.freeze(t);

  AR.TRAITS = Object.freeze({
    thickHide: trait({
      name: 'Thick Hide', desc: '+15% max health.',
      build: (s) => { s.hp *= 1.15; },
    }),
    wings: trait({
      name: 'Wings', desc: 'Double jump. Hold jump to glide.',
      build: (s) => { s.airJumps += 1; },
      update(f, input) {
        if (!f.grounded && f.state === 'air' && input.held.jump && f.vy > 2) f.vy = 2;
      },
    }),
    kingsRoar: trait({
      name: "King's Roar", desc: '+10% damage.',
      build: (s) => { s.power *= 1.1; },
    }),
    hardShell: trait({
      name: 'Hard Shell', desc: 'Takes 10% less damage.',
      incoming: (hit) => { hit.damage *= 0.9; },
    }),
    venom: trait({
      name: 'Venom', desc: 'Close-up hits poison the target.',
      dealt: (att, def, hit) => { if (hit.melee) AR.status.poison(def, 8, 120); },
    }),
    bloodthirst: trait({
      name: 'Bloodthirst', desc: 'Heals 10% of damage dealt.',
      dealt: (att, def, hit, dealt) => AR.status.heal(att, dealt * 0.1),
    }),
    springLegs: trait({
      name: 'Spring Legs', desc: '20% higher jumps, 5% faster.',
      build: (s) => { s.jump *= 1.2; s.speed *= 1.05; },
    }),
    spikes: trait({
      name: 'Spikes', desc: 'Close-up attackers take 2 damage.',
      taken: (def, att, hit) => { if (hit.melee) AR.status.hurt(att, 2); },
    }),
    tidal: trait({ // Elephant
      name: 'Tidal', desc: 'Your specials push the foe 50% farther.',
      outgoing: (hit) => { if (!hit.name) hit.knockback *= 1.5; }, // specials have no name
    }),
    longLegs: trait({ // Flamingo
      name: 'Long Legs', desc: 'Kicks reach 25% farther.',
      build: (s) => { s.kickReach = (s.kickReach ?? 1) * 1.25; },
    }),
  });
})(window.AR = window.AR || {});
