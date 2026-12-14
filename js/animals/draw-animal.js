// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// One shared skeleton for every animal: legs, body, belly, head, eye, arm.
// The fighter's state picks a pose; the animal's parts are layered on top.
// Its build (js/animals/builds.js) gives it its own feet and hands (hooves,
// paws, bird toes, flippers, claws...) and limb thickness; a snake has no
// legs but rests on its coiled tail, and whips the tail out to kick.
// Soft shading and a shine give the round shapes some depth.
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
  // A hurt leg (js/combat/injuries.js): short steps on it, a dip each time it takes the weight.
  const LIMP = Object.freeze({ step: 0.45, lift: 7, dip: 6, sway: 0.07 });
  AR.LIMP = LIMP;

  function footOf(p, hx, i) {
    if (p.kick && i === 1) return p.kick;
    if (p.tuck) return [hx + 10, -16];
    if (p.crouch) return [hx + (i ? 20 : -16), -p.crouch]; // knees bent, feet still on the floor
    if (p.limp === 'walk' && i === 1) return [hx + p.swing * LIMP.step, 0]; // short steps on the hurt leg
    if (p.limp === 'stand' && i === 1) return [hx + 6, -LIMP.lift]; // standing, the hurt foot is held up
    return [hx + p.swing * (i === 0 ? -1 : 1), 0];
  }

  // How the body is posed this frame.
  function poseOf(f) {
    const p = { lean: 0, bob: 0, swing: 0, tuck: false, lying: false, hand: RIG.hand, kick: null, spin: 0, crouch: 0, limp: null, // limp: 'walk' or 'stand' with a hurt leg
      both: false, // both arms up (the far arm shows too)
      raised: false, // an arm up behind the head (celebrating), drawn before the head
      coil: Boolean(AR.buildOf(f.look?.animal).coil) }; // a snake, on its coiled tail
    if (f.state === 'finishing' && f.finish) return Object.assign(p, SKILL_POSES[f.finish.move.pose](f)); // its finisher
    const cheering = AR.victoryPose(f); // the round's winner celebrating (js/animals/victory.js)
    if (cheering) return Object.assign(p, cheering);
    const hurtLeg = Boolean(f.injury?.has.includes('legs'));
    switch (f.state) {
      case 'idle': p.bob = Math.sin(f.age * 0.08) * 2; if (hurtLeg) { p.limp = 'stand'; p.lean = -LIMP.sway; } break;
      case 'walk': {
        const s = Math.sin(f.age * 0.25);
        p.swing = s * 12;
        p.bob = -Math.abs(s) * 3;
        if (hurtLeg) { // limping: dips and leans when the hurt leg takes the weight
          p.limp = 'walk';
          p.bob += Math.max(0, -s) * LIMP.dip;
          p.lean = s < 0 ? -s * LIMP.sway * 2 : 0;
        }
        break;
      }
      case 'dash': p.lean = f.dash.dir === f.facing ? 0.35 : -0.2; p.swing = Math.sin(f.age * 0.6) * 16; break; // in, or backing off
      case 'air': p.tuck = true; break;
      case 'takeoff': p.crouch = p.bob = 8; break; // bends its knees to jump
      case 'block':
      case 'blockstun': p.hand = [30, -112]; p.lean = -0.05; break;
      case 'hitstun': p.lean = -0.25; break;
      case 'throwing': Object.assign(p, { both: true, hand: [36, -165], lean: -0.15 }); break; // holding the foe up
      case 'held': p.tuck = true; p.lean = -0.3; break; // held up, kicking
      case 'down': // knocked down: lying there, getting up (or rolling back)
        if (f.woke === 'roll') { p.tuck = true; p.spin = -f.facing * f.age * 0.45; break; }
        // falls through
      case 'ko': p.lying = f.grounded; p.lean = -0.4; p.tuck = !f.grounded; break;
      case 'attack': {
        const { box, kind, aim, crouch } = f.attack.move;
        const active = AR.combat.activeHitbox(f) !== null;
        // Crouching moves lower the whole body; the hand or foot still reaches the hitbox.
        p.crouch = crouch && f.grounded ? CROUCH_DROP : 0;
        p.bob = p.crouch;
        const target = [box.x + box.w * (active ? 1 : 0.45), -(box.y - box.h / 2) - p.bob];
        if (kind === 'kick') p.kick = target; else p.hand = target;
        p.both = kind === 'throw'; // a throw grabs with both arms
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

  const HOOF = '#3b2a24';
  const NAIL = '#f1e7d4';
  const CLAW = '#fbf4e8';
  const SHADE = 'rgba(43, 15, 21, 0.16)';
  const SHINE = 'rgba(255, 255, 255, 0.32)';
  const BLUSH = 'rgba(255, 110, 140, 0.45)';
  const LIMB_WIDTH = 1.6; // 2D limb width per unit of the build's limb radius

  // Feet, standing at (x, y), facing right. c: the animal's colours.
  const toeLines = (ctx, x, y, n, gap) => {
    ctx.strokeStyle = D.OUTLINE; ctx.lineWidth = 1.6;
    for (let k = 1; k < n; k++) { ctx.beginPath(); ctx.moveTo(x + 6 + k * gap, y - 6); ctx.lineTo(x + 7 + k * gap, y - 1); ctx.stroke(); }
  };
  const claws = (ctx, x, y, n) => {
    for (let k = 0; k < n; k++) D.poly(ctx, [[x + 13, y - 7 + k * 4], [x + 21, y - 4 + k * 4], [x + 13, y - 3 + k * 4]], CLAW);
  };
  const FEET_2D = Object.freeze({
    paw: (ctx, x, y, c) => { D.ellipse(ctx, x + 5, y - 3, 12, 7, c.accent); toeLines(ctx, x, y, 3, 3.5); },
    hoof: (ctx, x, y, c) => {
      D.ellipse(ctx, x + 3, y - 9, 10, 5, c.body);
      D.poly(ctx, [[x - 6, y - 8], [x + 12, y - 8], [x + 15, y], [x - 8, y]], HOOF);
    },
    bird: (ctx, x, y, c) => {
      for (const [dx, dy] of [[16, 0], [13, -5], [-9, -1]]) D.line(ctx, x, y - 2, x + dx, y + dy, c.accent, 3);
    },
    flipper: (ctx, x, y, c) => D.ellipse(ctx, x + 8, y - 3, 17, 5, c.accent, -0.08),
    claw: (ctx, x, y, c) => { D.ellipse(ctx, x + 4, y - 4, 11, 7, c.accent); claws(ctx, x, y, 2); },
    stump: (ctx, x, y, c) => {
      D.ellipse(ctx, x + 3, y - 8, 15, 9, c.body);
      for (const dx of [6, 12, 17]) D.ellipse(ctx, x + dx, y - 3, 3.4, 2.6, NAIL);
    },
    tailTip: (ctx, x, y, c) => D.poly(ctx, [[x - 8, y - 7], [x + 14, y], [x - 8, y + 7]], c.body),
  });
  // Hands: the end of the arm (a punch lands with it).
  const HANDS_2D = Object.freeze({
    paw: (ctx, x, y, c) => D.ellipse(ctx, x, y, 9, 9, c.body),
    hoof: (ctx, x, y, c) => { D.ellipse(ctx, x, y, 8.5, 8.5, c.body); D.ellipse(ctx, x + 6, y, 5, 7.5, HOOF); },
    wing: (ctx, x, y, c) => {
      D.ellipse(ctx, x + 2, y, 14, 8, c.body, -0.3);
      ctx.strokeStyle = D.OUTLINE; ctx.lineWidth = 1.5;
      for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x - 6, y + k * 2); ctx.lineTo(x + 10, y + k * 4 - 2); ctx.stroke(); }
    },
    fin: (ctx, x, y, c) => D.ellipse(ctx, x + 2, y, 12, 6, c.body, 0.3),
    claw: (ctx, x, y, c) => { D.ellipse(ctx, x, y, 9, 9, c.body); claws(ctx, x - 6, y + 3, 2); },
    stump: (ctx, x, y, c) => D.ellipse(ctx, x, y, 11, 11, c.body),
  });

  function drawLegs(ctx, p, c, build) {
    RIG.hips.forEach((hx, i) => {
      const foot = footOf(p, hx, i);
      D.line(ctx, hx, RIG.hipY, foot[0], foot[1], c.body, build.leg * LIMB_WIDTH);
      if (i === 0) shadeLine(ctx, hx, RIG.hipY, foot[0], foot[1], build.leg * LIMB_WIDTH); // the far leg is in shadow
      FEET_2D[build.feet](ctx, foot[0], foot[1], c);
    });
  }

  // A snake: no legs, but a coiled tail under the body, sliding as it moves,
  // with the end curling out behind; a kick whips the tail out to the target.
  function drawCoil(ctx, p, c) {
    const slide = p.swing * 0.35;
    const squash = p.crouch ? 0.7 : p.tuck ? 0.85 : 1;
    const coil = (x, y, rx, ry, width, color) => D.stroke(ctx, color, width, (k) => k.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2));
    D.stroke(ctx, c.body, 9, (k) => { k.moveTo(-30, -10); k.quadraticCurveTo(-56, -6, -58, -22); k.quadraticCurveTo(-58, -30, -50, -32); });
    coil(slide - 2, -11 * squash, 30, 7, 15, c.body);
    coil(-slide + 2, -27 * squash, 24, 6, 14, c.body);
    D.stroke(ctx, c.belly, 3, (k) => k.ellipse(slide - 2, -11 * squash + 5, 24, 3, 0, 0.2, Math.PI - 0.2)); // the pale underside
    if (p.kick) { // the tail whips out, thinning to its tip
      const [tx, ty] = p.kick;
      const mid = [(tx - 10) / 2, Math.min(ty, -20) - 18];
      D.stroke(ctx, c.body, 13, (k) => { k.moveTo(-6, -22); k.quadraticCurveTo(mid[0], mid[1], tx - 8, ty); });
      FEET_2D.tailTip(ctx, tx - 6, ty, c);
    }
  }

  // A limb's shadow: a see-through dark line over it (no outline).
  function shadeLine(ctx, x1, y1, x2, y2, width) {
    ctx.strokeStyle = SHADE;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }

  function drawArm(ctx, p, c, build) {
    D.line(ctx, RIG.shoulder[0], RIG.shoulder[1], p.hand[0], p.hand[1], c.body, build.arm * LIMB_WIDTH + 1);
    HANDS_2D[build.hands](ctx, p.hand[0], p.hand[1], c);
  }

  // Both arms up (celebrating): the far arm too, behind the body, in shadow.
  function drawFarArm(ctx, p, c, build) {
    const hand = [p.hand[0] - 16, p.hand[1] + 4];
    D.line(ctx, RIG.shoulder[0] - 10, RIG.shoulder[1], hand[0], hand[1], c.body, build.arm * LIMB_WIDTH + 1);
    shadeLine(ctx, RIG.shoulder[0] - 10, RIG.shoulder[1], hand[0], hand[1], build.arm * LIMB_WIDTH + 1);
    HANDS_2D[build.hands](ctx, hand[0], hand[1], c);
  }

  // Soft shading inside an ellipse: darker towards the back and bottom, a shine at the top front.
  function shade(ctx, x, y, rx, ry) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x, y, rx - 2, ry - 2, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = SHADE;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.ellipse(x + rx * 0.22, y - ry * 0.18, rx * 0.95, ry * 0.92, 0, 0, Math.PI * 2);
    ctx.fill('evenodd');
    ctx.fillStyle = SHINE;
    ctx.beginPath();
    ctx.ellipse(x + rx * 0.28, y - ry * 0.55, rx * 0.3, ry * 0.16, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Fight marks (js/combat/injuries.js), each where its hit landed: on the
  // head, the body or the near leg. u, v (-1 to 1) spread them over that part.
  const MARK_AREAS = Object.freeze({ head: { x: 2, y: -118, w: 10, h: 8 }, body: { x: 2, y: -76, w: 14, h: 18 } });
  function markSpot(m, p) {
    if (m.zone !== 'legs') { const a = MARK_AREAS[m.zone]; return [a.x + m.u * a.w, a.y + m.v * a.h]; }
    if (p.coil) return [-6 + m.u * 16, -16 + m.v * 8]; // on the coil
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

  // Bandages on injured parts (js/combat/injuries.js): a headband when dazed,
  // wraps round the chest for cracked ribs, a wrap on the hurt leg.
  const BANDAGE = '#f4efe2';
  const TAPE = '#c9bfa8';
  function drawBandages(ctx, f, part, p) {
    const has = f.injury?.has;
    if (!has || f.flash > 0) return;
    if (part === 'legs' && has.includes('legs') && p.coil) D.line(ctx, 6, -36, 12, -3, BANDAGE, 10); // round the coil
    else if (part === 'legs' && has.includes('legs')) {
      const hx = RIG.hips[1];
      const foot = footOf(p, hx, 1);
      const at = (t) => [hx + (foot[0] - hx) * t, RIG.hipY + (foot[1] - RIG.hipY) * t];
      const [a, b] = [at(0.3), at(0.62)];
      D.line(ctx, a[0], a[1], b[0], b[1], BANDAGE, 12);
      for (const t of [0.4, 0.52]) { const [x, y] = at(t); D.line(ctx, x - 6, y - 1, x + 6, y + 2, TAPE, 1); }
    }
    if (part === 'body' && has.includes('ribs')) {
      D.line(ctx, -30, -82, 30, -76, BANDAGE, 9);
      D.line(ctx, -27, -66, 27, -72, BANDAGE, 9); // two wraps, crossing a little
    }
    if (part === 'head' && has.includes('dazed')) {
      D.line(ctx, -16, -155, 36, -150, BANDAGE, 9); // across the forehead, above the eye
      D.ellipse(ctx, -20, -153, 5, 4, BANDAGE); // the knot, with its two ends
      D.line(ctx, -22, -151, -32, -141, BANDAGE, 4);
      D.line(ctx, -22, -153, -34, -153, BANDAGE, 4);
    }
  }

  function drawEye(ctx, f) {
    const { x, y } = RIG.head;
    if (f.state === 'ko') { D.text(ctx, 'x', x + 13, y + 3, { size: 20 }); return; }
    D.ellipse(ctx, x + 13, y - 4, 8, 9, '#fff');
    D.circle(ctx, x + 16, y - 3, 4.5, D.OUTLINE);
    D.circle(ctx, x + 17.5, y - 5, 1.7, '#fff'); // a shine, so it looks alive
    D.line(ctx, x + 2, y - 18, x + 22, y - 12, D.OUTLINE, 1); // determined brow
    ctx.fillStyle = BLUSH;
    ctx.beginPath(); ctx.ellipse(x + 8, y + 10, 6, 3.5, 0, 0, Math.PI * 2); ctx.fill(); // a rosy cheek
  }

  // Each part, swaying about its root if it is a loose one (js/animals/sway.js).
  const drawLayer = (ctx, look, layer, f, sway) => {
    for (const { part, colors, name } of look.layers[layer]) {
      const loose = AR.PART_SWAY_2D[name];
      if (loose) {
        ctx.save();
        ctx.translate(loose.root[0], loose.root[1]);
        ctx.rotate(-sway[loose.kind].z * loose.gain); // the swing is anticlockwise in the picture; y is down here
        ctx.translate(-loose.root[0], -loose.root[1]);
      }
      part.draw(ctx, RIG, f.flash > 0 ? FLASH : colors, f);
      if (loose) ctx.restore();
    }
  };

  AR.drawAnimal = function (ctx, f) {
    const { look } = f;
    const c = f.flash > 0 ? FLASH : look.colors;
    const p = poseOf(f);
    const sway = AR.sway(f); // loose parts on their springs
    const build = AR.buildOf(look.animal);
    const plain = f.flash > 0; // flashing white: no shading

    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.scale(f.facing, 1); // drawn facing right, mirrored when facing left
    if (p.lying) { ctx.translate(0, -30); ctx.rotate(-Math.PI / 2); } else ctx.rotate(p.lean);
    ctx.translate(0, p.bob);
    if (p.spin) { ctx.translate(0, -75); ctx.rotate(p.spin); ctx.translate(0, 75); }

    drawLayer(ctx, look, 'back', f, sway);
    if (build.coil) drawCoil(ctx, p, c);
    else drawLegs(ctx, p, c, build);
    if (p.both) drawFarArm(ctx, p, c, build);
    drawMarks(ctx, f, 'legs', p);
    drawBandages(ctx, f, 'legs', p);
    D.ellipse(ctx, RIG.body.x, RIG.body.y, RIG.body.rx, RIG.body.ry, c.body);
    if (!plain) shade(ctx, RIG.body.x, RIG.body.y, RIG.body.rx, RIG.body.ry);
    D.ellipse(ctx, RIG.body.x + 10, RIG.body.y + 6, 18, 28, c.belly);
    drawMarks(ctx, f, 'body', p);
    drawBandages(ctx, f, 'body', p);
    drawLayer(ctx, look, 'mid', f, sway);
    if (p.raised) drawArm(ctx, p, c, build);
    D.ellipse(ctx, RIG.head.x, RIG.head.y, RIG.head.r, RIG.head.r, c.body);
    if (!plain) shade(ctx, RIG.head.x, RIG.head.y, RIG.head.r, RIG.head.r);
    drawMarks(ctx, f, 'head', p);
    if (!look.ownEyes) drawEye(ctx, f);
    drawLayer(ctx, look, 'face', f, sway);
    drawBandages(ctx, f, 'head', p);
    if (!p.raised) drawArm(ctx, p, c, build);

    ctx.restore();
  };
})(window.AR = window.AR || {});
