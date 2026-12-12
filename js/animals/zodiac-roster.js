// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The Chinese zodiac animals that are new to AniRumble (the zodiac's Snake,
// Pig and Rooster are the original Snake, Pig and Chicken). Same format as
// js/animals/roster.js; added to the end of AR.ROSTER.
(function (AR) {
  'use strict';

  const animal = (a) => Object.freeze({ ...a, stats: Object.freeze(a.stats), colors: Object.freeze(a.colors) });

  const ZODIAC = [
    animal({
      id: 'rat', name: 'Rat', adjective: 'Sneaky', blurb: "Won the Great Race by riding the Ox. Steals the foe's meter.",
      stats: { hp: 81, power: 0.95, speed: 6.3, jump: 18 },
      colors: { body: '#9e9aa6', belly: '#e6dde4', accent: '#f2a7b5', detail: '#3b3340' },
      parts: ['ratTail', 'roundEars', 'ratSnout', 'whiskers'], signature: ['roundEars', 'ratTail'],
      special: 'gnaw', trait: 'scavenger', ult: ['Zodiac', 'Race'],
    }),
    animal({
      id: 'ox', name: 'Ox', adjective: 'Horned', blurb: 'The hard-working Ox, and Taurus the Bull. Hard to push.',
      stats: { hp: 111, power: 0.95, speed: 3.9, jump: 15 },
      colors: { body: '#6b4a3a', belly: '#c9a98a', accent: '#e8dcc0', detail: '#d9a441' },
      parts: ['tuftTail', 'oxHorns', 'noseRing'], signature: ['oxHorns'],
      special: 'bullRush', trait: 'steadfast', ult: ['Taurus', 'Stampede'],
    }),
    animal({
      id: 'tiger', name: 'Tiger', adjective: 'Prowling', blurb: 'The brave Tiger. Hits harder when hurt.',
      stats: { hp: 92, power: 1, speed: 5.6, jump: 18 },
      colors: { body: '#f08a24', belly: '#fff3e0', accent: '#2b1a12', detail: '#ffffff' },
      parts: ['tigerTail', 'tigerStripes', 'catEars', 'tigerMuzzle'], signature: ['tigerStripes'],
      special: 'clawSwipe', trait: 'ferocity', ult: ['Valiant', 'Claws'],
    }),
    animal({
      id: 'rabbit', name: 'Rabbit', adjective: 'Hopping', blurb: 'The lucky Jade Rabbit of the Moon. Vaults over its foes.',
      stats: { hp: 110, power: 1.05, speed: 6, jump: 21 },
      colors: { body: '#f4f1ec', belly: '#ffffff', accent: '#f7a8c0', detail: '#8a6d5a' },
      parts: ['puffTail', 'longEars', 'buckTeeth'], signature: ['longEars'],
      special: 'thumpKick', trait: 'nimble', ult: ['Jade Moon', 'Hop'],
    }),
    animal({
      id: 'dragon', name: 'Dragon', adjective: 'Fiery', blurb: 'Celestial Dragon chasing its flaming pearl. Shrugs off shots.',
      stats: { hp: 92, power: 1.05, speed: 4.7, jump: 17 },
      colors: { body: '#d7322e', belly: '#ffd23c', accent: '#2f9e6e', detail: '#ffd23c' },
      parts: ['dragonTail', 'dragonSpines', 'dragonMane', 'antlers', 'bellyPlates', 'dragonSnout', 'dragonWhiskers'], signature: ['antlers', 'dragonWhiskers'],
      special: 'fireball', trait: 'dragonScales', ult: ['Celestial', 'Pearl'],
    }),
    animal({
      id: 'horse', name: 'Horse', adjective: 'Galloping', blurb: 'The Thousand-Li Horse of China, and Sagittarius the archer.',
      stats: { hp: 110, power: 1.1, speed: 6, jump: 17 },
      colors: { body: '#8b5a2b', belly: '#d9b48a', accent: '#2b1a12', detail: '#f4f1ec' },
      parts: ['horseTail', 'horseMane', 'longMuzzle'], signature: ['horseMane', 'horseTail'],
      // In both zodiacs: the special is Sagittarius' bow, the ultimate the
      // Chinese legend of the horse that gallops a thousand li a day.
      special: 'archerArrow', trait: 'stamina', ult: ['Thousand-Li', 'Volley'],
    }),
    animal({
      id: 'goat', name: 'Goat', adjective: 'Bearded', blurb: 'The gentle Goat, and Capricorn the climber. Rams through blocks.',
      stats: { hp: 102, power: 1.05, speed: 4.9, jump: 18 },
      colors: { body: '#e9e2d0', belly: '#ffffff', accent: '#8a7560', detail: '#6b5b4b' },
      parts: ['goatTail', 'curledHorns', 'goatBeard'], signature: ['curledHorns', 'goatBeard'],
      special: 'headbutt', trait: 'sureFooted', ult: ['Capricorn', 'Summit'],
    }),
    animal({
      id: 'monkey', name: 'Monkey', adjective: 'Cheeky', blurb: 'Tricky like the Monkey King. Slows enemy specials.',
      stats: { hp: 123, power: 1, speed: 5.6, jump: 19 },
      colors: { body: '#8b5e3c', belly: '#f2d4b0', accent: '#5a3a24', detail: '#5a3a24' },
      parts: ['monkeyTail', 'monkeyEars', 'monkeyFace'], signature: ['monkeyTail'],
      special: 'bananaPeel', trait: 'prankster', ult: ['Monkey King', 'Havoc'],
    }),
    animal({
      id: 'dog', name: 'Dog', adjective: 'Loyal', blurb: 'The loyal guard Dog. Slowly heals.',
      stats: { hp: 120, power: 1.1, speed: 5.4, jump: 17 },
      colors: { body: '#d9a066', belly: '#fff1d8', accent: '#7a4a2a', detail: '#2b0f15' },
      parts: ['waggyTail', 'floppyEars', 'dogSnout'], signature: ['floppyEars', 'waggyTail'],
      special: 'bark', trait: 'loyalHeart', ult: ['Guardian', 'Howl'],
    }),
  ];

  AR.ROSTER = Object.freeze([...AR.ROSTER, ...ZODIAC]);
})(window.AR = window.AR || {});
