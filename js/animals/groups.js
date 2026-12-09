// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// How animals are grouped: the sections of the select screen's scrolling list
// and the tabs of the Fusion Dex. An animal can be in more than one group: the
// zodiacs reuse the classic animals (the Chinese zodiac's Snake, Pig and
// Rooster, the Western zodiac's Lion...). `labels` renames a tile in that
// group only (the Chicken is the Rooster in the Chinese zodiac). `short` is the
// name on the Dex's small tabs.
(function (AR) {
  'use strict';

  const group = (g) => Object.freeze({ labels: {}, ...g, animals: Object.freeze(g.animals) });

  AR.ANIMAL_GROUPS = Object.freeze([
    group({
      id: 'classic', name: 'CLASSIC ANIMALS', short: 'CLASSIC',
      animals: ['pig', 'chicken', 'lion', 'turtle', 'snake', 'shark', 'frog', 'porcupine', 'elephant', 'flamingo'],
    }),
    group({
      id: 'chinese', name: 'CHINESE ZODIAC', short: 'CHINESE',
      animals: ['rat', 'ox', 'tiger', 'rabbit', 'dragon', 'snake', 'horse', 'goat', 'monkey', 'chicken', 'dog', 'pig'],
      labels: Object.freeze({ chicken: 'Rooster' }),
    }),
    // In order from Aries to Pisces (see js/animals/western-roster.js for the stand-ins).
    group({
      id: 'western', name: 'WESTERN ZODIAC', short: 'WESTERN',
      animals: ['ram', 'ox', 'parrot', 'crab', 'lion', 'unicorn', 'wolf', 'scorpion', 'horse', 'goat', 'dolphin', 'fish'],
      labels: Object.freeze({ ox: 'Bull' }),
    }),
  ]);

  // The first group an animal is in (where a picker starts when it shows that animal).
  AR.groupOf = (id) => Math.max(0, AR.ANIMAL_GROUPS.findIndex((g) => g.animals.includes(id)));
})(window.AR = window.AR || {});
