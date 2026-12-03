// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Passive traits of the Chinese zodiac animals, each from its zodiac legend
// (the hooks are explained in js/skills/traits.js). Added to AR.TRAITS, so
// fusions mix them like any other.
(function (AR) {
  'use strict';

  const trait = (t) => Object.freeze(t);
  const RECHARGE_DELAY = 30; // frames the Prankster adds to the foe's recharging specials

  const ZODIAC = {
    scavenger: trait({ // Rat
      name: 'Head Start', desc: 'The Rat rode the Ox to win the race: specials recharge 15% faster.',
      cooldown: 0.85,
    }),
    steadfast: trait({ // Ox
      name: 'Steadfast', desc: 'Steady as the Ox that carried the Rat: knocked back half as far.',
      incoming: (hit) => { hit.knockback *= 0.5; },
    }),
    ferocity: trait({ // Tiger
      name: 'Courage', desc: 'The brave Tiger: +20% damage while below half health.',
      outgoing: (hit, att) => { if (att.hp < att.maxHp / 2) hit.damage *= 1.2; },
    }),
    nimble: trait({ // Rabbit
      name: 'Lucky Paws', desc: 'The lucky Rabbit: 10% faster, and recovers from hits 20% sooner.',
      build: (s) => { s.speed *= 1.1; },
      incoming: (hit) => { hit.hitstun = Math.round(hit.hitstun * 0.8); },
    }),
    dragonScales: trait({ // Dragon
      name: 'Celestial Scales', desc: 'Heavenly scales: 25% less damage from thrown and shot attacks.',
      incoming: (hit) => { if (!hit.melee && !hit.name) hit.damage *= 0.75; }, // projectiles have neither
    }),
    stamina: trait({ // Horse
      name: 'Tireless Gallop', desc: 'The Horse never tires: ultimate meter fills 30% faster.',
      build: (s) => { s.meterGain *= 1.3; },
    }),
    sureFooted: trait({ // Goat
      name: 'Mountain Climber', desc: 'Capricorn the climber: 10% higher jumps, launched half as high.',
      build: (s) => { s.jump *= 1.1; },
      incoming: (hit) => { if (hit.launch) hit.launch *= 0.5; },
    }),
    prankster: trait({ // Monkey
      name: 'Trickster', desc: "Monkey King mischief: hits slow the foe's recharging specials.",
      dealt: (att, def) => {
        for (const slot of ['special1', 'special2']) if (def.cooldowns?.[slot] > 0) def.cooldowns[slot] += RECHARGE_DELAY;
      },
    }),
    loyalHeart: trait({ // Dog
      name: 'Loyal Heart', desc: 'The loyal Dog never gives up: heals 1 health every 2 seconds.',
      update: (f) => { if (f.age > 0 && f.age % 120 === 0) AR.status.heal(f, 1); },
    }),
  };

  AR.TRAITS = Object.freeze({ ...AR.TRAITS, ...ZODIAC });
})(window.AR = window.AR || {});
