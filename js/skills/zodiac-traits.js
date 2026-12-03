// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Passive traits of the Chinese zodiac animals (the hooks are explained in
// js/skills/traits.js). Added to AR.TRAITS, so fusions mix them like any other.
(function (AR) {
  'use strict';

  const trait = (t) => Object.freeze(t);
  const RECHARGE_DELAY = 30; // frames the Prankster adds to the foe's recharging specials

  const ZODIAC = {
    scavenger: trait({ // Rat
      name: 'Scavenger', desc: 'Specials recharge 15% faster.',
      cooldown: 0.85,
    }),
    steadfast: trait({ // Ox
      name: 'Steadfast', desc: 'Hard to push: knocked back only half as far.',
      incoming: (hit) => { hit.knockback *= 0.5; },
    }),
    ferocity: trait({ // Tiger
      name: 'Ferocity', desc: '+20% damage while below half health.',
      outgoing: (hit, att) => { if (att.hp < att.maxHp / 2) hit.damage *= 1.2; },
    }),
    nimble: trait({ // Rabbit
      name: 'Nimble', desc: '10% faster, and recovers from hits 20% sooner.',
      build: (s) => { s.speed *= 1.1; },
      incoming: (hit) => { hit.hitstun = Math.round(hit.hitstun * 0.8); },
    }),
    dragonScales: trait({ // Dragon
      name: 'Dragon Scales', desc: 'Takes 25% less damage from thrown and shot attacks.',
      incoming: (hit) => { if (!hit.melee && !hit.name) hit.damage *= 0.75; }, // projectiles have neither
    }),
    stamina: trait({ // Horse
      name: 'Stamina', desc: 'Ultimate meter fills 30% faster.',
      build: (s) => { s.meterGain *= 1.3; },
    }),
    sureFooted: trait({ // Goat
      name: 'Sure-Footed', desc: '10% higher jumps, and launched only half as high.',
      build: (s) => { s.jump *= 1.1; },
      incoming: (hit) => { if (hit.launch) hit.launch *= 0.5; },
    }),
    prankster: trait({ // Monkey
      name: 'Prankster', desc: "Hits make the foe's recharging specials take 0.5s longer.",
      dealt: (att, def) => {
        for (const slot of ['special1', 'special2']) if (def.cooldowns?.[slot] > 0) def.cooldowns[slot] += RECHARGE_DELAY;
      },
    }),
    loyalHeart: trait({ // Dog
      name: 'Loyal Heart', desc: 'Slowly heals: 1 health every 2 seconds.',
      update: (f) => { if (f.age > 0 && f.age % 120 === 0) AR.status.heal(f, 1); },
    }),
  };

  AR.TRAITS = Object.freeze({ ...AR.TRAITS, ...ZODIAC });
})(window.AR = window.AR || {});
