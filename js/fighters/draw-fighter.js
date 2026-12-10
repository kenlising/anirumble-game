// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Draws a fighter: ground shadow, ultimate aura, its animal body, skill
// extras (the frog's tongue), poison bubbles, a player tag (P1, CPU...), a guard
// bar while their block is being worn down, and (debug) boxes.
(function (AR) {
  'use strict';

  function drawBoxes(ctx, f) {
    const hurt = AR.combat.hurtbox(f);
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#3cf';
    ctx.strokeRect(hurt.x, hurt.y, hurt.w, hurt.h);
    const hit = AR.combat.activeHitbox(f);
    if (hit) {
      ctx.fillStyle = 'rgba(255, 40, 40, 0.45)';
      ctx.fillRect(hit.x, hit.y, hit.w, hit.h);
    }
  }

  function drawAura(ctx, f) {
    ctx.fillStyle = `rgba(255, 210, 60, ${0.3 + Math.sin(f.age * 0.5) * 0.15})`;
    ctx.beginPath();
    ctx.ellipse(f.x, f.y - 80, 70, 100, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPoison(ctx, f) {
    for (let i = 0; i < 3; i++) {
      const rise = (f.age * 1.5 + i * 20) % 60;
      AR.draw.circle(ctx, f.x - 20 + i * 20, f.y - f.h - rise, 6 - rise / 15, 'rgba(155, 225, 93, 0.8)');
    }
  }

  // Shrinks as blocked hits wear the guard down; red when about to break.
  function drawGuard(ctx, f) {
    const left = 1 - f.guard / AR.GUARD.MAX;
    AR.draw.bar(ctx, f.x - 40, f.y - f.h - 30, 80, 8, left, { fill: left < 0.35 ? '#ff5a3c' : '#7fd8ff' });
  }

  // tag: { text, color } shown above the head, short so close fighters' tags don't collide.
  // platforms: where the shadow falls (on a platform below, or the floor).
  AR.drawFighter = function (ctx, f, showBoxes = false, tag = null, platforms = []) {
    const acting = f.state === 'special' ? f.action : null;
    const under = AR.physics.surfaceBelow(f.x, f.y, platforms);
    AR.draw.shadow(ctx, f.x, under, f.w, under - f.y);
    if (acting && acting.armor) drawAura(ctx, f);
    AR.drawAnimal(ctx, f);
    AR.drawFighterExtras(ctx, f, showBoxes, tag);
  };

  // Everything drawn over the animal: skill extras, poison, guard bar, tag and
  // (debug) boxes. The 3D mode draws these over its 3D animals too.
  AR.drawFighterExtras = function (ctx, f, showBoxes = false, tag = null) {
    const acting = f.state === 'special' ? f.action : null;
    if (acting && acting.skill.draw) acting.skill.draw(ctx, f, acting);
    if (f.poison) drawPoison(ctx, f);
    if (f.guard > 0 && f.state !== 'ko') drawGuard(ctx, f);
    if (tag && f.state !== 'ko') AR.draw.text(ctx, tag.text, f.x, f.y - f.h - 40, { size: 22, fill: tag.color });
    if (showBoxes) drawBoxes(ctx, f);
  };
})(window.AR = window.AR || {});
