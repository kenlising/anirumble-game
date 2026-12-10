// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Where the on-screen touch controls sit, in game coordinates (1280x720).
// Shared by the touch input (what a finger is on) and the touch view (drawing).
// On wider or taller screens (js/core/view.js) they move with the screen's
// edges: the stick stays in the bottom-left corner, the buttons bottom-right.
(function (AR) {
  'use strict';

  const HIT_SLACK = 1.2; // fingers are imprecise: accept touches a bit outside each circle

  AR.TOUCH_LAYOUT = Object.freeze({
    stick: Object.freeze({ x: 165, y: 560, r: 120, dead: 28 }),
    buttons: Object.freeze([
      Object.freeze({ id: 'light', label: 'PUNCH', x: 995, y: 630, r: 58 }),
      Object.freeze({ id: 'heavy', label: 'KICK', x: 1130, y: 630, r: 58 }),
      Object.freeze({ id: 'special1', label: 'SP 1', x: 995, y: 500, r: 48 }),
      Object.freeze({ id: 'special2', label: 'SP 2', x: 1130, y: 500, r: 48 }),
      Object.freeze({ id: 'ultimate', label: 'ULT', x: 1228, y: 565, r: 44 }),
      Object.freeze({ id: 'jump', label: 'JUMP', x: 866, y: 512, r: 50 }),
      Object.freeze({ id: 'block', label: 'BLOCK', x: 862, y: 640, r: 50 }),
    ]),
    back: Object.freeze({ id: 'back', label: 'BACK', x: 640, y: 676, r: 34 }),
  });

  // The layout for a view: every control keeps its distance from the bottom
  // edge, and from the left edge (stick) or right edge (buttons).
  let fitted = null;
  AR.touchLayout = function (v = AR.view) {
    const key = `${v.x},${v.y}`;
    if (fitted?.key === key) return fitted.layout;
    const L = AR.TOUCH_LAYOUT;
    const move = (c, dx) => Object.freeze({ ...c, x: c.x + dx, y: c.y + v.y });
    const layout = Object.freeze({
      stick: move(L.stick, -v.x),
      buttons: Object.freeze(L.buttons.map((b) => move(b, v.x))),
      back: move(L.back, 0),
    });
    fitted = { key, layout };
    return layout;
  };

  const within = (c, x, y, slack) => Math.hypot(x - c.x, y - c.y) <= c.r * slack;

  // What a touch at (x, y) lands on: 'stick', a button id, 'back' or null.
  // Without the fight pad (menus) nothing is a control: the screen handles
  // every tap itself (including its own BACK button).
  AR.touchTarget = function (x, y, { pad = true } = {}) {
    const L = AR.touchLayout();
    if (!pad) return null;
    if (within(L.stick, x, y, 1.5)) return 'stick';
    const button = L.buttons.find((b) => within(b, x, y, HIT_SLACK));
    if (button) return button.id;
    return within(L.back, x, y, HIT_SLACK) ? 'back' : null;
  };

  // The name of a control as the player sees it: 'R' on a keyboard, 'SP 1' on touch.
  AR.controlLabel = function (action, touch = false, scheme = null) {
    const button = touch && AR.TOUCH_LAYOUT.buttons.find((b) => b.id === action);
    return button ? button.label : AR.keyLabel(action, scheme);
  };

  // Directions from how far the thumb is pushed from the stick's centre.
  // Up/down (aiming high or low) need a firmer push, so walking doesn't aim by accident.
  AR.stickDirections = (dx, dy, dead = AR.TOUCH_LAYOUT.stick.dead) => ({
    left: dx < -dead, right: dx > dead, up: dy < -dead * 1.6, down: dy > dead * 1.6,
  });
})(window.AR = window.AR || {});
