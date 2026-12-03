// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Online lobby: create a room (host) or join one (guest) by swapping codes.
//   host:  Create -> invite code to send -> paste the friend's reply -> Connect
//   guest: Join -> paste the invite code -> reply code to send back -> wait
// Once connected (same game version), both go to the online select screen.
// The panel itself is in index.html (js/ui/room-panel.js); env.room drives it.
(function (AR) {
  'use strict';

  const { WIDTH: W, HEIGHT: H } = AR.config;
  const SLOW_FRAMES = 60 * 20; // still not connected after 20 s: explain why it might fail

  const HELP = {
    choose: 'Fight a friend on another device. One of you creates a room and sends the invite code; '
      + 'the other joins with it and sends a reply code back.',
    making: 'Making your code...',
    invite: '1. Send this invite code to your friend (any chat app).  '
      + '2. Paste the reply code they send back, then press Connect.',
    join: 'Paste the invite code your friend sent you, then press Make reply code.',
    reply: 'Send this reply code back to your friend. The game starts as soon as they connect.',
  };
  const SLOW = 'Still connecting... Online play needs both players on the internet. Some school or work '
    + 'networks block direct connections: try a phone hotspot or home Wi-Fi.';

  AR.SCENES.online = function (director, { reason = '' } = {}) {
    const { env } = director;
    const panel = env.room;
    let session = null;
    let waiting = 0; // frames spent waiting to connect

    const current = (s) => s === session; // still the same attempt (the player didn't go back)

    function leave() {
      session?.leave();
      session = null;
      waiting = 0;
    }

    function start(role) {
      leave();
      try {
        session = (env.createSession || AR.createSession)({ role });
        return true;
      } catch (e) {
        choose(e.message);
        return false;
      }
    }

    function choose(status = '') {
      leave();
      panel.show({ help: HELP.choose, choose: true }, { create, join, back: toTitle });
      panel.status(status);
    }

    async function create() {
      if (!start('host')) return;
      const mine = session;
      panel.show({ help: HELP.making, busy: true }, { back: () => choose() });
      try {
        const code = await mine.peer.createInvite();
        if (!current(mine)) return;
        panel.show({ help: HELP.invite, code, codeLabel: 'Your invite code', paste: 'Your friend\'s reply code',
          goLabel: 'Connect' }, { go: (text) => accept(mine, text), back: () => choose() });
      } catch (e) {
        if (current(mine)) choose(e.message);
      }
    }

    async function accept(mine, text) {
      try {
        panel.status('Connecting...');
        await mine.peer.acceptReply(text);
        waiting = 1;
      } catch (e) {
        if (current(mine)) panel.status(e.message);
      }
    }

    function join(status = '') {
      if (!start('guest')) return;
      const mine = session;
      panel.show({ help: HELP.join, paste: 'Your friend\'s invite code', goLabel: 'Make reply code' },
        { go: (text) => reply(mine, text), back: () => choose() });
      panel.status(status);
    }

    async function reply(mine, text) {
      try {
        panel.status('Making your reply code...');
        const code = await mine.peer.createReply(text);
        if (!current(mine)) return;
        panel.show({ help: HELP.reply, code, codeLabel: 'Your reply code' }, { back: () => choose() });
        panel.status('Waiting for your friend to connect...');
        waiting = 1;
      } catch (e) {
        if (current(mine)) join(e.message); // a fresh try: the old connection can't be reused
      }
    }

    function toTitle() {
      leave();
      panel.hide();
      director.go('title');
    }

    choose(reason);

    return {
      get session() { return session; },
      update() {
        if (!session) return;
        session.tick();
        if (session.status === 'ready') {
          panel.hide();
          director.emit('menuPick');
          director.go('onlineSelect', { session });
        } else if (session.status === 'closed') {
          choose(session.reason);
        } else if (waiting && ++waiting === SLOW_FRAMES) {
          panel.status(SLOW);
        }
      },
      draw(ctx) {
        env.arena.draw(ctx);
        ctx.fillStyle = 'rgba(43, 15, 21, 0.6)';
        ctx.fillRect(0, 0, W, H);
      },
      // Esc / BACK: back to the first choice, or to the title from there.
      escape() {
        director.emit('menuBack');
        if (session) choose();
        else toTitle();
      },
    };
  };
})(window.AR = window.AR || {});
