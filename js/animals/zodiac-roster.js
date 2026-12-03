// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The Chinese zodiac animals that are new to AniRumble (the zodiac's Snake,
// Pig and Rooster are the original Snake, Pig and Chicken). Same format as
// js/animals/roster.js; added to the end of AR.ROSTER.
(function (AR) {
  'use strict';

  const animal = (a) => Object.freeze({ ...a, stats: Object.freeze(a.stats), colors: Object.freeze(a.colors) });

  const ZODIAC = [
    animal({
      id: 'rat', name: 'Rat', adjective: 'Sneaky', blurb: 'Tiny and quick. Specials recharge fast.',
      stats: { hp: 85, power: 0.95, speed: 6.3, jump: 18 },
      colors: { body: '#9e9aa6', belly: '#e6dde4', accent: '#f2a7b5', detail: '#3b3340' },
      parts: ['ratTail', 'roundEars', 'whiskers'], signature: ['roundEars', 'ratTail'],
      special: 'gnaw', trait: 'scavenger', ult: ['Gutter', 'Swarm'],
    }),
    animal({
      id: 'ox', name: 'Ox', adjective: 'Horned', blurb: 'Huge and slow. Shrugs off knockback.',
      stats: { hp: 115, power: 0.95, speed: 3.9, jump: 15 },
      colors: { body: '#6b4a3a', belly: '#c9a98a', accent: '#e8dcc0', detail: '#d9a441' },
      parts: ['tuftTail', 'oxHorns', 'noseRing'], signature: ['oxHorns'],
      special: 'bullRush', trait: 'steadfast', ult: ['Stampede', 'Charge'],
    }),
    animal({
      id: 'tiger', name: 'Tiger', adjective: 'Prowling', blurb: 'Fierce claws. Hits harder when hurt.',
      stats: { hp: 90, power: 1, speed: 5.6, jump: 18 },
      colors: { body: '#f08a24', belly: '#fff3e0', accent: '#2b1a12', detail: '#ffffff' },
      parts: ['tigerTail', 'tigerStripes', 'catEars', 'tigerMuzzle'], signature: ['tigerStripes'],
      special: 'clawSwipe', trait: 'ferocity', ult: ['Jungle', 'Claws'],
    }),
    animal({
      id: 'rabbit', name: 'Rabbit', adjective: 'Hopping', blurb: 'Fragile but fast, with huge jumps.',
      stats: { hp: 100, power: 1.05, speed: 6, jump: 21 },
      colors: { body: '#f4f1ec', belly: '#ffffff', accent: '#f7a8c0', detail: '#8a6d5a' },
      parts: ['puffTail', 'longEars', 'buckTeeth'], signature: ['longEars'],
      special: 'thumpKick', trait: 'nimble', ult: ['Moon', 'Thump'],
    }),
    animal({
      id: 'dragon', name: 'Dragon', adjective: 'Fiery', blurb: 'Breathes fire. Scales shrug off shots.',
      stats: { hp: 120, power: 1.1, speed: 4.7, jump: 17 },
      colors: { body: '#d7322e', belly: '#ffd23c', accent: '#2f9e6e', detail: '#ffd23c' },
      parts: ['dragonSpines', 'antlers', 'dragonWhiskers'], signature: ['antlers', 'dragonWhiskers'],
      special: 'fireball', trait: 'dragonScales', ult: ['Celestial', 'Inferno'],
    }),
    animal({
      id: 'horse', name: 'Horse', adjective: 'Galloping', blurb: 'Fast and sturdy. Ultimate charges quickly.',
      stats: { hp: 120, power: 1.1, speed: 6, jump: 17 },
      colors: { body: '#8b5a2b', belly: '#d9b48a', accent: '#2b1a12', detail: '#f4f1ec' },
      parts: ['horseTail', 'horseMane', 'longMuzzle'], signature: ['horseMane', 'horseTail'],
      special: 'buck', trait: 'stamina', ult: ['Thunder', 'Gallop'],
    }),
    animal({
      id: 'goat', name: 'Goat', adjective: 'Bearded', blurb: 'Stubborn climber. Rams through blocks.',
      stats: { hp: 95, power: 1.05, speed: 4.9, jump: 18 },
      colors: { body: '#e9e2d0', belly: '#ffffff', accent: '#8a7560', detail: '#6b5b4b' },
      parts: ['goatTail', 'curledHorns', 'goatBeard'], signature: ['curledHorns', 'goatBeard'],
      special: 'headbutt', trait: 'sureFooted', ult: ['Summit', 'Ram'],
    }),
    animal({
      id: 'monkey', name: 'Monkey', adjective: 'Cheeky', blurb: 'Tricky and agile. Slows enemy specials.',
      stats: { hp: 95, power: 1, speed: 5.6, jump: 19 },
      colors: { body: '#8b5e3c', belly: '#f2d4b0', accent: '#5a3a24', detail: '#5a3a24' },
      parts: ['monkeyTail', 'monkeyEars', 'monkeyFace'], signature: ['monkeyTail'],
      special: 'bananaPeel', trait: 'prankster', ult: ['Trickster', 'Havoc'],
    }),
    animal({
      id: 'dog', name: 'Dog', adjective: 'Loyal', blurb: 'Steady all-rounder that slowly heals.',
      stats: { hp: 120, power: 1.1, speed: 5.4, jump: 17 },
      colors: { body: '#d9a066', belly: '#fff1d8', accent: '#7a4a2a', detail: '#2b0f15' },
      parts: ['waggyTail', 'floppyEars', 'dogSnout'], signature: ['floppyEars', 'waggyTail'],
      special: 'bark', trait: 'loyalHeart', ult: ['Guardian', 'Howl'],
    }),
  ];

  AR.ROSTER = Object.freeze([...AR.ROSTER, ...ZODIAC]);
})(window.AR = window.AR || {});
