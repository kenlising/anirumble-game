// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Victory animations: when a round is won, the winner celebrates (in 2D and
// 3D alike, as both draw from AR.animalPose) until the next round starts.
// The match counts the frames (f.cheer, js/core/match.js); it only changes how
// the winner looks, never the fight.
// Each animal has its own way of celebrating:
//   roar  - leans back and roars, both arms out (big cats, wolves, dragons)
//   flap  - hops, flapping its wings (birds)
//   hop   - jumps for joy, arms up (rabbits, frogs, monkeys...)
//   flex  - shows off its muscles (the heavyweights)
//   rear  - rears up on its back legs, front hooves high (horses, goats)
//   spin  - twirls round twice, then strikes a pose (snakes and sea animals)
//   pump  - punches the air (dogs, rats, porcupines and anyone not listed)
(function (AR) {
  'use strict';

  const OF = Object.freeze({
    lion: 'roar', tiger: 'roar', wolf: 'roar', dragon: 'roar',
    chicken: 'flap', parrot: 'flap', flamingo: 'flap',
    rabbit: 'hop', frog: 'hop', monkey: 'hop',
    pig: 'flex', ox: 'flex', elephant: 'flex', turtle: 'flex', crab: 'flex',
    horse: 'rear', unicorn: 'rear', goat: 'rear', ram: 'rear',
    snake: 'spin', shark: 'spin', dolphin: 'spin', fish: 'spin', scorpion: 'spin',
  });
  const SPIN_FRAMES = 42; // two turns, then the pose

  // Each style: frames since the win -> what it changes in the pose
  // (draw-animal.js: lean, bob (down), hand, kick, tuck, spin; both: both arms
  // up; raised: the arm goes up behind the head, not across the face).
  const STYLES = Object.freeze({
    roar: (t) => ({ lean: -0.24, hand: [62, -128], both: true, raised: true, bob: Math.sin(t * 0.9) * 1.2 }),
    flap: (t) => {
      const lift = Math.abs(Math.sin(t * 0.14)) * 16;
      return { bob: -lift, tuck: lift > 9, hand: Math.floor(t / 5) % 2 ? [20, -172] : [52, -122], both: true, raised: true };
    },
    hop: (t) => {
      const lift = Math.abs(Math.sin(t * 0.16)) * 24;
      return { bob: -lift, tuck: lift > 12, hand: [24, -172], both: true, raised: true };
    },
    flex: (t) => ({ lean: -0.06, hand: Math.floor(t / 24) % 2 ? [42, -168] : [52, -156], both: true, raised: true, bob: 2 }),
    rear: (t) => ({ lean: -0.3, hand: [46, -162 + Math.sin(t * 0.3) * 8], both: true, raised: true, bob: -4 }),
    spin: (t) => (t < SPIN_FRAMES ? { spin: (t / SPIN_FRAMES) * Math.PI * 4, hand: [54, -116] } : { lean: -0.1, hand: [26, -174], both: true, raised: true }),
    pump: (t) => ({ lean: -0.06, hand: [24, -176 + Math.abs(Math.sin(t * 0.2)) * 16], bob: -Math.abs(Math.sin(t * 0.2)) * 4, raised: true }),
  });

  AR.VICTORY_STYLES = Object.freeze(Object.keys(STYLES));
  AR.victoryStyleOf = (animalId) => OF[animalId] || 'pump';

  // The winner's pose changes this frame, or null if it isn't celebrating:
  // only once it is standing (a winner still landing from a jump or finishing
  // a punch celebrates when that is done).
  AR.victoryPose = function (f) {
    if (f.cheer == null || !(f.state === 'idle' || f.state === 'walk') || !f.grounded) return null;
    return STYLES[AR.victoryStyleOf(f.look?.animal)](f.cheer);
  };
})(window.AR = window.AR || {});
