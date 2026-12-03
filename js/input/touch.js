// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Touch input for phones and tablets: tracks each finger on the canvas and
// turns it into the same held-buttons format as the keyboard. Several fingers
// at once work (stick + button). Only positions are used; nothing is stored or sent.
// The controls appear once the screen is touched (or straight away on touch devices).
// In fights the full pad shows (t.pad = true); in menus, every touch is
// collected as a tap for the screen to handle (tap an animal to select it).
// A menu tap counts when the finger lifts; a finger that drags up or down
// scrolls the screen instead (as does the mouse wheel).
// Mouse clicks also count as menu taps, without showing the touch controls.
(function (AR) {
  'use strict';

  // Screen pixels -> game coordinates. The canvas shows the whole view
  // (js/core/view.js), scaled by CSS.
  AR.toGameCoords = (clientX, clientY, rect, v = AR.view) => ({
    x: ((clientX - rect.left) * v.w) / rect.width - v.x,
    y: ((clientY - rect.top) * v.h) / rect.height - v.y,
  });

  const DRAG = 12; // game pixels a menu touch must move before it counts as a drag, not a tap

  AR.createTouch = function (canvas, { onBack = () => {}, startActive = false } = {}) {
    const fingers = new Map(); // pointerId -> { control, x, y }
    const tapped = new Set();  // buttons touched since the last step: quick taps still count
    const taps = [];           // menu taps not yet handled, in game coordinates
    const menuPointers = new Map(); // pointerId -> { start, lastY, dragged }: menu touches still down
    let scrolled = 0;          // how far menus were dragged or wheeled since the last step
    const t = { active: startActive, pad: true };

    const where = (e) => AR.toGameCoords(e.clientX, e.clientY, canvas.getBoundingClientRect());
    const menuDown = (e, p) => menuPointers.set(e.pointerId, { start: p, lastY: p.y, dragged: false });

    function down(e) {
      if (e.pointerType === 'mouse' && !t.active) {
        // Desktop players fight with the keyboard, but can click menus.
        if (!t.pad) menuDown(e, where(e));
        return;
      }
      t.active = true;
      e.preventDefault();
      const p = where(e);
      const control = AR.touchTarget(p.x, p.y, { pad: t.pad });
      if (control === 'back') return onBack();
      if (!control) { if (!t.pad) menuDown(e, p); return; }
      fingers.set(e.pointerId, { control, ...p });
      try {
        canvas.setPointerCapture?.(e.pointerId); // keep tracking even if the finger slides off
      } catch { /* not capturable (rare): the control still works while on the canvas */ }
      if (control !== 'stick') tapped.add(control);
    }

    function move(e) {
      const menu = menuPointers.get(e.pointerId);
      if (menu) {
        const { y } = where(e);
        if (Math.abs(y - menu.start.y) > DRAG) menu.dragged = true;
        if (menu.dragged) scrolled += menu.lastY - y; // finger up = the list moves up = scroll down
        menu.lastY = y;
        return;
      }
      const finger = fingers.get(e.pointerId);
      if (!finger) return;
      Object.assign(finger, where(e));
      if (finger.control === 'stick') return;
      // Sliding a thumb from one button onto another presses the new one.
      const over = AR.touchTarget(finger.x, finger.y);
      if (over && over !== 'stick' && over !== 'back' && over !== finger.control) {
        finger.control = over;
        tapped.add(over);
      }
    }

    function up(e) {
      fingers.delete(e.pointerId);
      const menu = menuPointers.get(e.pointerId);
      menuPointers.delete(e.pointerId);
      if (menu && !menu.dragged && e.type === 'pointerup') taps.push(menu.start);
    }

    // The mouse wheel scrolls menus (fights leave it alone).
    function wheel(e) {
      if (t.pad) return;
      e.preventDefault();
      scrolled += Math.sign(e.deltaY) * Math.min(120, Math.abs(e.deltaY));
    }

    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', wheel, { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault()); // no long-press menu

    // How far the thumb pushes the stick, or null when it is not touched.
    t.stickPush = () => {
      const finger = [...fingers.values()].find((f) => f.control === 'stick');
      const { stick } = AR.touchLayout();
      return finger ? { dx: finger.x - stick.x, dy: finger.y - stick.y } : null;
    };

    t.held = () => {
      const held = {};
      for (const id of tapped) held[id] = true;
      for (const f of fingers.values()) if (f.control !== 'stick') held[f.control] = true;
      const push = t.stickPush();
      if (push) {
        for (const [dir, on] of Object.entries(AR.stickDirections(push.dx, push.dy))) if (on) held[dir] = true;
      }
      return held;
    };

    t.takeTaps = () => taps.splice(0);
    t.takeScroll = () => { const s = scrolled; scrolled = 0; return s; };
    t.endStep = () => tapped.clear();
    t.release = () => { // e.g. when the page loses focus
      fingers.clear(); tapped.clear(); menuPointers.clear(); taps.length = 0; scrolled = 0;
    };
    return t;
  };
})(window.AR = window.AR || {});
