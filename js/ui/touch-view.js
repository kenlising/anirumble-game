// Draws the on-screen touch controls: see-through so the fight shows through,
// brighter while pressed. The stick's knob follows the thumb.
(function (AR) {
  'use strict';

  const D = AR.draw;
  const IDLE = 'rgba(255, 233, 168, 0.18)';
  const PRESSED = 'rgba(90, 216, 255, 0.55)';
  const EDGE = 'rgba(43, 15, 21, 0.55)';

  function circle(ctx, c, r, fill) {
    ctx.fillStyle = fill;
    ctx.strokeStyle = EDGE;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  AR.drawTouchControls = function (ctx, touch, { showBack = false } = {}) {
    const L = AR.TOUCH_LAYOUT;
    const held = touch.held();
    if (showBack) circle(ctx, L.back, L.back.r, IDLE);
    if (showBack) D.text(ctx, L.back.label, L.back.x, L.back.y + 5, { size: 14 });
    if (!touch.pad) return; // menus are tapped directly

    const push = touch.stickPush();
    circle(ctx, L.stick, L.stick.r, IDLE);
    const reach = push ? Math.min(1, L.stick.r / Math.max(1, Math.hypot(push.dx, push.dy))) : 0;
    const knob = { x: L.stick.x + (push ? push.dx * reach : 0), y: L.stick.y + (push ? push.dy * reach : 0) };
    circle(ctx, knob, 44, push ? PRESSED : IDLE);

    for (const b of L.buttons) {
      circle(ctx, b, b.r, held[b.id] ? PRESSED : IDLE);
      D.text(ctx, b.label, b.x, b.y + 6, { size: b.r > 40 ? 17 : 14 });
    }
  };
})(window.AR = window.AR || {});
