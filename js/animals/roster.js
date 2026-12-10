// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The animal roster: pure data. Stats are compared to an average fighter:
// hp 100, power 1, speed 5, jump 18.
//   adjective - its name as the 2nd animal of a fusion: Chicken -> "Flying" Pig
//   parts     - body parts from js/animals/parts.js that make up its look
//   signature - the parts it passes on when fused into another animal
//   special   - its special move (js/skills/specials.js)
//   trait     - its passive ability (js/skills/traits.js)
//   ult       - ultimate name pieces: 2nd animal's first word + 1st animal's second
//               word, so Pig + Chicken's ultimate is "Sky Meteor"
(function (AR) {
  'use strict';

  const animal = (a) => Object.freeze({ ...a, stats: Object.freeze(a.stats), colors: Object.freeze(a.colors) });

  AR.ROSTER = Object.freeze([
    animal({
      id: 'pig', name: 'Pig', adjective: 'Snorting', blurb: 'Tough and heavy. Hard to knock out.',
      stats: { hp: 135, power: 1.15, speed: 4.8, jump: 16 },
      colors: { body: '#f6a5b8', belly: '#fbd3dc', accent: '#e07a94', detail: '#b8506d' },
      parts: ['curlyTail', 'pigEars', 'snout'], signature: ['curlyTail', 'snout'],
      special: 'mudSlam', trait: 'thickHide', ult: ['Hog', 'Meteor'],
    }),
    animal({
      id: 'chicken', name: 'Chicken', adjective: 'Flying', blurb: 'Light and fragile, but it can jump twice.',
      stats: { hp: 125, power: 1.1, speed: 5.5, jump: 19 },
      colors: { body: '#fdf6e3', belly: '#ffffff', accent: '#f2a33a', detail: '#e23b3b' },
      parts: ['tailFeathers', 'comb', 'wings', 'beak', 'wattle'], signature: ['wings'],
      special: 'eggToss', trait: 'wings', ult: ['Sky', 'Barrage'],
    }),
    animal({
      id: 'lion', name: 'Lion', adjective: 'Roaring', blurb: 'Hits hard and moves fast.',
      stats: { hp: 90, power: 0.95, speed: 5.5, jump: 18 },
      colors: { body: '#e3a64e', belly: '#f6d9a0', accent: '#9a531f', detail: '#3b2412' },
      parts: ['lionTail', 'mane', 'catEars', 'lionMuzzle'], signature: ['mane'],
      special: 'pounce', trait: 'kingsRoar', ult: ['Pride', 'Rampage'],
    }),
    animal({
      id: 'turtle', name: 'Turtle', adjective: 'Armored', blurb: 'Slowest fighter, hard shell, unstoppable spin.',
      stats: { hp: 95, power: 0.8, speed: 3.6, jump: 15 },
      colors: { body: '#a9c46a', belly: '#ece0a6', accent: '#7a5230', detail: '#c99a5e' },
      parts: ['turtleTail', 'shell', 'turtleBeak'], signature: ['shell'],
      special: 'shellSpin', trait: 'hardShell', ult: ['Fortress', 'Cyclone'],
    }),
    animal({
      id: 'snake', name: 'Snake', adjective: 'Venomous', blurb: 'Quickest on the ground, low health.',
      stats: { hp: 95, power: 1.05, speed: 6, jump: 17 },
      colors: { body: '#9b6bd1', belly: '#e9d8f7', accent: '#ffcf3d', detail: '#e23b5a' },
      parts: ['hood', 'stripes', 'snakeSnout', 'fangs', 'tongue'], signature: ['hood', 'stripes'],
      special: 'venomSpit', trait: 'venom', ult: ['Toxic', 'Fang'],
    }),
    animal({
      id: 'shark', name: 'Shark', adjective: 'Jawed', blurb: 'Strong bite, solid all-rounder.',
      stats: { hp: 85, power: 0.95, speed: 5, jump: 17 },
      colors: { body: '#7d93ab', belly: '#eef3f7', accent: '#56687e', detail: '#ffffff' },
      parts: ['sharkTail', 'dorsalFin', 'sharkSnout', 'teeth'], signature: ['dorsalFin'],
      special: 'frenzyBite', trait: 'bloodthirst', ult: ['Blood', 'Frenzy'],
    }),
    animal({
      id: 'frog', name: 'Frog', adjective: 'Leaping', blurb: 'Jumps higher than anyone.',
      stats: { hp: 110, power: 1.05, speed: 5, jump: 19 },
      colors: { body: '#5cc45a', belly: '#dcf2a8', accent: '#2f7d32', detail: '#ff8a8a' },
      parts: ['frogSpots', 'bigEyes', 'wideMouth'], signature: ['bigEyes'],
      special: 'tongueLash', trait: 'springLegs', ult: ['Swamp', 'Lash'],
    }),
    animal({
      id: 'porcupine', name: 'Porcupine', adjective: 'Spiky', blurb: 'Sturdy and spiky, steady speed.',
      stats: { hp: 100, power: 1, speed: 4.6, jump: 17 },
      colors: { body: '#9a7b5f', belly: '#dcc6a8', accent: '#4d3a2a', detail: '#2b0f15' },
      parts: ['quills', 'nose'], signature: ['quills'],
      special: 'quillBurst', trait: 'spikes', ult: ['Needle', 'Storm'],
    }),
    animal({
      id: 'elephant', name: 'Elephant', adjective: 'Trunked', blurb: 'Huge and strong. Sprays water that shoves foes away.',
      stats: { hp: 120, power: 1.05, speed: 3.7, jump: 14 },
      colors: { body: '#9aa3b0', belly: '#c3cad3', accent: '#f2b8c6', detail: '#fffaf0' },
      parts: ['elephantTail', 'elephantEars', 'trunk', 'tusks'], signature: ['trunk', 'elephantEars'],
      special: 'waterSpray', trait: 'tidal', ult: ['Monsoon', 'Flood'],
    }),
    animal({
      id: 'flamingo', name: 'Flamingo', adjective: 'Long-Legged', blurb: 'Long legs kick from far. Flaps up gusts of wind.',
      stats: { hp: 118, power: 1.1, speed: 5.6, jump: 20 },
      colors: { body: '#ff8fb1', belly: '#ffc2d4', accent: '#2b0f15', detail: '#fff3f6' },
      parts: ['flamingoTail', 'wings', 'bentBeak'], signature: ['bentBeak', 'flamingoTail'],
      special: 'wingGust', trait: 'longLegs', ult: ['Pink', 'Gale'],
    }),
  ]);

  AR.animalById = (id) => AR.ROSTER.find((a) => a.id === id);
})(window.AR = window.AR || {});
