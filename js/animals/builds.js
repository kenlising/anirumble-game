// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// What each animal stands on and hits with: hooves, paws, thin bird feet,
// flippers, claws, an elephant's round toenailed feet, or (the snake) no legs
// at all but a coiled tail that whips out to kick; and how thick its legs and
// arms are. This keeps a horse looking like a horse and a flamingo like a
// flamingo on the shared cartoon body, in 2D (js/animals/draw-animal.js) and
// 3D (js/render3d/builds-3d.js). The body animal (look.animal) decides.
(function (AR) {
  'use strict';

  // leg / arm: limb thickness (the radius of the rod, in 3D; 2D draws it a bit wider).
  // coil: no legs: it rests on a coiled tail, and kicks with the tail.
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
    serpent: { feet: 'tailTip', hands: 'paw', leg: 10, arm: 6, coil: true },
  });
  const BUILD_OF = Object.freeze({
    pig: 'heavyHoofed', ox: 'heavyHoofed',
    horse: 'hoofed', unicorn: 'hoofed', goat: 'hoofed', ram: 'hoofed',
    lion: 'cat', tiger: 'cat', dog: 'cat', wolf: 'cat', monkey: 'cat', porcupine: 'cat',
    rat: 'small', rabbit: 'small',
    snake: 'serpent',
    chicken: 'bird', parrot: 'bird', flamingo: 'longLegged',
    shark: 'sea', dolphin: 'sea', fish: 'sea', frog: 'sea', turtle: 'sea',
    dragon: 'clawed', crab: 'clawed', scorpion: 'clawed',
    elephant: 'giant',
  });
  const DEFAULT = 'cat';

  AR.BUILDS = BUILD_OF;
  // An animal's build: { feet, hands, leg, arm, coil? } (unknown animals get paws).
  AR.buildOf = (animalId) => FAMILY[BUILD_OF[animalId] || DEFAULT];
})(window.AR = window.AR || {});
