// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The one place every hit is settled (punch, kick, special, projectile):
//   0. a counter move ready to catch it (the Crab's raised pincers) takes it instead
//   1. scale by the attacker's power   2. let both fighters' traits adjust it
//   3. apply it (hit, block, or a broken block)   4. run on-hit effects   5. fill both ultimate meters
(function (AR) {
  'use strict';

  // How much ultimate meter a hit gives, per point of damage: a little over
  // one ultimate each per round (not two), so it stays a big moment.
  const METER_GAIN = Object.freeze({ dealt: 0.9, taken: 0.6, blocked: 0.25 });
  AR.METER_GAIN = METER_GAIN;

  const gainMeter = (f, amount) => {
    f.meter = Math.min(AR.config.METER_MAX, f.meter + amount * (f.stats.meterGain ?? 1));
  };

  // Returns 'hit', 'block', 'break', 'counter' (caught by a counter move) or null.
  AR.resolveHit = function (att, def, baseHit) {
    const act = def.state === 'special' ? def.action : null;
    if (act?.guarding && act.skill.counter) return act.skill.counter(def, act, att, baseHit);
    const hit = { ...baseHit, dir: baseHit.dir ?? att.facing, damage: baseHit.damage * att.stats.power };
    for (const t of att.traits) t.outgoing?.(hit, att, def);
    for (const t of def.traits) t.incoming?.(hit, def, att);

    const hpBefore = def.hp;
    const result = AR.combat.applyHit(def, hit);
    const dealt = hpBefore - def.hp;

    if (result === 'hit' || result === 'break') {
      hit.onHit?.(att, def, dealt);
      for (const t of att.traits) t.dealt?.(att, def, hit, dealt);
      for (const t of def.traits) t.taken?.(def, att, hit, dealt);
      gainMeter(att, dealt * METER_GAIN.dealt);
      gainMeter(def, dealt * METER_GAIN.taken);
    } else if (result === 'block') {
      gainMeter(att, hit.damage * METER_GAIN.blocked);
      gainMeter(def, hit.damage * METER_GAIN.blocked);
      for (const t of def.traits) t.blocked?.(def, att, hit);
    }
    return result;
  };
})(window.AR = window.AR || {});
