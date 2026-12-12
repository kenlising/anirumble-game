// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Fight screen: runs a match between the two picked fighters. How the two
// players' buttons arrive depends on the mode:
//   vs CPU - player 1 on this device (keyboard / touch), player 2 is the CPU (js/ai/cpu-play.js)
//   arcade - the same, against the next rival of an Arcade run (js/arcade/arcade-play.js)
//   training - player 1 against a practice dummy (js/training/training-play.js)
//   online - the friend's buttons come over the connection (js/net/online-play.js)
// After the match: punch = rematch (handled by the match), kick = back to the
// select screen; Arcade moves on to its ladder instead. A win on this device
// is recorded in the Fusion Dex. Esc / BACK opens the pause menu with both move lists. Offline
// it pauses the fight (also automatic when the page is hidden); online the
// fight keeps going, since the friend is still playing.
// Against the CPU (and in Arcade), a moment after the match ends its victory
// replay plays by itself: how the winner won, filmed in 3D from just behind
// them. Special after the match replays all its highlights (js/replay/).
(function (AR) {
  'use strict';

  const { WIDTH: W, HEIGHT: H } = AR.config;
  const D = AR.draw;
  const PAUSE_Y = 300;   // first pause menu row
  const PAUSE_GAP = 60;
  // Move lists left and right of the pause menu, below the health bars.
  const MOVE_LISTS = [{ x: 16, y: 200, w: 380, h: 505 }, { x: W - 396, y: 200, w: 380, h: 505 }];
  AR.PAUSE_MOVE_LISTS = MOVE_LISTS;
  const VICTORY_DELAY = 120; // frames the result shows before the victory replay starts

  // Which mode runs this fight: online, Arcade, Training, How to play, or a single fight vs the CPU.
  function createMode(director, match, picks, { online, arcade, training, tutorial }) {
    if (online) return AR.createOnlinePlay(director, match, picks, online);
    if (arcade) return AR.createArcadePlay(director, match, picks, arcade);
    if (training) return AR.createTrainingPlay(director, match, picks);
    if (tutorial) return AR.createTutorialPlay(director, match);
    return AR.createCpuPlay(director, match, picks);
  }

  // args: { picks, online (a room, see js/net/online-play.js), arcade (a run, js/arcade/ladder.js),
  //   training (true: practise on a dummy), tutorial (true: How to play, js/tutorial/),
  //   view3d (true: the 3D Rumble mode, drawn in 3D by js/render3d/fight-3d.js),
  //   firstPerson (true: 3D, seen through player 1's eyes; forward walks towards the foe),
  //   thirdPerson (true: the same, seen from just behind player 1) }
  AR.SCENES.fight = function (director, { picks, online = null, arcade = null, training = false, tutorial = false, view3d = false,
    firstPerson = false, thirdPerson = false }) {
    const { env } = director;
    const roaming = firstPerson || thirdPerson; // walking round the foe, in 3D
    env.controls = roaming ? 'roam' : null; // which keys do what (js/input/bindings.js)
    const fighters = picks.map((p) => AR.buildFighter(p));
    // Walking round in 3D: the fight's line moves over the stage (js/render3d/roam-3d.js),
    // with platforms of its own that it lays under the line each frame.
    const roam = roaming ? AR.createRoam() : null;
    const match = AR.createMatch({ fighters, events: env.events, ...(roam ? { platforms: AR.roamPlatforms() } : {}) });
    const mode = createMode(director, match, picks, { online, arcade, training, tutorial });
    // The stage: the Arcade rival's, the online host's, or the title screen's choice (Random picks one).
    env.arena.use(arcade ? arcade.rival.stageId : online?.stage ?? AR.pickStage(env.settings?.stage ?? 'random'));
    // The same fight, drawn in 3D (2D until it has loaded, or if this device can't).
    const scene3d = view3d || roaming
      ? (env.create3dFight || AR.create3dFight)({ match, stageId: env.arena.stage, firstPerson, thirdPerson, roam }) : null;
    let paused = null; // the pause menu while open
    let reported = false; // this match's result has been recorded
    let newInDex = false; // this match's win discovered a fusion for the Fusion Dex
    let newSkins = [];    // colour skins this win unlocked
    // Highlights to replay after the match: not online, nor practising.
    const recorder = online || training || tutorial ? null : AR.createRecorder();
    recorder?.reset(roam);
    let watching = null;  // the highlights while they play
    let overFor = 0;      // frames since the match ended
    let replayed = false; // this match's highlights have been shown (or started)

    // Plays the highlights: all of them, or (victory) how the winner won. True if they started.
    function watch(victory = false) {
      const winner = match.winner;
      const clips = victory ? recorder.victory(winner) : recorder.clips();
      if (!clips.length) return false;
      replayed = true;
      director.emit('menuPick');
      const won = victory && winner >= 0;
      watching = AR.createHighlights({ picks, recording: recorder.recording, clips, stageId: env.arena.stage,
        title: won ? 'VICTORY REPLAY' : 'REPLAY', caption: won ? `HOW ${fighters[winner].name.toUpperCase()} WON` : null,
        create3d: env.create3dFight || AR.create3dFight });
      return true;
    }

    // A moment after the match ends, its victory replay starts by itself (once a match).
    function autoReplay() {
      if (match.phase !== 'over') { overFor = 0; replayed = false; return false; }
      if (!recorder || replayed || ++overFor < VICTORY_DELAY) return false;
      replayed = true;
      return watch(true);
    }

    function stopWatching() {
      watching?.dispose();
      watching = null;
    }

    // The match's own frame, recorded for its highlights until it is over
    // (a rematch starts a new recording).
    function play(both, strafes) {
      const before = recorder?.snapshot(match);
      match.update(both);
      if (!recorder) return;
      if (before.phase !== 'over') recorder.record(both, strafes, before, match);
      else if (match.phase !== 'over') recorder.reset(roam);
    }

    // Once per match: a win on this device goes into the Fusion Dex.
    function report() {
      if (match.phase !== 'over') { reported = false; newInDex = false; newSkins = []; return; }
      if (reported) return;
      reported = true;
      if (match.winner !== mode.me) return;
      const progress = AR.progressFor(env);
      ({ result: newInDex, earned: newSkins } = AR.skinsEarnedBy(progress, picks[mode.me].base, () => progress.recordWin(picks[mode.me])));
    }

    function pause() {
      if (paused || (match.phase === 'over' && mode.pauseStops) || mode.problem()) return;
      paused = AR.createListMenu(mode.pauseItems);
      director.emit('pause');
    }

    function choose(id) {
      if (!id) return;
      director.emit(id === 'resume' || id === 'back' ? 'menuBack' : 'menuPick');
      if (id === 'resume' || id === 'back') paused = null;
      else if (mode.choose?.(id)) { // a mode's own option (Training): show its new setting
        const row = paused.row;
        paused = AR.createListMenu(mode.pauseItems);
        paused.row = row;
      } else if (id === 'select') mode.toSelect();
      else mode.leave();
    }

    function drawPause(ctx) {
      D.cover(ctx, 'rgba(26, 18, 32, 0.6)');
      fighters.forEach((f, n) => AR.drawMoveList(ctx, f, MOVE_LISTS[n], {
        keys: mode.keys[n], tag: mode.tags[n], touch: Boolean(env.touch?.active), color: AR.config.PLAYER_COLORS[n], scheme: env.controls,
      }));
      D.panel(ctx, W / 2 - 230, PAUSE_Y - 130, 460, 330);
      D.text(ctx, mode.pauseStops ? 'PAUSED' : 'MENU', W / 2, PAUSE_Y - 60, { size: 56 });
      mode.pauseItems.forEach((item, i) => {
        const on = i === paused.row;
        D.text(ctx, on ? `>  ${item.label}  <` : item.label, W / 2, PAUSE_Y + 20 + i * PAUSE_GAP,
          { size: 30, fill: on ? '#5ad8ff' : undefined });
      });
    }

    // What to press after the match: the mode's choices, and Special for the highlights.
    function overHint() {
      const hint = mode.overHint?.(match.winner) || AR.OVER_HINT;
      return recorder?.clips(1).length ? `${hint}     Special: highlights` : hint;
    }

    // The highlights: in 3D (or 2D until it can), under the health bars and the REPLAY badge.
    function drawWatching(ctx) {
      if (!watching.draw(ctx)) {
        env.arena.draw(ctx);
        watching.match.battle.draw(ctx, false);
      }
      if (watching.note) D.text(ctx, watching.note, W / 2, 124, { size: 18, fill: '#5ad8ff' });
      env.hud.draw(ctx, watching.match, { keys: [false, false], help: false });
      watching.drawBadge(ctx);
    }

    // A full-screen message (online problems), e.g. "Your friend left".
    function drawProblem(ctx, text) {
      D.cover(ctx, 'rgba(26, 18, 32, 0.75)');
      D.text(ctx, text, W / 2, H / 2 - 10, { size: 36 });
      D.text(ctx, 'Press any button to go back', W / 2, H / 2 + 45, { size: 22, fill: '#f6d9a0' });
    }

    return {
      match,
      mode, // which mode runs it (vs CPU, Arcade, Training, How to play, online)
      get paused() { return Boolean(paused); },
      get usesPad() { return !paused && !mode.problem(); }, // menus are tapped instead
      update(inputs) {
        if (watching) {
          watching.update(inputs);
          for (const e of watching.events()) env.events?.emit(e.type, e); // its sounds
          if (watching.done) stopWatching();
          return;
        }
        if (mode.problem()) {
          if (inputs.some((i) => Object.values(i.pressed).some(Boolean))) mode.leave();
          return;
        }
        if (paused) {
          const row = paused.row;
          choose(paused.handle(inputs[0].pressed));
          if (paused && paused.row !== row) director.emit('menuMove');
          if (mode.pauseStops || !paused) return;
          inputs = [AR.NO_INPUT]; // online: our fighter stands still while the menu is open
        }
        if (autoReplay()) return;
        let both = mode.frame(inputs);
        if (!both) return; // waiting for the friend's buttons
        let strafes = [0, 0]; // sidesteps: player 1's, the CPU's
        if (roaming) { // forward walks towards the foe; left and right step round it
          const fp = AR.roamInput(both[0], fighters[0].facing);
          strafes = [fp.strafe, mode.strafe?.() ?? 0];
          scene3d?.step(fp.strafe);
          roam.frame(match, ...strafes);
          both = [fp.input, both[1]];
        }
        if (match.awaitingChoice() && recorder && both.some((i) => i.pressed.special1)) return watch();
        if (match.awaitingChoice() && mode.afterMatch) {
          // Arcade: punch or kick moves on (no rematch here).
          if (both.some((i) => i.pressed.light || i.pressed.heavy)) return mode.afterMatch(match.winner);
          play([AR.NO_INPUT, AR.NO_INPUT], strafes);
          return;
        }
        if (match.awaitingChoice() && both.some((i) => i.pressed.heavy)) return mode.toSelect();
        play(both, strafes);
        mode.played();
        report();
      },
      draw(ctx) {
        if (watching) return drawWatching(ctx);
        const s = paused && mode.pauseStops ? 0 : match.battle.shake;
        ctx.save();
        if (s) ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
        if (!scene3d?.draw(ctx, env.showBoxes)) {
          env.arena.draw(ctx);
          match.battle.draw(ctx, env.showBoxes);
        }
        ctx.restore();
        if (scene3d?.note) D.text(ctx, scene3d.note, W / 2, 124, { size: 18, fill: '#5ad8ff' });
        env.hud.draw(ctx, match, { keys: mode.keys, note: mode.note, touch: Boolean(env.touch?.active), scheme: env.controls,
          overHint: overHint() });
        if (mode.info) D.text(ctx, mode.info(), W / 2, 124, { size: 18, fill: '#5ad8ff' });
        mode.drawOver?.(ctx); // a mode's own panel (How to play's lessons)
        if (newInDex && match.phase === 'over') {
          D.text(ctx, 'NEW in your Fusion Dex!', W / 2, H / 2 + 60, { size: 30, fill: '#ffd23c' });
        }
        if (newSkins.length && match.phase === 'over') {
          D.text(ctx, `NEW COLOUR for the ${AR.animalById(picks[mode.me].base).name}: ${newSkins.join(', ')}!`,
            W / 2, H / 2 + 100, { size: 26, fill: '#ffd23c' });
        }
        if (mode.waiting()) D.text(ctx, 'Waiting for your friend...', W / 2, H - 110, { size: 26, fill: '#5ad8ff' });
        if (paused) drawPause(ctx);
        const problem = mode.problem();
        if (problem) drawProblem(ctx, problem);
      },
      // Touch: tap a menu row while the menu is open, or anywhere on a problem message.
      tap(x, y) {
        if (watching) return stopWatching();
        if (mode.problem()) return mode.leave();
        if (!paused || Math.abs(x - W / 2) > 230) return;
        choose(paused.tapRow(Math.round((y - (PAUSE_Y + 8)) / PAUSE_GAP)));
      },
      // Esc / BACK: open the menu, or close it. After the match it goes
      // straight back to the select screen. Watching the highlights, it stops them.
      escape() {
        if (watching) return stopWatching();
        if (mode.problem()) return mode.leave();
        if (match.phase === 'over' && mode.pauseStops) return mode.toSelect();
        if (paused) choose('resume');
        else pause();
      },
      pause: () => (watching ? null : pause()),
      get watching() { return Boolean(watching); }, // the highlights are playing
      leave: () => {
        stopWatching();
        env.controls = null;
        scene3d?.dispose();
      },
    };
  };
})(window.AR = window.AR || {});
