// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// How animals are grouped on the select screen and in the Fusion Dex (one tab
// each). An animal can be in more than one group: the zodiac's Snake, Pig and
// Rooster are the original fighters. `labels` renames a tile in that group
// only (the Chicken is the Rooster in the Chinese zodiac).
(function (AR) {
  'use strict';

  const group = (g) => Object.freeze({ labels: {}, ...g, animals: Object.freeze(g.animals) });

  AR.ANIMAL_GROUPS = Object.freeze([
    group({
      id: 'originals', name: 'ORIGINALS',
      animals: ['pig', 'chicken', 'lion', 'turtle', 'snake', 'shark', 'frog', 'porcupine'],
    }),
    group({
      id: 'chinese', name: 'CHINESE ZODIAC',
      animals: ['rat', 'ox', 'tiger', 'rabbit', 'dragon', 'snake', 'horse', 'goat', 'monkey', 'chicken', 'dog', 'pig'],
      labels: Object.freeze({ chicken: 'Rooster' }),
    }),
  ]);

  // The first group an animal is in (where a picker starts when it shows that animal).
  AR.groupOf = (id) => Math.max(0, AR.ANIMAL_GROUPS.findIndex((g) => g.animals.includes(id)));
})(window.AR = window.AR || {});
