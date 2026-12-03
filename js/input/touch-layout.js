// Where the on-screen touch controls sit, in game coordinates (1280x720).
// Shared by the touch input (what a finger is on) and the touch view (drawing).
(function (AR) {
  'use strict';

  const HIT_SLACK = 1.2; // fingers are imprecise: accept touches a bit outside each circle

  AR.TOUCH_LAYOUT = Object.freeze({
    stick: Object.freeze({ x: 160, y: 560, r: 110, dead: 28 }),
    buttons: Object.freeze([
      Object.freeze({ id: 'light', label: 'PUNCH', x: 1010, y: 630, r: 50 }),
      Object.freeze({ id: 'heavy', label: 'KICK', x: 1125, y: 630, r: 50 }),
      Object.freeze({ id: 'special1', label: 'SP 1', x: 1010, y: 510, r: 42 }),
      Object.freeze({ id: 'special2', label: 'SP 2', x: 1125, y: 510, r: 42 }),
      Object.freeze({ id: 'ultimate', label: 'ULT', x: 1228, y: 560, r: 38 }),
    ]),
    back: Object.freeze({ id: 'back', label: 'BACK', x: 640, y: 676, r: 30 }),
  });

  const within = (c, x, y, slack) => Math.hypot(x - c.x, y - c.y) <= c.r * slack;

  // What a touch at (x, y) lands on: 'stick', a button id, 'back' or null.
  // Without the fight pad (menus), only BACK is a control.
  AR.touchTarget = function (x, y, { pad = true } = {}) {
    const L = AR.TOUCH_LAYOUT;
    if (!pad) return within(L.back, x, y, HIT_SLACK) ? 'back' : null;
    if (within(L.stick, x, y, 1.5)) return 'stick';
    const button = L.buttons.find((b) => within(b, x, y, HIT_SLACK));
    if (button) return button.id;
    return within(L.back, x, y, HIT_SLACK) ? 'back' : null;
  };

  // The name of a control as the player sees it: 'R' on a keyboard, 'SP 1' on
  // touch. Touch controls are player 1's only.
  AR.controlLabel = function (player, action, touch = false) {
    const button = touch && player === 0 && AR.TOUCH_LAYOUT.buttons.find((b) => b.id === action);
    return button ? button.label : AR.keyLabel(player, action);
  };

  // Directions from how far the thumb is pushed from the stick's centre.
  // Up/down need a firmer push, so walking doesn't jump or block by accident.
  AR.stickDirections = (dx, dy, dead = AR.TOUCH_LAYOUT.stick.dead) => ({
    left: dx < -dead, right: dx > dead, up: dy < -dead * 1.6, down: dy > dead * 1.6,
  });
})(window.AR = window.AR || {});
