// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Plain-words descriptions of everything a fighter can do, for the select
// screen: each row is labelled with what kind of ability it is.
//   SPECIAL  - a move you trigger with its button; recharges after use
//   ULTIMATE - a super move; needs a full meter
//   TRAIT    - a passive ability: always on, nothing to press
(function (AR) {
  'use strict';

  const seconds = (frames) => `${Math.round(frames / 6) / 10}s`;

  AR.ABILITY_KINDS = Object.freeze({
    SPECIAL: 'Special move: press its button to use it.',
    ULTIMATE: 'Super move: needs a full meter, which fills as you fight.',
    TRAIT: 'Passive trait: always on, nothing to press.',
  });

  function special(f, slot) {
    const sk = AR.SPECIALS[f.skills[slot]];
    const facts = [sk.desc];
    if (sk.breaksBlock) facts.push('Breaks blocks: grabs a blocking foe and throws them up.');
    facts.push(`Recharges in ${seconds(sk.cooldown * f.cooldownScale)}.`);
    return { kind: 'SPECIAL', slot, name: sk.name, facts };
  }

  function ultimate(f) {
    const names = f.ultimate.steps.map((s) => AR.SPECIALS[s.skill].name);
    const what = names.length > 1 ? `Powered-up ${names.join(', then ')}.` : `A giant, powered-up ${names[0]}.`;
    return { kind: 'ULTIMATE', slot: 'ultimate', name: f.ultimate.name, facts: [what, 'Cannot be stopped once it starts.'] };
  }

  const trait = (t) => ({ kind: 'TRAIT', slot: null, name: t.name, facts: [t.desc] });

  // The rows for a fighter, in the order shown: specials, ultimate, traits.
  AR.describeFighter = (f) => [
    ...['special1', 'special2'].filter((s) => f.skills[s]).map((s) => special(f, s)),
    ...(f.ultimate ? [ultimate(f)] : []),
    ...f.traits.map(trait),
  ];
})(window.AR = window.AR || {});
