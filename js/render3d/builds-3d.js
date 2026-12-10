// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// What each animal stands on and hits with, in 3D: hooves, paws with toes,
// thin bird feet, flippers, claws or an elephant's round toenailed feet, and
// how thick its legs and arms are. This is what keeps a horse looking like a
// horse and a flamingo like a flamingo on the shared cartoon body.
// The body animal (look.animal) decides; the fused-in animal adds its parts.
// Feet and hands are shapes (js/render3d/shapes-3d.js) around the end of the
// limb, facing right: x forward, y up, z towards the camera.
(function (AR) {
  'use strict';

  const { ball, cone, tube } = AR.shapes3d;
  const HOOF = '#3b2a24';
  const NAIL = '#f1e7d4';
  const CLAW = '#fbf4e8';

  const toes = (n, spread, make) => Array.from({ length: n }, (_, i) => make((i - (n - 1) / 2) * spread));

  // Feet: c is the foot colour (the animal's accent), body its body colour.
  const FEET = Object.freeze({
    paw: (c) => [ball([2, 0, 0], [12, 7, 10], c), ...toes(3, 5.5, (z) => ball([11, -1.5, z], 3.6, c))],
    hoof: (c, body) => [ball([3, 7, 0], [9, 4.5, 9], body), ball([3, 0, 0], [10, 7, 9], HOOF)],
    bird: (c) => [
      ...toes(3, 7, (z) => tube([[0, 0, 0], [17, -3, z * 1.1]], 2.4, c)),
      tube([[0, 0, 0], [-9, -3, 0]], 2.2, c),
    ],
    flipper: (c) => [ball([6, -1, 0], [17, 4.5, 13], c)],
    claw: (c) => [ball([2, 0, 0], [12, 7, 10], c), ...toes(3, 6, (z) => cone([11, -1, z], 2.4, 7, [1, -0.2, 0], CLAW))],
    stump: (c, body) => [ball([2, 1, 0], [14, 9, 13], body), ...toes(3, 7, (z) => ball([13, -2, z], 3.6, NAIL))],
  });

  // Hands: the end of the arm (a punch lands with it).
  const HANDS = Object.freeze({
    paw: (c) => [ball([0, 0, 0], 10, c)],
    hoof: (c, body) => [ball([0, 2, 0], [8, 7, 8], body), ball([2, -4, 0], [8, 6, 8], HOOF)],
    wing: (c) => [ball([2, 0, 0], [14, 9, 4], c), ball([10, -2, 0], [7, 5, 3], c)],
    fin: (c) => [ball([2, 0, 0], [13, 6, 9], c)],
    claw: (c) => [ball([0, 0, 0], 9.5, c), ...toes(2, 7, (z) => cone([8, 1, z], 2.2, 7, [1, 0.1, 0], CLAW))],
    stump: (c) => [ball([0, 0, 0], 11.5, c)],
  });

  // Every animal's build. leg / arm: limb thickness (the radius of the rod).
  const FAMILY = Object.freeze({
    hoofed: { feet: 'hoof', hands: 'hoof', leg: 8, arm: 7 },
    heavyHoofed: { feet: 'hoof', hands: 'hoof', leg: 10.5, arm: 9 },
    cat: { feet: 'paw', hands: 'paw', leg: 8.5, arm: 7.5 },
    small: { feet: 'paw', hands: 'paw', leg: 7, arm: 6.5 },
    bird: { feet: 'bird', hands: 'wing', leg: 4, arm: 5.5 },
    longLegged: { feet: 'bird', hands: 'wing', leg: 3.2, arm: 5 },
    sea: { feet: 'flipper', hands: 'fin', leg: 7.5, arm: 6.5 },
    clawed: { feet: 'claw', hands: 'claw', leg: 8, arm: 7 },
    giant: { feet: 'stump', hands: 'stump', leg: 12, arm: 10 },
  });
  const BUILD_OF = Object.freeze({
    pig: 'heavyHoofed', ox: 'heavyHoofed',
    horse: 'hoofed', unicorn: 'hoofed', goat: 'hoofed', ram: 'hoofed',
    lion: 'cat', tiger: 'cat', dog: 'cat', wolf: 'cat', monkey: 'cat', porcupine: 'cat',
    rat: 'small', rabbit: 'small', snake: 'small',
    chicken: 'bird', parrot: 'bird', flamingo: 'longLegged',
    shark: 'sea', dolphin: 'sea', fish: 'sea', frog: 'sea', turtle: 'sea',
    dragon: 'clawed', crab: 'clawed', scorpion: 'clawed',
    elephant: 'giant',
  });
  const DEFAULT = 'cat';

  AR.LIMB_ENDS_3D = Object.freeze({ FEET, HANDS });
  AR.BUILDS_3D = BUILD_OF;

  // An animal's build: { feet, hands, leg, arm } (unknown animals get paws).
  AR.build3d = (animalId) => FAMILY[BUILD_OF[animalId] || DEFAULT];

  // The shapes of a foot and a hand for this look, in its colours.
  AR.limbEnds3d = function (look) {
    const b = AR.build3d(look.animal);
    const c = look.colors;
    return Object.freeze({
      foot: Object.freeze(FEET[b.feet](c.accent, c.body)),
      hand: Object.freeze(HANDS[b.hands](c.body, c.body)),
      leg: b.leg,
      arm: b.arm,
    });
  };
})(window.AR = window.AR || {});
