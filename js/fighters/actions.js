// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Starting actions: ultimate, specials, throw, punch/kick (checked in that order),
// and following up a move that connected with a stronger one (a chain).
(function (AR) {
  'use strict';

  const SLOTS = ['special1', 'special2'];

  // A kick's box stretches with the fighter's kick reach (the Flamingo's long legs).
  const reachOf = (f, move) => (move.kind === 'kick' && f.stats.kickReach !== 1
    ? { ...move.box, w: move.box.w * f.stats.kickReach } : move.box);

  function startAttack(f, name) {
    const move = AR.MOVES[name];
    f.attack = { move, frame: 0, hitbox: { box: reachOf(f, move), hit: { ...move, melee: true }, connected: false } };
    f.state = 'attack';
  }

  // step: { skill: special id, power }. armor: can't be knocked out of it.
  function startSkill(f, step, armor, world) {
    const skill = AR.SPECIALS[step.skill];
    f.state = 'special';
    f.attack = null;
    f.action = { skill, power: step.power, armor, frame: 0, hitbox: null, data: {} };
    skill.start?.(f, f.action, world);
  }

  AR.actions = Object.freeze({
    // Returns true if something started. above: only moves of a higher chain
    // rank than this may start (following up a move that connected).
    tryStart(f, input, world, above = 0) {
      const p = input.pressed;
      if (p.ultimate && f.ultimate && f.meter >= AR.config.METER_MAX) {
        f.meter = 0;
        const [first, ...rest] = f.ultimate.steps;
        f.actionQueue = rest; // a hybrid's ultimate chains both parents' specials
        world.announce(f.ultimate.name);
        startSkill(f, first, true, world);
        return true;
      }
      for (const slot of SLOTS) {
        const id = f.skills[slot];
        if (p[slot] && id && f.cooldowns[slot] <= 0) {
          f.cooldowns[slot] = Math.round(AR.SPECIALS[id].cooldown * f.cooldownScale);
          f.actionQueue = [];
          startSkill(f, { skill: id, power: 1 }, false, world);
          return true;
        }
      }
      if (above === 0 && p.light && p.heavy && f.grounded) { startAttack(f, 'throw'); return true; }
      // Up or down held with the button picks an uppercut, crouch punch, high kick or sweep.
      const kind = p.heavy ? 'kick' : p.light ? 'punch' : null;
      if (!kind || AR.CHAIN_RANK[kind] <= above) return false;
      startAttack(f, AR.pickMove(kind, input.held));
      return true;
    },

    // During a punch or kick: the other button pressed just after makes it a
    // throw; once it has connected, a stronger move can follow at once (a chain).
    tryFollowUp(f, input, world) {
      const a = f.attack;
      const p = input.pressed;
      const other = a.move.kind === 'punch' ? p.heavy : a.move.kind === 'kick' ? p.light : false;
      if (other && a.frame < AR.THROW_WINDOW && f.grounded && !a.hitbox.connected) { startAttack(f, 'throw'); return true; }
      const rank = AR.CHAIN_RANK[a.move.kind];
      return Boolean(rank && a.hitbox.connected) && AR.actions.tryStart(f, input, world, rank);
    },

    // A special ended: run the next queued step of an ultimate, or go back to normal.
    finish(f, world) {
      const next = f.actionQueue.shift();
      if (next) return startSkill(f, next, f.action.armor, world);
      f.action = null;
      f.state = f.grounded ? 'idle' : 'air';
    },
  });
})(window.AR = window.AR || {});
