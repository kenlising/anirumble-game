// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// One shared skeleton for every animal: legs, body, belly, head, eye, arm.
// The fighter's state picks a pose; the animal's parts are layered on top.
(function (AR) {
  'use strict';

  const D = AR.draw;
  // Skeleton anchor points (facing right, feet at 0,0).
  const RIG = Object.freeze({
    body: { x: 0, y: -72, rx: 34, ry: 42 },
    head: { x: 10, y: -128, r: 30 },
    hips: [-13, 13],
    hipY: -38,
    shoulder: [6, -96],
    hand: [26, -70],
  });
  const FLASH = Object.freeze({ body: '#fff', belly: '#fff', accent: '#fff', detail: '#fff' });

  const CROUCH_DROP = 30; // how far a crouching attack lowers the body
  // Body lean while winding up and while the hit is out, by where the attack aims.
  const LEANS = Object.freeze({ mid: [0.04, 0.12], up: [-0.04, -0.2], low: [0.08, 0.22] });

  // Where a leg's foot goes (posed coordinates, facing right): i 0 is the far leg, 1 the near (kicking) one.
  function footOf(p, hx, i) {
    if (p.kick && i === 1) return p.kick;
    if (p.tuck) return [hx + 10, -16];
    if (p.crouch) return [hx + (i ? 20 : -16), -p.crouch]; // knees bent, feet still on the floor
    return [hx + p.swing * (i === 0 ? -1 : 1), 0];
  }

  // How the body is posed this frame.
  function poseOf(f) {
    const p = { lean: 0, bob: 0, swing: 0, tuck: false, lying: false, hand: RIG.hand, kick: null, spin: 0, crouch: 0 };
    switch (f.state) {
      case 'idle': p.bob = Math.sin(f.age * 0.08) * 2; break;
      case 'walk': p.swing = Math.sin(f.age * 0.25) * 12; p.bob = -Math.abs(Math.sin(f.age * 0.25)) * 3; break;
      case 'dash': p.lean = f.dash.dir === f.facing ? 0.35 : -0.2; p.swing = Math.sin(f.age * 0.6) * 16; break; // in, or backing off
      case 'air': p.tuck = true; break;
      case 'takeoff': p.crouch = p.bob = 8; break; // bends its knees to jump
      case 'block':
      case 'blockstun': p.hand = [30, -112]; p.lean = -0.05; break;
      case 'hitstun': p.lean = -0.25; break;
      case 'ko': p.lying = f.grounded; p.lean = -0.4; p.tuck = !f.grounded; break;
      case 'attack': {
        const { box, kind, aim, crouch } = f.attack.move;
        const active = AR.combat.activeHitbox(f) !== null;
        // Crouching moves lower the whole body; the hand or foot still reaches the hitbox.
        p.crouch = crouch && f.grounded ? CROUCH_DROP : 0;
        p.bob = p.crouch;
        const target = [box.x + box.w * (active ? 1 : 0.45), -(box.y - box.h / 2) - p.bob];
        if (kind === 'kick') p.kick = target; else p.hand = target;
        p.lean = (LEANS[aim] || LEANS.mid)[active ? 1 : 0]; // uppercuts and high kicks lean back
        p.tuck = !f.grounded;
        break;
      }
      case 'special': Object.assign(p, SKILL_POSES[f.action.pose ?? f.action.skill.pose](f)); break; // a.pose: Mimic's copied pose
    }
    return p;
  }

  // Body poses for special moves (named by each special's `pose`).
  const SKILL_POSES = Object.freeze({
    throw: () => ({ hand: [44, -128], lean: 0.08 }),
    lunge: () => ({ hand: [52, -100], lean: 0.3 }),
    tongue: () => ({ lean: 0.12 }),
    spin: (f) => ({ tuck: true, spin: f.age * 0.7 }),
    dive: (f) => ({ tuck: true, lean: f.vy > 0 ? 0.4 : -0.2 }),
    charge: () => ({ lean: 0.4, hand: [40, -82] }),
    swipe: (f) => ({ lean: 0.1, hand: Math.floor(f.action.frame / 8) % 2 ? [48, -80] : [46, -130] }),
    kick: () => ({ tuck: true, kick: [72, -62], lean: -0.15 }),
    breath: () => ({ lean: 0.15, hand: [8, -84] }),
    bow: () => ({ lean: -0.05, hand: [56, -118] }),
    bark: () => ({ lean: -0.08, hand: [12, -80] }),
    uppercut: () => ({ lean: -0.3, hand: [34, -160], tuck: true }),
    flap: (f) => ({ lean: -0.05, hand: Math.floor(f.action.frame / 5) % 2 ? [20, -150] : [40, -110] }),
    sting: () => ({ lean: 0.25, hand: [36, -96] }),
    pincers: () => ({ lean: -0.1, hand: [44, -146] }),
  });
  AR.SKILL_POSES = SKILL_POSES;
  // The same pose drives the 3D models (js/render3d/animal-model.js).
  AR.animalPose = poseOf;
  AR.animalFoot = footOf;
  AR.ANIMAL_RIG = RIG;

  function drawLegs(ctx, p, c) {
    RIG.hips.forEach((hx, i) => {
      const foot = footOf(p, hx, i);
      D.line(ctx, hx, RIG.hipY, foot[0], foot[1], c.body, 14);
      D.ellipse(ctx, foot[0] + 5, foot[1] - 2, 11, 6, c.accent);
    });
  }

  // Fight marks (js/combat/injuries.js), each where its hit landed: on the
  // head, the body or the near leg. u, v (-1 to 1) spread them over that part.
  const MARK_AREAS = Object.freeze({ head: { x: 2, y: -118, w: 10, h: 8 }, body: { x: 2, y: -76, w: 14, h: 18 } });
  function markSpot(m, p) {
    if (m.zone !== 'legs') { const a = MARK_AREAS[m.zone]; return [a.x + m.u * a.w, a.y + m.v * a.h]; }
    const hx = RIG.hips[1];
    const foot = footOf(p, hx, 1);
    const t = 0.45 + m.v * 0.15; // partway down the near leg
    return [hx + (foot[0] - hx) * t, RIG.hipY + (foot[1] - RIG.hipY) * t];
  }
  // Marks are soft, without the game's dark outline (they are on the skin, not things).
  const blot = (ctx, x, y, rx, ry, fill) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); };
  const thin = (ctx, x1, y1, x2, y2, color, width) => {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  };
  function drawMark(ctx, m, [x, y]) {
    const s = m.size;
    if (m.kind === 'bruise') {
      blot(ctx, x, y, 7 * s, 5 * s, 'rgba(112, 58, 150, 0.42)');
      blot(ctx, x, y, 4 * s, 3 * s, 'rgba(84, 36, 120, 0.4)');
    } else if (m.kind === 'scrape') { // a ragged row of raw patches, darker in the middle
      blot(ctx, x - 4 * s, y - 1 * s, 4.5 * s, 3 * s, 'rgba(214, 86, 86, 0.55)');
      blot(ctx, x + 1 * s, y + 0.5 * s, 5 * s, 3.5 * s, 'rgba(214, 86, 86, 0.55)');
      blot(ctx, x + 5.5 * s, y + 2 * s, 3 * s, 2.2 * s, 'rgba(214, 86, 86, 0.55)');
      blot(ctx, x, y, 2.2 * s, 1.6 * s, 'rgba(170, 52, 50, 0.6)');
    } else { // scratch: three thin claw lines
      for (const k of [-1, 0, 1]) thin(ctx, x - 5 * s + k * 3, y - 5 * s, x + 4 * s + k * 3, y + 5 * s, '#b3263b', 1.6);
    }
  }
  function drawMarks(ctx, f, zone, p) {
    if (f.flash > 0 || !f.injury) return;
    for (const m of f.injury.marks) if (m.zone === zone) drawMark(ctx, m, markSpot(m, p));
  }
  AR.markSpot2d = markSpot;

  function drawEye(ctx, f) {
    const { x, y } = RIG.head;
    if (f.state === 'ko') { D.text(ctx, 'x', x + 13, y + 3, { size: 20 }); return; }
    D.ellipse(ctx, x + 13, y - 4, 8, 9, '#fff');
    D.circle(ctx, x + 16, y - 3, 4.5, D.OUTLINE);
    D.line(ctx, x + 2, y - 18, x + 22, y - 12, D.OUTLINE, 1); // determined brow
  }

  const drawLayer = (ctx, look, layer, f) => {
    for (const { part, colors } of look.layers[layer]) part.draw(ctx, RIG, f.flash > 0 ? FLASH : colors, f);
  };

  AR.drawAnimal = function (ctx, f) {
    const { look } = f;
    const c = f.flash > 0 ? FLASH : look.colors;
    const p = poseOf(f);

    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.scale(f.facing, 1); // drawn facing right, mirrored when facing left
    if (p.lying) { ctx.translate(0, -30); ctx.rotate(-Math.PI / 2); } else ctx.rotate(p.lean);
    ctx.translate(0, p.bob);
    if (p.spin) { ctx.translate(0, -75); ctx.rotate(p.spin); ctx.translate(0, 75); }

    drawLayer(ctx, look, 'back', f);
    drawLegs(ctx, p, c);
    drawMarks(ctx, f, 'legs', p);
    D.ellipse(ctx, RIG.body.x, RIG.body.y, RIG.body.rx, RIG.body.ry, c.body);
    D.ellipse(ctx, RIG.body.x + 10, RIG.body.y + 6, 18, 28, c.belly);
    drawMarks(ctx, f, 'body', p);
    drawLayer(ctx, look, 'mid', f);
    D.ellipse(ctx, RIG.head.x, RIG.head.y, RIG.head.r, RIG.head.r, c.body);
    drawMarks(ctx, f, 'head', p);
    if (!look.ownEyes) drawEye(ctx, f);
    drawLayer(ctx, look, 'face', f);
    D.line(ctx, RIG.shoulder[0], RIG.shoulder[1], p.hand[0], p.hand[1], c.body, 13);
    D.ellipse(ctx, p.hand[0], p.hand[1], 9, 9, c.body);

    ctx.restore();
  };
})(window.AR = window.AR || {});
