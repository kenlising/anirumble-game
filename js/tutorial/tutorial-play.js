// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The How to play mode of the fight screen (see js/scenes/fight.js): a guided
// first fight against a dummy, one lesson at a time (js/tutorial/lessons.js).
// Each lesson counts what the player really does (walking, dashing, blocking,
// specials...) and moves on once it's done. Practice rules apply: nobody is
// knocked out (js/training/practice.js). The last lesson goes on to pick
// animals, and makes vs CPU the title screen's mode from then on.
(function (AR) {
  'use strict';

  const { METER_MAX, WIDTH: W } = AR.config;
  const D = AR.draw;
  const NICE_FRAMES = 50;   // "NICE!" shows this long before the next lesson
  const PUNCH_REACH = 110;  // the attacking dummy walks up to here...
  const PUNCH_EVERY = 50;   // ...and punches this often (frames)
  const PANEL = Object.freeze({ x: W / 2 - 340, y: 172, w: 680, h: 118 });

  const press = (b) => Object.freeze({ held: Object.freeze({ [b]: true }), pressed: Object.freeze({ [b]: true }) });
  const PUNCH = press('light');
  const WALK = Object.freeze({ [-1]: { held: { left: true }, pressed: {} }, 1: { held: { right: true }, pressed: {} } });

  // What the player has done in this lesson.
  const fresh = () => ({ walked: 0, dashes: 0, jumps: 0, platforms: 0, drops: 0, punches: 0, kicks: 0, aimed: 0, blocks: 0,
    special1: 0, special2: 0, ultimates: 0 });

  AR.createTutorialPlay = function (director, match) {
    const practice = AR.createPractice(match);
    const [me, dummy] = match.fighters;
    let step = 0;
    let counts = fresh();
    let nice = 0;  // frames of "NICE!" left
    let frame = 0;
    const now = () => ({ state: me.state, x: me.x, dummyHp: dummy.hp, platform: me.grounded ? me.platform : null });
    let was = now();

    const lesson = () => AR.LESSONS[step];
    const touch = () => Boolean(director.env.touch?.active);
    const k = (action) => AR.controlLabel(action, touch());
    const done = () => lesson().goal !== undefined && counts[lesson().stat] >= lesson().goal;

    function next() {
      if (step >= AR.LESSONS.length - 1) return;
      step++;
      counts = fresh();
      nice = 0;
    }

    // The end: pick your own animals, and play vs CPU from now on.
    function finish() {
      director.env.settings.mode = 'cpu';
      director.go('select');
    }

    // Counts what the player did this frame.
    function count() {
      const entered = me.state !== was.state ? me.state : null;
      if (me.state === 'walk') counts.walked += Math.abs(me.x - was.x);
      if (entered === 'dash') counts.dashes++;
      if (entered === 'air' && me.vy < 0) counts.jumps++;
      if (me.grounded && me.platform != null && was.platform == null) counts.platforms++; // landed on one
      if (was.platform != null && me.drop > 0) counts.drops++; // dropped through it on purpose
      if (entered === 'blockstun') counts.blocks++;
      if (entered === 'special') {
        const skill = me.action.skill;
        if (me.action.armor) counts.ultimates++; // ultimates can't be knocked out of
        else if (skill === AR.SPECIALS[me.skills.special1]) counts.special1++;
        else if (skill === AR.SPECIALS[me.skills.special2]) counts.special2++;
      }
      if (dummy.hp < was.dummyHp && me.state === 'attack') {
        counts[me.attack.move.kind === 'punch' ? 'punches' : 'kicks']++;
        if (me.attack.move.aim !== 'mid') counts.aimed++; // an uppercut, high kick, crouch jab or sweep
      }
    }

    // The dummy stands still, except in the Block lesson: it walks up and punches.
    function dummyInput() {
      if (match.phase !== 'fight' || lesson().dummy !== 'attack') return AR.NO_INPUT;
      const gap = me.x - dummy.x;
      if (Math.abs(gap) > PUNCH_REACH) return WALK[Math.sign(gap)];
      return frame % PUNCH_EVERY === 0 ? PUNCH : AR.NO_INPUT;
    }

    return {
      me: 0,
      get lesson() { return step; },
      get pauseItems() {
        const skip = lesson().final ? [] : [{ id: 'skip', label: `Skip lesson (${step + 1}/${AR.LESSONS.length})` }];
        return [{ id: 'resume', label: 'Resume' }, ...skip, { id: 'title', label: 'Title screen' }];
      },
      pauseStops: true,
      keys: [true, false],
      tags: ['', '(DUMMY)'],
      note: 'How to play: Esc for the menu',
      choose(id) {
        if (id !== 'skip') return false;
        next();
        return true;
      },
      frame(inputs) {
        frame++;
        if (lesson().final && inputs[0].pressed.light) { finish(); return null; }
        return [inputs[0], dummyInput()];
      },
      played() {
        if (match.phase !== 'fight') return;
        if (nice && --nice === 0) next();
        else if (!nice) {
          count();
          if (done()) { nice = NICE_FRAMES; director.emit('menuPick'); }
        }
        if (lesson().fullMeter && !counts.ultimates && me.state !== 'special') me.meter = METER_MAX;
        practice.played();
        was = now();
      },
      // The lesson panel under the timer: what to do, and how far along.
      drawOver(ctx) {
        if (match.phase !== 'fight') return;
        const l = lesson();
        const { x, y, w, h } = PANEL;
        D.panel(ctx, x, y, w, h);
        D.text(ctx, `HOW TO PLAY  ${step + 1}/${AR.LESSONS.length}:  ${l.title}`, W / 2, y + 28, { size: 18, fill: '#5ad8ff' });
        l.say(k, touch()).forEach((line, i) => D.text(ctx, line, W / 2, y + 60 + i * 26, { size: 20 }));
        if (nice) D.text(ctx, 'NICE!', x + w - 70, y + 30, { size: 26, fill: '#ffd23c' });
        else if (l.goal) D.bar(ctx, x + 40, y + h - 16, w - 80, 8, Math.min(1, counts[l.stat] / l.goal), { fill: '#ffd23c' });
      },
      problem: () => null,
      waiting: () => false,
      toSelect: finish,
      leave: () => director.go('title'),
    };
  };
})(window.AR = window.AR || {});
