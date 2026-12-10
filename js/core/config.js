// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Game-wide settings. Every file reads these instead of hard-coding numbers.
(function (AR) {
  'use strict';

  // Shown on the title screen. (The full terms are in LICENSE.)
  AR.COPYRIGHT = '© 2026 kenlising. All rights reserved.';

  AR.config = Object.freeze({
    WIDTH: 1280,
    HEIGHT: 720,
    GROUND_Y: 600,          // y position of the arena floor
    WALL_MARGIN: 20,        // gap between fighters and the screen edge
    GRAVITY: 0.9,           // pixels per frame, added to falling speed each frame
    STEP: 1 / 60,           // game logic runs at a fixed 60 updates per second
    MAX_STEPS_PER_FRAME: 5, // safety cap so a slow frame can't freeze the game
    METER_MAX: 100,         // ultimate meter size
    ULT_FREEZE: 45,         // frames the action pauses while an ultimate is announced
    PLAYER_COLORS: Object.freeze(['#ff6b5a', '#5ab4ff']), // player 1 red, player 2 blue
    // Floating platforms, the same on every stage (stages only change their look),
    // so every fight plays the same anywhere. Fighters jump up through them, land
    // on them, walk off their ends, and tap down twice to drop through.
    // y is the top surface. Every fighter, even the slowest, lowest jumper,
    // can jump onto a side one from the floor and hop across from there onto
    // the middle one (tests/platforms.test.js checks every fusion).
    PLATFORMS: Object.freeze([
      Object.freeze({ x1: 150, x2: 400, y: 512 }),
      Object.freeze({ x1: 460, x2: 820, y: 428 }),
      Object.freeze({ x1: 880, x2: 1130, y: 512 }),
    ]),
  });
})(window.AR = window.AR || {});
