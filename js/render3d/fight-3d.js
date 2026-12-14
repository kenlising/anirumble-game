// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The 3D picture of a fight. The fight itself is the same 2D game (the same
// rules, the same match); this only draws it differently, every frame:
//   1. copy each fighter's place and pose onto its 3D model (rig-3d.js)
//   2. ease the camera towards the fighters (camera-3d.js) and render
//   3. copy the 3D picture onto the game's canvas
//   4. draw the 2D extras on top, where the fight's line shows on screen:
//      projectiles, sparks, pop-up words, player tags and guard bars
// The HUD and menus are then drawn over it as usual (js/scenes/fight.js).
// firstPerson: the camera is in player 1's head, looking at the foe; player 1
// shows only as arms and legs punching and kicking in front, and each 2D
// extra is drawn at its own place, smaller when farther away. Stepping left or
// right walks round the foe: the fight scene moves the fight's line over the
// stage (`roam`, js/render3d/roam-3d.js), and this turns the land under it to
// match; step() tells it which way you sidestep, so the view leans into it and bobs.
// Winning a round, the view leaves the player's head and swings round in front
// to watch them celebrate (js/animals/victory.js), until the next round.
// thirdPerson: the same walking round, but seen from just behind player 1,
// whose whole animal shows in front (camera-3d.js behind()).
// replay: a highlight being replayed (js/replay/highlights.js): the same view,
// from behind whichever fighter replay.hero() names, swinging from side to
// side as replay.side() says.
// Three.js loads on first use (three-loader.js); until it has, or if this
// device can't draw 3D (no WebGL), draw() returns false and the fight is
// drawn in 2D instead, with a note saying why.
(function (AR) {
  'use strict';

  const { WIDTH: W, HEIGHT: H } = AR.config;
  const CAM = AR.camera3d;
  const BOB = Object.freeze({ step: 0.32, walk: 4, side: 3 });         // how the view bobs (game pixels)
  const LEAN = Object.freeze({ most: 0.045, ease: 0.15 });             // tilting into a sidestep (radians)
  // Watching the winner celebrate: from this far in front, this high, swinging slowly round (game pixels, radians).
  const CHEER_CAM = Object.freeze({ dist: 270, height: 110, look: 85, from: 0.35, swing: 0.004, ease: 0.06 });
  const HUD_BOTTOM = 140;  // screen y where the health bars, meters and round dots end
  const EXTRAS_ABOVE = 34; // a fighter's guard bar sits this far above its head (js/fighters/draw-fighter.js)
  const LABEL_HALF = 20;   // half a pop-up label's height
  const OVERHEAD = Object.freeze({ reach: 90, above: 40 }); // a platform this near (sideways) and this far above the feet is "overhead"
  const NEAR_EXTRAS = 0.3;     // first person: extras closer than this (world units) aren't drawn
  const MAX_EXTRA_SCALE = 3;   // nor blown up more than this
  const MESSAGES = Object.freeze({
    loading: 'Loading 3D...',
    failed: '3D isn\'t available on this device: showing the fight in 2D',
  });

  // match: the fight to show; stageId: its stage; load: gets THREE (tests pass a fake).
  // roam: first or third person, the fight scene's walking round (made here if not given).
  AR.create3dFight = function ({ match, stageId, doc = globalThis.document, load = AR.loadThree, firstPerson = false, thirdPerson = false, roam: given = null, replay = null }) {
    let state = 'loading';
    let built = null;
    let cam = CAM.target(match.fighters);
    let eyes = null; // first or third person: the camera's { from, to }, eased
    let disposed = false;
    const roaming = firstPerson || thirdPerson || Boolean(replay); // walking round the foe (or replaying)
    const fov = firstPerson ? CAM.EYES.fov : thirdPerson || replay ? CAM.BEHIND.fov : CAM.FOV;
    const roam = roaming ? given || AR.createRoam() : null;
    let strafing = 0; // this frame's sidestep: -1, 0 or 1
    let lean = 0;
    let stride = 0;   // walking, for the bob
    let cheering = 0; // frames of watching player 1 celebrate (0: in its head)

    function build(T) {
      const renderer = AR.renderer3d(T, doc); // shared with the menu previews (renderer-3d.js)
      const geo = AR.createGeometries3d(T);
      const stage = AR.createStage3d(T, stageId, doc, geo, { roam: roaming });
      const camera = new T.PerspectiveCamera(fov, W / H, roaming ? 0.05 : 0.1, 200);
      const rigs = match.fighters.map((f) => AR.createRig3d(T, f, geo));
      for (const rig of rigs) stage.scene.add(rig.root, rig.shadow);
      if (firstPerson) rigs[0].firstPerson(true);
      return { T, renderer, geo, stage, camera, rigs };
    }

    Promise.resolve().then(() => load(doc)).then((T) => { // (no page to load into: 2D)
      if (disposed) return;
      try {
        built = build(T);
        state = 'ready';
      } catch {
        state = 'failed'; // no WebGL here
      }
    }, () => { state = 'failed'; });

    // First person: the camera follows player 1's eyes (eased, so hits don't shake it about).
    // First person: a platform overhead is see-through, so it doesn't fill the view like a ceiling.
    // (The rules' platforms: where each crosses the fight's line now.)
    const overhead = AR.config.PLATFORMS.map(() => false);
    function seeThroughOverhead(stage) {
      const me = match.fighters[0];
      match.battle.platforms.forEach((p, i) => {
        const on = firstPerson && cheering === 0 && p.y < me.y - OVERHEAD.above && me.x > p.x1 - OVERHEAD.reach && me.x < p.x2 + OVERHEAD.reach;
        if (on !== overhead[i]) stage.seeThrough(i, on);
        overhead[i] = on;
      });
    }

    // Player 1 won the round (or the match): watch it celebrate (and do its finisher) from in front.
    const iWon = () => (['roundEnd', 'finish'].includes(match.phase) ? match.roundWinner : match.phase === 'over' ? match.winner : null) === 0;
    function watchCheer(camera, me) {
      const a = CHEER_CAM.from + cheering * CHEER_CAM.swing;
      const goal = {
        from: CAM.toWorld(me.x + me.facing * Math.cos(a) * CHEER_CAM.dist, me.y - CHEER_CAM.height, Math.sin(a) * CHEER_CAM.dist),
        to: CAM.toWorld(me.x, me.y - CHEER_CAM.look),
      };
      const ease = (from, to) => from.map((v, i) => v + (to[i] - v) * CHEER_CAM.ease);
      eyes = { from: ease(eyes.from, goal.from), to: ease(eyes.to, goal.to) };
      camera.position.set(...eyes.from);
      camera.lookAt(...eyes.to);
    }

    // Replaying: from behind the highlight's hero, swinging round.
    function aimReplay(camera) {
      const h = replay.hero();
      const goal = CAM.behind(match.fighters[h], match.fighters[1 - h], 0, replay.side());
      const ease = (a, b) => a.map((v, i) => v + (b[i] - v) * CAM.BEHIND.ease);
      eyes = eyes && !replay.cut() ? { from: ease(eyes.from, goal.from), to: ease(eyes.to, goal.to) } : goal;
      camera.position.set(...eyes.from);
      camera.lookAt(...eyes.to);
    }

    function aimEyes(camera) {
      const [me, foe] = match.fighters;
      // The fighters were slid along the line (on the land they didn't move): move the eyes with them.
      const slid = roam.takeShift() * -CAM.U;
      if (slid && eyes) eyes = { from: [eyes.from[0] + slid, ...eyes.from.slice(1)], to: [eyes.to[0] + slid, ...eyes.to.slice(1)] };
      if (replay) return aimReplay(camera);
      const watching = iWon();
      if (firstPerson && watching !== cheering > 0) built.rigs[0].firstPerson(!watching); // show our own body while watching it
      cheering = watching ? cheering + 1 : 0;
      if (watching && eyes) return watchCheer(camera, me);
      const walking = me.grounded && (me.state === 'walk' || strafing !== 0);
      if (walking) stride += BOB.step;
      const bob = walking ? Math.abs(Math.sin(stride)) * (strafing ? BOB.side : BOB.walk) : 0;
      const goal = firstPerson ? CAM.eyes(me, foe, AR.animalPose(me).bob + bob) : CAM.behind(me, foe, bob * 0.5);
      const k = firstPerson ? CAM.EYES.ease : CAM.BEHIND.ease;
      const ease = (a, b) => a.map((v, i) => v + (b[i] - v) * k);
      eyes = eyes ? { from: ease(eyes.from, goal.from), to: ease(eyes.to, goal.to) } : goal;
      camera.position.set(...eyes.from);
      camera.lookAt(...eyes.to);
      lean += (-strafing * LEAN.most - lean) * LEAN.ease;
      camera.rotateZ(lean);
    }

    // First person: where game point (x, y) shows on screen, and how big
    // (k: screen pixels per game pixel there), or null if behind the camera.
    function placer(T, camera, v) {
      const look = new T.Vector3();
      camera.getWorldDirection(look);
      const perUnit = v.h / 2 / Math.tan((fov * Math.PI) / 360);
      const p = new T.Vector3();
      return (x, y, z = 0) => { // z: off the fight's line (a sidestepped shot)
        p.set(...CAM.toWorld(x, y, z));
        const depth = (p.x - camera.position.x) * look.x + (p.y - camera.position.y) * look.y + (p.z - camera.position.z) * look.z;
        if (!(depth > NEAR_EXTRAS)) return null;
        p.project(camera);
        return { x: ((p.x + 1) / 2) * v.w - v.x, y: ((1 - p.y) / 2) * v.h - v.y, k: (perUnit / depth) * CAM.U };
      };
    }

    // First person: each extra drawn at its own place, scaled for how far away it is.
    // top: the game y of the highest thing drawIt draws: kept below the health bars and timer.
    function drawExtrasAround(ctx, place, showBoxes) {
      const battle = match.battle;
      const around = (x, y, drawIt, kind, off = 0, top = kind === 'label' ? y - LABEL_HALF : y) => {
        const at = place(x, y, off);
        if (!at) return;
        const k = kind === 'label' ? 1 : Math.min(at.k, MAX_EXTRA_SCALE); // words stay readable
        const down = Math.max(0, HUD_BOTTOM - (at.y + (top - y) * k)); // up close, it would cover the top of the screen
        ctx.save();
        ctx.translate(at.x, at.y + down);
        ctx.scale(k, k);
        ctx.translate(-x, -y);
        drawIt();
        ctx.restore();
      };
      for (const p of battle.projectiles) around(p.x, p.y, () => AR.drawProjectile(ctx, p), 'shot', p.off || 0);
      // Guard bars and moves: the foe's, and in third person our own too (in first
      // person it would be inside our head). No name tags: up close they would
      // cover the screen, and the top of the screen names the fighters.
      match.fighters.forEach((f, i) => {
        if (i === 0 && firstPerson) return;
        around(f.x, f.y - f.h / 2, () => AR.drawFighterExtras(ctx, f, showBoxes, null), 'fighter', 0, f.y - f.h - EXTRAS_ABOVE);
      });
      battle.effects.drawEach(ctx, around);
    }

    // The 2D extras, drawn where the fight's line shows in the 3D picture.
    function drawExtras(ctx, place, showBoxes) {
      const battle = match.battle;
      ctx.save();
      ctx.transform(place.k, 0, 0, place.k, place.ex, place.ey);
      for (const p of battle.projectiles) AR.drawProjectile(ctx, p);
      match.fighters.forEach((f, i) => AR.drawFighterExtras(ctx, f, showBoxes, battle.tags[i]));
      battle.effects.draw(ctx);
      ctx.restore();
    }

    return {
      get state() { return state; },
      // A line to show under the timer while 3D isn't showing, or null.
      get note() { return MESSAGES[state] || null; },
      roam, // first or third person: where the fight's line lies on the stage (null otherwise)

      // First or third person, once per fight frame: which way player 1 sidesteps
      // (-1 left, 1 right, 0), for the view's lean and bob (the roam moves the line).
      step(strafe) {
        strafing = roam && match.phase === 'fight' && AR.ROAM_STATES.has(match.fighters[0].state) ? strafe : 0;
      },

      // Draws the fight in 3D. Returns false if it can't (yet): draw it in 2D then.
      draw(ctx, showBoxes = false) {
        if (state !== 'ready') return false;
        const { renderer, camera, stage, rigs } = built;
        const v = AR.view;
        AR.fitRenderer3d(renderer, v.w, v.h);
        if (camera.aspect !== v.w / v.h) {
          camera.aspect = v.w / v.h;
          camera.updateProjectionMatrix();
        }
        rigs.forEach((rig, i) => rig.update(match.fighters[i], match.battle.platforms));
        if (roaming) {
          built.stage.roam(roam.place());
          seeThroughOverhead(built.stage);
          aimEyes(camera);
        }
        else {
          cam = CAM.ease(cam, CAM.target(match.fighters));
          camera.position.set(cam.x, cam.y, cam.d);
          camera.lookAt(cam.x, cam.y, 0); // straight on: the fight's line stays flat on screen
        }
        renderer.render(stage.scene, camera);
        ctx.drawImage(renderer.domElement, -v.x, -v.y, v.w, v.h);
        if (roaming) drawExtrasAround(ctx, placer(built.T, camera, v), showBoxes);
        else drawExtras(ctx, CAM.affine(cam, v.h), showBoxes);
        if (match.battle.flash > 0) AR.draw.cover(ctx, `rgba(255, 255, 255, ${(0.5 * match.battle.flash) / AR.KO_FLASH})`);
        return true;
      },

      // Frees this fight's 3D things (the drawing surface is kept for the next one).
      dispose() {
        disposed = true;
        if (!built) return;
        for (const rig of built.rigs) rig.dispose();
        built.stage.dispose();
        built.geo.dispose();
        built = null;
        state = 'loading';
      },
    };
  };
})(window.AR = window.AR || {});
