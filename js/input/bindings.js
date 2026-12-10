// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Which keyboard keys control the player. Each action can have several keys:
// moving works with W A S D or the arrow keys. Two sets:
//   AR.BINDINGS       - side-on fights: W / up jumps and aims up, S / down blocks and aims low
//   AR.ROAM_BINDINGS  - first and third person: W / S walk forward and back, A / D step round the foe,
//                       so jumping and blocking get keys of their own (Space, V)
// Space jumps and V blocks in both, so one habit works everywhere.
(function (AR) {
  'use strict';

  // The last key of each action is the one shown on screen.
  AR.BINDINGS = Object.freeze({
    left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'],
    jump: ['ArrowUp', 'KeyW', 'Space'], block: ['KeyV', 'ArrowDown', 'KeyS'],
    light: ['KeyF'], heavy: ['KeyG'], special1: ['KeyR'], special2: ['KeyT'], ultimate: ['KeyH'],
  });
  AR.ROAM_BINDINGS = Object.freeze({
    ...AR.BINDINGS, jump: ['Space'], block: ['KeyV'],
  });

  // The key set for a control scheme ('roam': first or third person; anything else: side-on).
  AR.bindingsFor = (scheme) => (scheme === 'roam' ? AR.ROAM_BINDINGS : AR.BINDINGS);

  const NAMES = Object.freeze({ Space: 'SPACE', ArrowUp: 'UP', ArrowDown: 'DOWN', ArrowLeft: 'LEFT', ArrowRight: 'RIGHT' });
  // The key shown on screen for an action, e.g. 'KeyR' -> 'R'.
  AR.keyLabel = (action, scheme) => {
    const code = AR.bindingsFor(scheme)[action].at(-1);
    return NAMES[code] || code.replace('Key', '');
  };

  // Every key the game uses, so the page can stop arrows/space from scrolling.
  AR.allBoundKeys = () => new Set([...Object.values(AR.BINDINGS), ...Object.values(AR.ROAM_BINDINGS)].flat());
})(window.AR = window.AR || {});
