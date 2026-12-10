// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Fusion: combine a base animal with an optional second animal.
//   name     - 2nd animal's adjective + base name ("Flying Pig")
//   stats    - 70% base + 30% second, then both traits adjust them
//   look     - base body + the second animal's signature parts in its colours
//   skills   - base special on slot 1, second animal's special on slot 2
//   ultimate - both specials chained, powered up, named from both animals
// A pure animal (no fusion, or fused with itself) gets the Purebred bonus
// instead: +15% health and power, 30% shorter cooldowns, a stronger ultimate.
(function (AR) {
  'use strict';

  const LAYERS = ['back', 'mid', 'face'];
  const BLENDED = ['hp', 'power', 'speed', 'jump'];
  const PUREBRED_BONUS = 1.15; // health and power

  // skin: a colour skin id (js/animals/skins.js); it recolours both animals' parts.
  function buildLook(base, extra, skin) {
    const baseColors = AR.skinColors(base.colors, skin);
    const own = base.parts.map((name) => ({ name, colors: baseColors }));
    const borrowed = extra
      ? extra.signature.filter((n) => !base.parts.includes(n)).map((name) => ({ name, colors: AR.skinColors(extra.colors, skin) }))
      : [];
    const parts = [...own, ...borrowed].map((p) => ({ ...p, part: AR.PARTS[p.name] }));
    return Object.freeze({
      animal: base.id, // whose body it is (its kind of eyes in 3D)
      colors: baseColors,
      layers: Object.fromEntries(LAYERS.map((l) => [l, parts.filter((p) => p.part.layer === l)])),
      ownEyes: parts.some((p) => AR.EYE_PARTS.has(p.name)),
    });
  }

  function buildStats(base, extra, traits) {
    const stats = { airJumps: 0, meterGain: 1 };
    for (const k of BLENDED) stats[k] = extra ? base.stats[k] * 0.7 + extra.stats[k] * 0.3 : base.stats[k];
    if (!extra) { stats.hp *= PUREBRED_BONUS; stats.power *= PUREBRED_BONUS; }
    for (const t of traits) t.build?.(stats);
    stats.hp = Math.round(stats.hp);
    return Object.freeze(stats);
  }

  AR.fuse = function (baseId, extraId = null, skin = 'classic') {
    const base = AR.animalById(baseId);
    const second = extraId ? AR.animalById(extraId) : null;
    if (!base || (extraId && !second)) throw new Error(`Unknown animal: ${base ? extraId : baseId}`);
    const extra = second === base ? null : second;
    const traits = Object.freeze([base, extra].filter(Boolean).map((a) => AR.TRAITS[a.trait]));

    return Object.freeze({
      name: extra ? `${extra.adjective} ${base.name}` : base.name,
      base: base.id,
      extra: extra ? extra.id : null,
      pure: !extra,
      stats: buildStats(base, extra, traits),
      look: buildLook(base, extra, skin),
      kit: Object.freeze({
        skills: Object.freeze({ special1: base.special, special2: extra ? extra.special : null }),
        traits,
        cooldownScale: (extra ? 1 : 0.7) * traits.reduce((scale, t) => scale * (t.cooldown ?? 1), 1),
        ultimate: Object.freeze(extra
          ? { name: `${extra.ult[0]} ${base.ult[1]}`,
            steps: [{ skill: extra.special, power: 1.6 }, { skill: base.special, power: 1.6 }] }
          : { name: `${base.ult[0]} ${base.ult[1]}`, steps: [{ skill: base.special, power: 2 }] }),
      }),
    });
  };
})(window.AR = window.AR || {});
