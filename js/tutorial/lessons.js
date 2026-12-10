// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The lessons of How to play, in order: pure data. Each lesson:
//   title - its name on the lesson panel
//   say   - (k, touch) -> one or two lines to show. k(action) names the control
//           as the player sees it: a key ('F'), or a touch button ('PUNCH').
//   stat, goal - done once the player has done `stat` `goal` times (see the
//           counts in js/tutorial/tutorial-play.js); walked is in pixels
//   dummy - 'attack': the dummy walks up and punches (else it stands still)
//   fullMeter - the ultimate meter is kept full for this lesson
//   final - the last lesson: punch to go and pick animals
(function (AR) {
  'use strict';

  const lesson = (l) => Object.freeze(l);

  // The player is a fusion, so both specials can be tried: the Lion with the Chicken fused in.
  AR.TUTORIAL_PICKS = Object.freeze([
    Object.freeze({ base: 'lion', extra: 'chicken', skin: 'classic' }),
    Object.freeze({ base: 'pig', extra: null, skin: 'classic' }),
  ]);

  AR.LESSONS = Object.freeze([
    lesson({
      title: 'Move', stat: 'walked', goal: 300,
      say: (k, touch) => [touch ? 'Push the stick left and right to walk.' : `Walk with ${k('left')} and ${k('right')} (or the arrow keys).`],
    }),
    lesson({
      title: 'Dash', stat: 'dashes', goal: 2,
      say: (k, touch) => (touch ? ['Flick the stick the same way twice, quickly, to dash.']
        : [`Tap ${k('right')} twice, quickly, to dash.`, `${k('left')} twice dashes back, away from danger.`]),
    }),
    lesson({
      title: 'Jump', stat: 'jumps', goal: 2,
      say: (k, touch) => [touch ? 'Tap JUMP to jump.' : `Press ${k('jump')} (or W) to jump.`, 'In the air, press it again if you can double jump.'],
    }),
    lesson({
      title: 'Platforms', stat: 'platforms', goal: 1,
      say: () => ['Jump up onto a floating platform.', 'You jump up through it from below, and land on top.'],
    }),
    lesson({
      title: 'Drop down', stat: 'drops', goal: 1,
      say: (k, touch) => [touch ? 'On a platform, pull the stick down twice, quickly, to drop through it.'
        : `On a platform, tap ${k('down')} twice, quickly, to drop through it.`, 'Or just walk off the end.'],
    }),
    lesson({
      title: 'Punch', stat: 'punches', goal: 3,
      say: (k) => [`Walk up to the dummy and punch it with ${k('light')}.`, 'Punches are quick.'],
    }),
    lesson({
      title: 'Kick', stat: 'kicks', goal: 2,
      say: (k) => [`Kick with ${k('heavy')}.`, 'Slower than a punch, but it hits harder and reaches farther.'],
    }),
    lesson({
      title: 'High and low', stat: 'aimed', goal: 2,
      say: (k, touch) => [touch ? 'Hold the stick up or down as you punch or kick.' : `Hold ${k('up')} or ${k('down')} as you punch or kick.`,
        'Up: uppercut or high kick. Down: crouch and hit low.'],
    }),
    lesson({
      title: 'Block', stat: 'blocks', goal: 3, dummy: 'attack',
      say: (k, touch) => ['The dummy fights back now!',
        touch ? 'Hold BLOCK to block its punches.' : `Hold ${k('block')} (or S) to block its punches.`],
    }),
    lesson({
      title: 'Special move', stat: 'special1', goal: 1,
      say: (k) => [`Press ${k('special1')} for your special move.`, 'Specials need a moment to recharge after each use.'],
    }),
    lesson({
      title: 'Fusion', stat: 'special2', goal: 1,
      say: (k) => ['You are a FUSION: a Lion with a Chicken fused in.',
        `So you have the Chicken's special too: press ${k('special2')}.`],
    }),
    lesson({
      title: 'Ultimate', stat: 'ultimates', goal: 1, fullMeter: true,
      say: (k) => ['Landing hits fills your ultimate meter (under your health).', `It is full now: press ${k('ultimate')}!`],
    }),
    lesson({
      title: 'Your turn', final: true,
      say: (k) => ['Pick a BODY animal, then a second animal to fuse in.', `Press ${k('light')} to choose your own fusion!`],
    }),
  ]);
})(window.AR = window.AR || {});
