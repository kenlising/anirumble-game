// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// A battle moves two fighters and their projectiles one frame at a time and
// settles hits. It doesn't read input: the match decides what each fighter gets.
// It reports what happens through `events` (for sound) and shows hit sparks,
// combos (js/combat/combo.js), the round's first hit and a flash on a knockout.
(function (AR) {
  'use strict';

  const { overlaps } = AR.math;
  const KO_SLOWMO = 50; // frames of half-speed after a knockout
  const KO_SHAKE = 14;
  const BREAK_FREEZE = 12; // a longer freeze when a block is broken
  const BREAK_SHAKE = 8;
  const HEAVY_SHAKE = 4;   // a little shake for hits of 10+ damage
  const KO_FLASH = 10;     // frames of white flash on a knockout
  AR.KO_FLASH = KO_FLASH;
  const COMBO_SOUND_FROM = 3; // combos this long make a rising sound
  const FIRST_HIT_COLOR = '#ffd23c';
  const INJURY_COLOR = '#ff6b6b'; // HURT LEG!, CRACKED RIBS!, DAZED!
  const COUNTER_COLOR = '#ff9a3c';
  const FINISH_LABEL = '#ffe36b';
  const COUNTER_FREEZE = 4; // a counter hit freezes a little longer
  const FINISH_SHAKE = 20;

  // Centre of where two boxes overlap: where the hit visibly lands.
  function contact(a, b) {
    const x1 = Math.max(a.x, b.x);
    const x2 = Math.min(a.x + a.w, b.x + b.w);
    const y1 = Math.max(a.y, b.y);
    const y2 = Math.min(a.y + a.h, b.y + b.h);
    return { x: (x1 + x2) / 2, y: (y1 + y2) / 2 };
  }

  // platforms: the floating platforms (a match uses AR.config.PLATFORMS; none by default).
  AR.createBattle = function ({ fighters, events = AR.createEvents(), effects = AR.createEffects(), platforms = [] }) {
    const [a, b] = fighters;
    const tags = AR.config.PLAYER_COLORS.map((color, i) => ({ text: `P${i + 1}`, color }));
    const battle = { fighters, tags, events, effects, hitstop: 0, slowmo: 0, projectiles: [], banner: null, shake: 0,
      combos: AR.createComboTracker(), flash: 0, firstHit: false, platforms };

    // What a fighter's skills are allowed to do to the world.
    const worldFor = (self, opponent) => Object.freeze({
      opponent,
      platforms,
      spawn: (p) => {
        battle.projectiles.push(AR.createProjectile(p));
        events.emit('throw', { kind: p.kind });
      },
      shake: (amount) => { battle.shake = Math.max(battle.shake, amount); },
      announce: (text) => {
        battle.banner = { text, owner: self, frames: 90 };
        battle.hitstop = AR.config.ULT_FREEZE; // dramatic pause
        events.emit('ultimate', { name: text });
      },
    });
    const worlds = [worldFor(a, b), worldFor(b, a)];

    const freeze = (frames) => { battle.hitstop = Math.max(battle.hitstop, frames); };

    // Above the player tags, kept clear of the screen edges.
    const labelAt = (f, text, opts) => effects.label(AR.math.clamp(f.x, 200, AR.config.WIDTH - 200), f.y - f.h - 100, text, opts);

    // A landed hit (not a block): count the combo and the round's first hit.
    // before: the defender as it was just before the hit ({ stunned, hp }).
    function scored(def, before) {
      const i = def === b ? 0 : 1;
      const hits = battle.combos.hit(i, before.stunned, before.hp - def.hp);
      if (hits >= COMBO_SOUND_FROM) events.emit('combo', { hits });
      if (!battle.firstHit) {
        battle.firstHit = true;
        if (def.state !== 'ko') labelAt(def, 'FIRST HIT!', { color: FIRST_HIT_COLOR, size: 34 });
      }
    }

    // Sparks and a sound for every hit or block; a knockout or a broken block
    // gets the big version.
    function landed(result, hit, def, at, before) {
      if (!result) return;
      const heavy = hit.damage >= 10;
      if (result === 'counter') { // caught by a counter move (the Crab's pincers)
        effects.burst(at.x, at.y, 'block');
        labelAt(def, 'COUNTER!', { color: FIRST_HIT_COLOR, size: 34 });
        events.emit('hit', { result, heavy: false, ko: false });
        return;
      }
      if (result !== 'block') {
        scored(def, before);
        // The hit hurts the part it landed on, and may injure it (js/combat/injuries.js).
        const injured = AR.injuries.hurt(def, hit, before.hp - def.hp, at.y);
        if (injured) {
          labelAt(def, `${AR.INJURIES[injured].name}!`, { color: INJURY_COLOR, size: 30 });
          events.emit('injury', { injury: injured });
        }
      }
      if (def.state === 'ko') {
        effects.burst(at.x, at.y, 'ko');
        battle.shake = Math.max(battle.shake, KO_SHAKE);
        battle.slowmo = KO_SLOWMO;
        battle.flash = KO_FLASH;
      } else if (result === 'break') {
        effects.burst(at.x, at.y, 'break');
        labelAt(def, 'GUARD BREAK!');
        battle.shake = Math.max(battle.shake, BREAK_SHAKE);
      } else {
        effects.burst(at.x, at.y, result === 'block' ? 'block' : heavy ? 'heavy' : 'hit');
        if (heavy && result === 'hit') battle.shake = Math.max(battle.shake, HEAVY_SHAKE);
      }
      events.emit('hit', { result, heavy, ko: def.state === 'ko', counterHit: Boolean(hit.counterHit) });
    }

    // The match's finisher (js/combat/finishers.js): the winner (0 or 1) begins it.
    battle.finishOff = function (w) {
      AR.finishers.start(fighters[w], fighters[1 - w]);
      events.emit('finisher', { name: fighters[w].finish.move.name });
    };

    // Its moment: a burst in the winner's colour, and the loser sent flying.
    function finisherLands(winner, loser) {
      if (!AR.finishers.strike(winner)) return;
      const { move } = winner.finish;
      AR.finishers.fling(winner, loser);
      for (const dy of [0, -60, 60]) effects.burst(loser.x, loser.y - loser.h / 2 + dy, 'finisher', move.color);
      battle.shake = Math.max(battle.shake, FINISH_SHAKE);
      battle.flash = KO_FLASH;
      labelAt(winner, `${move.name.toUpperCase()}!`, { color: FINISH_LABEL, size: 40 }); // (bright on any sky: some finishers' colours are dark)
      events.emit('finisherHit');
    }

    function checkHit(att, def) {
      const hb = AR.combat.currentHitbox(att);
      if (!hb || hb.connected || def.state === 'down' || def.state === 'held') return; // knocked down or held: out of reach
      if (AR.combat.juggledOut(def)) return; // juggled enough: falls out of reach
      if (hb.hit.grab && !AR.combat.grabbable(def)) return; // a throw only catches a fighter on its feet
      const box = AR.combat.worldBox(att, hb.box);
      const hurt = AR.combat.hurtbox(def);
      if (!overlaps(box, hurt)) return;
      hb.connected = true; // one hitbox can only connect once
      // A throw's grab catches the foe (unless a counter move takes it): held up, thrown in a moment.
      if (hb.hit.grab && !(def.state === 'special' && def.action?.guarding)) {
        AR.throws.grab(att, def);
        events.emit('grab');
        effects.burst(def.x, def.y - def.h / 2, 'block');
        return;
      }
      const before = { stunned: def.state === 'hitstun', hp: def.hp };
      const counterHit = AR.combat.counterable(def); // caught mid-swing
      const hit = counterHit ? AR.combat.asCounter(hb.hit) : hb.hit;
      const result = AR.resolveHit(att, def, hit);
      if (result) freeze({ hit: (hit.hitstop || 6) + (counterHit ? COUNTER_FREEZE : 0), block: 4, break: BREAK_FREEZE, counter: 8 }[result]);
      landed(result, hit, def, contact(box, hurt), before);
      if (counterHit && result === 'hit' && def.state !== 'ko') labelAt(def, 'COUNTER HIT!', { color: COUNTER_COLOR, size: 30 });
    }

    // A hold that is over: the thrower hurls its foe.
    function throwNow(att) {
      if (!AR.throws.ready(att)) return;
      const { def, hit } = AR.throws.release(att);
      const before = { stunned: false, hp: def.hp };
      const result = AR.resolveHit(att, def, hit);
      if (result) freeze(hit.hitstop);
      landed(result, hit, def, { x: def.x, y: def.y - def.h / 2 }, before);
      if (result && def.state !== 'ko') labelAt(def, 'THROWN!', { color: FIRST_HIT_COLOR, size: 30 });
    }

    function updateProjectiles() {
      for (const p of battle.projectiles) {
        AR.updateProjectile(p);
        const target = p.owner === a ? b : a;
        if (p.dead || ['ko', 'down', 'held'].includes(target.state) || AR.combat.juggledOut(target) || !overlaps(AR.projectileBox(p), AR.combat.hurtbox(target))) continue;
        if (p.groundOnly && !target.grounded) continue; // runs underneath anyone in the air
        p.dead = true;
        const before = { stunned: target.state === 'hitstun', hp: target.hp };
        const result = AR.resolveHit(p.owner, target, p.hit);
        if (result) freeze(result === 'break' ? BREAK_FREEZE : 3);
        landed(result, p.hit, target, p, before);
      }
      battle.projectiles = battle.projectiles.filter((p) => !p.dead);
    }

    // Report state changes that make a sound: jumping, swinging, specials.
    function reportChanges(f, before) {
      if (f.state === before) return;
      if (f.state === 'air' && f.vy < 0) events.emit('jump');
      else if (f.state === 'dash') events.emit('dash');
      else if (f.state === 'attack') events.emit('swing', { heavy: f.attack.move.kind === 'kick' });
      else if (f.state === 'special' && !f.action.armor) events.emit('special', { skill: f.action.skill.name });
    }

    battle.reset = function () {
      Object.assign(battle, { hitstop: 0, slowmo: 0, projectiles: [], banner: null, shake: 0, flash: 0, firstHit: false });
      battle.combos.reset();
      effects.clear();
    };

    battle.update = function (inputs) {
      // Presses are remembered even through hit freezes, to come out when the fighter can act.
      fighters.forEach((f, i) => AR.inputBuffer.note(f, inputs[i]));
      effects.update(); // sparks keep moving during hit freezes
      battle.combos.update(fighters);
      if (battle.flash > 0) battle.flash--;
      if (battle.banner && --battle.banner.frames <= 0) battle.banner = null;
      battle.shake = battle.shake > 0.5 ? battle.shake * 0.88 : 0;
      // Hitstop: freeze for a few frames on impact so hits feel heavy.
      if (battle.hitstop > 0) { battle.hitstop--; return; }
      // After a knockout, play out in slow motion (every other frame).
      if (battle.slowmo > 0 && battle.slowmo-- % 2) return;
      const before = fighters.map((f) => f.state);
      AR.updateFighter(a, inputs[0], worlds[0]);
      AR.updateFighter(b, inputs[1], worlds[1]);
      fighters.forEach((f, i) => reportChanges(f, before[i]));
      if (a.state !== 'held' && b.state !== 'held') AR.physics.separate(a, b); // held up, it is in the thrower's arms
      throwNow(a);
      throwNow(b);
      finisherLands(a, b);
      finisherLands(b, a);
      checkHit(a, b);
      checkHit(b, a); // both checked, so two attacks can trade
      updateProjectiles();
    };

    battle.draw = function (ctx, showBoxes) {
      fighters.forEach((f, i) => AR.drawFighter(ctx, f, showBoxes, battle.tags[i], platforms));
      for (const p of battle.projectiles) AR.drawProjectile(ctx, p);
      effects.draw(ctx);
      if (battle.flash > 0) AR.draw.cover(ctx, `rgba(255, 255, 255, ${(0.5 * battle.flash) / KO_FLASH})`);
    };

    return battle;
  };
})(window.AR = window.AR || {});
