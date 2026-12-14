// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The Western zodiac animals that are new to AniRumble. Signs that are already
// animals here reuse them (Taurus the Ox, Leo the Lion, Sagittarius the Horse,
// Capricorn the Goat); signs that are not animals get an animal stand-in:
// Gemini the Parrot (it echoes), Virgo the Unicorn and Libra the Grey Wolf (it
// evens the scales). Aquarius, the water carrier, is the Dolphin. Same format as
// js/animals/roster.js; added to the end of AR.ROSTER.
(function (AR) {
  'use strict';

  const animal = (a) => Object.freeze({ ...a, stats: Object.freeze(a.stats), colors: Object.freeze(a.colors) });

  const WESTERN = [
    animal({
      id: 'ram', name: 'Ram', adjective: 'Woolly', blurb: 'The fiery Ram of Aries, with the Golden Fleece.',
      stats: { hp: 98, power: 1.05, speed: 4.8, jump: 17 },
      colors: { body: '#f2ede0', belly: '#fffaf0', accent: '#6b5444', detail: '#3b2f2a' },
      parts: ['woolCoat', 'ramHorns', 'ramFace'], signature: ['ramHorns', 'woolCoat'],
      special: 'hornUppercut', trait: 'woollyCoat', ult: ['Sheep', 'Stampede'],
    }),
    animal({
      id: 'parrot', name: 'Parrot', adjective: 'Chattering', blurb: 'Gemini, the twins: it copies the foe\'s own special move.',
      stats: { hp: 97, power: 1, speed: 5.6, jump: 19 },
      colors: { body: '#e8322e', belly: '#ffd23c', accent: '#2f7de1', detail: '#f4f1ec' },
      parts: ['parrotTail', 'wings', 'crest', 'hookBeak'], signature: ['hookBeak', 'parrotTail'],
      special: 'mimic', trait: 'quickWit', ult: ['Gemini', 'Echo'],
    }),
    animal({
      id: 'crab', name: 'Crab', adjective: 'Pinching', blurb: "Cancer, the Moon's crab. Catches attacks in its pincers.",
      stats: { hp: 117, power: 1.05, speed: 4.2, jump: 15 },
      colors: { body: '#e0482f', belly: '#f7b48a', accent: '#b52a1c', detail: '#2b0f15' },
      parts: ['crabLegs', 'carapace', 'eyeStalks', 'pincers'], signature: ['pincers', 'eyeStalks'],
      special: 'clawClamp', trait: 'crabShell', ult: ['Lunar', 'Tide'],
    }),
    animal({
      id: 'unicorn', name: 'Unicorn', adjective: 'Shining', blurb: 'Pure as Virgo, shining with starlight. Shakes off poison.',
      stats: { hp: 108, power: 1.1, speed: 5.8, jump: 19 },
      colors: { body: '#f7f4ff', belly: '#ffffff', accent: '#c58cff', detail: '#ffd23c' },
      parts: ['unicornTail', 'unicornMane', 'unicornMuzzle', 'unicornHorn'], signature: ['unicornHorn', 'unicornMane'],
      special: 'hornBeam', trait: 'pureHeart', ult: ['Virgo', 'Radiance'],
    }),
    animal({
      id: 'wolf', name: 'Wolf', adjective: 'Howling', blurb: 'The grey wolf of Libra evens the scales. Toughest when behind.',
      stats: { hp: 112, power: 1.04, speed: 5.6, jump: 18 },
      colors: { body: '#8d939c', belly: '#e4e6ea', accent: '#5b616b', detail: '#2a2d33' },
      parts: ['wolfTail', 'wolfEars', 'wolfSnout'], signature: ['wolfEars', 'wolfTail'],
      special: 'packHowl', trait: 'balance', ult: ['Libra', 'Justice'],
    }),
    animal({
      id: 'scorpion', name: 'Scorpion', adjective: 'Stinging', blurb: 'The Scorpio sting poisons. Deadly against poisoned foes.',
      stats: { hp: 101, power: 1, speed: 5.2, jump: 16 },
      colors: { body: '#c47a2c', belly: '#e8b26a', accent: '#5a2e12', detail: '#ff4f4f' },
      parts: ['crabLegs', 'stingerTail', 'armorBands', 'scorpionClaws'], signature: ['stingerTail'],
      special: 'tailSting', trait: 'lethal', ult: ['Scorpio', 'Venom'],
    }),
    animal({
      id: 'dolphin', name: 'Dolphin', adjective: 'Splashing', blurb: 'Pours out water like Aquarius, the water bearer.',
      stats: { hp: 130, power: 1.1, speed: 5.8, jump: 20 },
      colors: { body: '#5f9fd6', belly: '#dff1ff', accent: '#3b6fa0', detail: '#ffffff' },
      parts: ['dolphinTail', 'dolphinFin', 'dolphinBeak'], signature: ['dolphinFin', 'dolphinTail'],
      special: 'tidalWave', trait: 'echolocation', ult: ['Aquarius', 'Deluge'],
    }),
    animal({
      id: 'fish', name: 'Fish', adjective: 'Finned', blurb: 'One of the two fish of Pisces. Grabs slide right off it.',
      stats: { hp: 81, power: 1, speed: 5.6, jump: 18 },
      colors: { body: '#ff9f2e', belly: '#fff3e0', accent: '#ff5f3a', detail: '#ffffff' },
      parts: ['fishTail', 'fishFin', 'fishLips'], signature: ['fishTail', 'fishFin'],
      special: 'bubbleBurst', trait: 'slippery', ult: ['Pisces', 'Splash'],
    }),
  ];

  AR.ROSTER = Object.freeze([...AR.ROSTER, ...WESTERN]);
})(window.AR = window.AR || {});
