// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Injuries: every hit that gets through hurts the part of the body it lands on
// (the head, the body or the legs, by how high it lands) and leaves a mark
// there: a bruise from a punch, a scrape from a kick, a scratch from claws and
// bites. Too much damage to one part in a round injures it, and the injury
// changes how the fighter fights until the next round, when everything heals:
//   HURT LEG      (the legs)  walks and jumps slower
//   CRACKED RIBS  (the body)  blocking wears the guard down faster
//   DAZED         (the head)  specials recharge slower
// All of it follows from the hits alone (no dice), so both online games agree.
(function (AR) {
  'use strict';

  const HEAD_FROM = 0.66;  // a hit this high up the fighter (share of its height) is on the head
  const LEGS_BELOW = 0.3;  // and this low, on the legs
  const MAX_MARKS = 12;    // marks shown at once (the oldest fade out)

  AR.INJURIES = Object.freeze({
    legs: Object.freeze({ zone: 'legs', at: 22, name: 'HURT LEG', about: 'walks and jumps slower', speed: 0.85, jump: 0.92 }),
    ribs: Object.freeze({ zone: 'body', at: 32, name: 'CRACKED RIBS', about: 'blocking wears the guard faster', guardWear: 1.35 }),
    dazed: Object.freeze({ zone: 'head', at: 24, name: 'DAZED', about: 'specials recharge slower', cooldown: 1.2 }),
  });
  AR.INJURY_ZONES = Object.freeze(['head', 'body', 'legs']);

  const fresh = () => ({ wounds: { head: 0, body: 0, legs: 0 }, has: [], marks: [], count: 0 });

  // Which part a hit at height y (in the arena) lands on.
  function zoneOf(def, y) {
    const up = (def.y - y) / def.h;
    return up >= HEAD_FROM ? 'head' : up <= LEGS_BELOW ? 'legs' : 'body';
  }

  // The mark a hit leaves: punches bruise, kicks scrape, claws and bites
  // (close-up specials) scratch, and anything thrown bruises.
  function markKind(hit) {
    const move = hit.name && AR.MOVES[hit.name];
    if (move) return move.kind === 'kick' ? 'scrape' : 'bruise';
    return hit.melee ? 'scratch' : 'bruise';
  }

  function injure(f, id) {
    const injury = AR.INJURIES[id];
    f.healthy ||= { speed: f.stats.speed, jump: f.stats.jump, cooldownScale: f.cooldownScale };
    f.injury.has.push(id);
    if (injury.speed) f.stats.speed *= injury.speed;
    if (injury.jump) f.stats.jump *= injury.jump;
    if (injury.guardWear) f.guardWear = injury.guardWear;
    if (injury.cooldown) f.cooldownScale *= injury.cooldown;
  }

  AR.injuries = Object.freeze({
    zoneOf,
    markKind,

    // A hit got through and did `dealt` damage at height y. Adds a mark and
    // the wound; returns the injury it caused just now (an AR.INJURIES id), or null.
    hurt(def, hit, dealt, y) {
      if (!(dealt > 0)) return null;
      const zone = zoneOf(def, y);
      const inj = def.injury;
      const n = inj.count++;
      // Where on that part the mark goes (u, v from -1 to 1), spread out hit by hit.
      inj.marks.push({ zone, kind: markKind(hit), u: ((n * 7) % 11) / 5 - 1, v: ((n * 5) % 9) / 4 - 1,
        size: AR.math.clamp(dealt / 8, 0.7, 1.4) });
      if (inj.marks.length > MAX_MARKS) inj.marks.shift();
      inj.wounds[zone] += dealt;
      if (def.state === 'ko') return null;
      const id = Object.keys(AR.INJURIES).find((k) => AR.INJURIES[k].zone === zone);
      if (inj.has.includes(id) || inj.wounds[zone] < AR.INJURIES[id].at) return null;
      injure(def, id);
      return id;
    },

    // A new round: every injury and mark heals.
    heal(f) {
      if (f.healthy) {
        Object.assign(f.stats, { speed: f.healthy.speed, jump: f.healthy.jump });
        f.cooldownScale = f.healthy.cooldownScale;
        f.healthy = null;
      }
      f.guardWear = 1;
      f.injury = fresh();
    },
  });
})(window.AR = window.AR || {});
