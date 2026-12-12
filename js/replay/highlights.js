// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Highlights: after a match, its best moments (js/replay/recorder.js) played
// again in 3D, filmed from just behind whoever pulls the moment off, the
// camera swinging slowly round them, and in slow motion as the blow lands.
// The fight is played again from the start, unseen, with the same buttons
// (the rules always do the same with them), then shown from just before each
// moment. Without 3D (still loading, or no WebGL) the fight scene draws it in 2D.
//   AR.replayFight(picks, recording) -> { match, roam, events, frame, step() }  the fight played again
//   AR.createHighlights({ picks, recording, clips, stageId, title, caption }) -> { match, update(inputs), draw(ctx),
//                                  drawBadge(ctx), events(), done, clip, slow, note, stop(), dispose() }
(function (AR) {
  'use strict';

  const { WIDTH: W, HEIGHT: H } = AR.config;
  const D = AR.draw;
  const SLOW = Object.freeze({ rate: 0.35, before: 24, after: 36 }); // slow motion round each moment (frames)
  const SWING = 0.011; // how fast the camera swings round the hero (radians a frame)
  const TITLES = Object.freeze({ ko: 'KNOCKOUT!', final: 'THE WINNING BLOW!', ultimate: 'ULTIMATE!', hit: 'BIG HIT!' });

  // The recorded fight, played again from its start: step() runs one more frame
  // (false once there are none left). Walking round in 3D, the line moves as it did.
  AR.replayFight = function (picks, { frames, start }) {
    const fighters = picks.map((p) => AR.buildFighter(p));
    const roam = AR.createRoam();
    if (start) Object.assign(roam, { angle: start.angle, at: [...start.at], deck: { angle: start.deck.angle, at: [...start.deck.at] } });
    const events = AR.createEvents();
    const match = AR.createMatch({ fighters, events, ...(start ? { platforms: AR.roamPlatforms() } : {}) });
    let frame = 0;
    return {
      match, roam, events,
      get frame() { return frame; },
      step() {
        if (frame >= frames.length) return false;
        const [inputs, strafes] = frames[frame++];
        if (start) roam.frame(match, ...strafes);
        match.update(inputs);
        return true;
      },
    };
  };

  // stageId: the fight's stage; title / caption: the badge's heading and the line
  // under it (the victory replay's "HOW THE LION WON"); create3d: makes the 3D picture (tests pass a fake).
  AR.createHighlights = function ({ picks, recording, clips, stageId, title = 'REPLAY', caption = null, create3d = AR.create3dFight }) {
    const fight = AR.replayFight(picks, recording);
    let at = -1;      // which clip is showing
    let shown = 0;    // frames this clip has been showing
    let pace = 0;     // part frames owed (slow motion)
    let cutting = false;
    let done = false;
    let heard = [];   // sounds from the frames shown

    const clip = () => clips[at];
    const replay = {
      hero: () => clip()?.hero ?? 0,
      side: () => AR.camera3d.BEHIND.side * Math.cos(shown * SWING),
      cut: () => { const c = cutting; cutting = false; return c; },
    };
    const scene3d = create3d({ match: fight.match, stageId, roam: fight.roam, replay });

    // Moves on to the next clip: the fight runs on unseen (and unheard) to just before it.
    function next() {
      at++;
      if (at >= clips.length) { done = true; return; }
      if (fight.frame < clip().from) {
        while (fight.frame < clip().from && fight.step());
        fight.events.drain();
        cutting = true;
      }
      shown = 0;
      pace = 0;
    }
    next();

    const slow = () => fight.frame >= clip().key - SLOW.before && fight.frame <= clip().key + SLOW.after;

    return {
      match: fight.match,
      get done() { return done; },
      get clip() { return done ? null : { ...clip(), number: at + 1, of: clips.length }; },
      get slow() { return !done && slow(); },

      // One display frame: punch skips to the next clip, kick stops.
      update(inputs) {
        if (done) return;
        if (inputs.some((i) => i.pressed.heavy)) { done = true; return; }
        if (inputs.some((i) => i.pressed.light)) { next(); return; }
        shown++;
        pace += slow() ? SLOW.rate : 1;
        for (; pace >= 1; pace--) if (!fight.step()) break;
        heard.push(...fight.events.drain());
        if (fight.frame >= clip().to || fight.frame >= recording.frames.length) next();
      },

      // The sounds of the frames shown since this was last asked.
      events() { return heard.splice(0); },

      // Draws the replay in 3D. Returns false if 3D can't show (draw it in 2D then).
      draw: (ctx) => scene3d.draw(ctx),
      get note() { return scene3d.note; }, // why 3D isn't showing yet, or null

      // The badge over the picture (and the HUD): which highlight, and how to skip it.
      drawBadge(ctx) {
        if (done) return;
        const c = clip();
        if (caption) D.text(ctx, caption, W / 2, H - 186, { size: 24, fill: '#f6d9a0' });
        D.text(ctx, `${title}  ${at + 1} / ${clips.length}`, W / 2, H - 150, { size: 30, fill: '#ff6a5a' });
        D.text(ctx, TITLES[c.kind] || TITLES.hit, W / 2, H - 112, { size: 26, fill: '#ffd23c' });
        if (slow()) D.text(ctx, 'SLOW MOTION', W / 2, H - 80, { size: 18, fill: '#5ad8ff' });
        D.text(ctx, 'Punch: next     Kick: stop', W / 2, H - 46, { size: 20, fill: '#f6d9a0' });
      },

      stop() { done = true; },
      dispose() { done = true; scene3d.dispose(); },
    };
  };
})(window.AR = window.AR || {});
