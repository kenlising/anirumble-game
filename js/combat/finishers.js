// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Finishers: when the last round of a match ends in a knockout, "FINISH IT!"
// (js/core/match.js) gives the winner a moment to press Ultimate for its
// animal's finisher: a big, cartoony send-off, never gory. The winner strikes
// a pose, a burst in its colour goes off, and the beaten foe is sent flying,
// up into the sky or far away. A fusion uses its base animal's finisher.
//   AR.FINISHERS[animal id] -> { name, pose, color, fling: 'sky' | 'far' }
//   AR.finisherOf(f) -> that finisher (the Pig's for an unknown animal)
//   AR.finishers.start(winner, loser)   the winner begins its finisher
//   AR.finishers.strike(winner) -> bool  this frame it lands (send the loser flying)
//   AR.finishers.done(winner) -> bool    it has played out
(function (AR) {
  'use strict';

  const FINISH = Object.freeze({
    after: 70,    // frames after the knockout before "FINISH IT!"
    window: 180,  // frames to press Ultimate before the chance is gone
    strike: 26,   // frames into the finisher that it lands
    length: 110,  // frames the whole finisher plays
  });
  AR.FINISH = FINISH;
  // How the beaten foe flies: [sideways speed, upward speed] (game pixels a frame).
  const FLINGS = Object.freeze({ sky: [4, 30], far: [24, 16] });
  AR.FINISH_FLINGS = FLINGS;

  // pose: a special-move pose (js/animals/draw-animal.js SKILL_POSES) that needs only the fighter.
  const f = (name, pose, color, fling) => Object.freeze({ name, pose, color, fling });
  AR.FINISHERS = Object.freeze({
    pig: f('Mud Volcano', 'charge', '#8a5a3c', 'sky'),
    chicken: f('Egg Storm', 'throw', '#fff3b0', 'far'),
    lion: f('Pride Roar', 'breath', '#ffb347', 'far'),
    turtle: f('Shell Comet', 'spin', '#5fb36b', 'far'),
    snake: f('Coil Catapult', 'lunge', '#7fd85a', 'sky'),
    shark: f('Tidal Chomp', 'lunge', '#5a9fd8', 'far'),
    frog: f('Lily Pad Launch', 'tongue', '#9be15d', 'sky'),
    porcupine: f('Quill Fireworks', 'spin', '#f1e4c8', 'sky'),
    elephant: f('Trunk Typhoon', 'charge', '#b8b8c8', 'far'),
    flamingo: f('Pink Tornado', 'kick', '#ff8ab3', 'sky'),
    ram: f('Mountain Butt', 'charge', '#f0e6d2', 'far'),
    parrot: f('Feather Fiesta', 'throw', '#ff5a3c', 'sky'),
    crab: f('Moon Pinch', 'pincers', '#e0482f', 'far'),
    unicorn: f('Rainbow Ride', 'bow', '#d8b4ff', 'sky'),
    wolf: f('Moon Howl', 'bark', '#9aa3b5', 'far'),
    scorpion: f('Star Sting', 'sting', '#c8a040', 'sky'),
    dolphin: f('Wave Slam', 'dive', '#5ad8ff', 'far'),
    fish: f('Bubble Blast', 'throw', '#ff9f2e', 'sky'),
    rat: f('Cheese Rush', 'lunge', '#c0c0c0', 'far'),
    ox: f('Plough Through', 'charge', '#8a5a3c', 'far'),
    tiger: f('Jungle Pounce', 'lunge', '#ff9a3c', 'far'),
    rabbit: f('Moon Hop', 'kick', '#ffffff', 'sky'),
    dragon: f('Pearl Inferno', 'breath', '#ff5a3c', 'sky'),
    horse: f('Thousand-Li Kick', 'kick', '#c08a5a', 'far'),
    goat: f('Summit Smash', 'uppercut', '#e6dcc8', 'sky'),
    monkey: f('Banana Barrage', 'throw', '#ffd23c', 'far'),
    dog: f('Loyal Launch', 'bark', '#c8955a', 'sky'),
  });

  AR.finisherOf = (fighter) => AR.FINISHERS[fighter.look?.animal] || AR.FINISHERS.pig;

  AR.finishers = Object.freeze({
    start(winner, loser) {
      Object.assign(winner, { state: 'finishing', attack: null, action: null, vx: 0, cheer: null,
        finish: { frame: 0, move: AR.finisherOf(winner) } });
      winner.facing = loser.x >= winner.x ? 1 : -1;
    },

    strike: (winner) => winner.state === 'finishing' && winner.finish.frame === FINISH.strike,

    // The beaten foe goes flying away from the winner.
    fling(winner, loser) {
      const [side, up] = FLINGS[winner.finish.move.fling];
      Object.assign(loser, { vx: winner.facing * side, vy: -up, grounded: false, platform: null, state: 'ko' });
    },

    done: (winner) => winner.state !== 'finishing' || winner.finish.frame >= FINISH.length,
  });
})(window.AR = window.AR || {});
