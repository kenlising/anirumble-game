// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Passive traits of the Western zodiac animals, each from its star sign (the
// hooks are explained in js/skills/traits.js). Added to AR.TRAITS, so fusions
// mix them like any other.
(function (AR) {
  'use strict';

  const trait = (t) => Object.freeze(t);
  const QUICK_WIT_FRAMES = 20; // a landed hit takes this much off the Parrot's recharging specials
  const isNormal = (hit) => Boolean(hit.name); // punches and kicks have a name; specials don't
  const guarding = (f) => f.state === 'block' || f.state === 'blockstun';
  const healthShare = (f) => f.hp / f.maxHp;

  const WESTERN = {
    woollyCoat: trait({ // Ram (Aries)
      name: 'Golden Fleece', desc: "Aries' Golden Fleece: 15% less damage from close-up hits.",
      incoming: (hit) => { if (hit.melee || isNormal(hit)) hit.damage *= 0.85; },
    }),
    quickWit: trait({ // Parrot (Gemini)
      name: 'Quick Wit', desc: 'Gemini wit: every hit you land recharges specials 1/3s sooner.',
      dealt: (att) => {
        for (const slot of ['special1', 'special2']) {
          if (att.cooldowns?.[slot] > 0) att.cooldowns[slot] = Math.max(0, att.cooldowns[slot] - QUICK_WIT_FRAMES);
        }
      },
    }),
    crabShell: trait({ // Crab (Cancer)
      name: 'Moon Shell', desc: "Cancer, the Moon's crab: your guard wears down 40% slower.",
      incoming: (hit, def) => { if (def && guarding(def)) hit.wear = AR.guard.wearOf(hit) * 0.6; },
    }),
    pureHeart: trait({ // Unicorn (Virgo)
      name: 'Pure Heart', desc: "Virgo's purity: +10% health, and poison wears off twice as fast.",
      build: (s) => { s.hp *= 1.1; },
      update: (f) => { if (f.poison && f.poison.left > 1) f.poison.left--; },
    }),
    balance: trait({ // Wolf (Libra)
      name: 'Scales of Libra', desc: "Libra's scales even it out: 15% less damage while behind on health.",
      incoming: (hit, def, att) => { if (def && att && healthShare(def) < healthShare(att)) hit.damage *= 0.85; },
    }),
    lethal: trait({ // Scorpion (Scorpio)
      name: 'Lethal', desc: 'Scorpio strikes to hurt: +25% damage against a poisoned foe.',
      outgoing: (hit, att, def) => { if (def?.poison) hit.damage *= 1.25; },
    }),
    echolocation: trait({ // Dolphin (Aquarius)
      name: 'Visionary', desc: 'Aquarius sees it coming: blocking fills your ultimate 3x as fast.',
      blocked: (def, att, hit) => { def.meter = Math.min(AR.config.METER_MAX, def.meter + hit.damage * 0.6); },
    }),
    slippery: trait({ // Fish (Pisces)
      name: 'Slippery', desc: 'Slips away like the Pisces fish: grabs are just blocked.',
      incoming: (hit) => { if (!hit.grab) hit.breaker = false; }, // grab specials (a throw still catches it)
    }),
  };

  AR.TRAITS = Object.freeze({ ...AR.TRAITS, ...WESTERN });
})(window.AR = window.AR || {});
