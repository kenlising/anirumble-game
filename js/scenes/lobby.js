// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Online lobby: Quick play, Create a private room (get a code like K7QX2 to
// send), or Join with a code (or a #join=K7QX2 link). Players first tick a box
// agreeing to how online play works (the PeerJS phone book, and the other player
// seeing their IP address). Rooms: js/net/rooms.js. Once both games say hello
// (same version), both go to the online select screen.
// Coming back after a friend left: a host keeps waiting in its room; a guest
// in a private room reconnects, or takes the room over under the same code.
// The panel itself is in index.html (js/ui/room-panel.js); env.room drives it.
// args: { reason (why we're back), room (the room we're still in), joinCode }
(function (AR) {
  'use strict';

  const C = AR.ROOM_CODES;

  const HELP = {
    choose: 'Fight a friend on another device. Quick play finds an opponent; a private room gives you a code to send.',
    consent: 'Tick the box above first.',
    hostPrivate: 'Send this code (or the invite link) to your friend. The fight starts as soon as they join.',
    hostQuick: (arena) => `Quick play arena ${arena}: waiting for an opponent to arrive...`,
    badCode: 'A room code is 5 letters and numbers, like K7QX2.',
  };

  AR.SCENES.online = function (director, { reason = '', room: kept = null, joinCode = null } = {}) {
    const { env } = director;
    const panel = env.room;
    const transport = env.transport || AR.transport;
    let attempt = 0;    // every new try (or Back) bumps this: answers to older tries are ignored
    let room = null;    // the room we're in
    let session = null; // talking to the other player's game
    let quickFrom = 1;  // quick play: the first arena to try

    function drop() {
      attempt++;
      if (room) room.onGuestWaiting = null;
      if (session && session.status !== 'closed') session.leave();
      session = null;
      room?.close();
      room = null;
    }

    function choose(status = '') {
      drop();
      panel.show({ help: HELP.choose, choose: true, consent: Boolean(env.onlineConsent), joinCode: joinCode || '' },
        { quick: () => { quickFrom = 1; quick(); }, create, join, consent, back: toTitle });
      panel.status(status);
    }

    function consent(agreed) { env.onlineConsent = Boolean(agreed); }

    function waitScreen(text) {
      panel.show({ help: text, busy: true }, { back: () => choose() });
    }

    function hosting(status) {
      const link = room.kind === 'private' ? C.joinLink(room.code, window.location) : '';
      panel.show({ help: room.kind === 'private' ? HELP.hostPrivate : HELP.hostQuick(room.arena),
        code: room.kind === 'private' ? room.code : null, link }, { back: () => choose() });
      panel.status(status);
    }

    // Starts talking to the other player's game over a link.
    function talk(role, link) {
      session = (env.createSession || AR.createSession)({ role, link, room });
      room.session = session;
    }

    // Hosting: greet a guest who arrived. Runs as they arrive (the hello goes
    // out even if this page is in the background, e.g. while the code is being
    // sent from a chat app), and every frame in case one is waiting.
    function greet() {
      if (room?.role !== 'host' || session) return;
      const link = room.nextGuest();
      if (!link) return;
      talk('host', link);
      panel.status('Someone is here. Connecting...');
    }
    function stay(r) {
      room = r;
      if (r.role === 'host') r.onGuestWaiting = greet;
    }

    // Runs one try at getting into a room (task resolves to { room, link? } or a room).
    async function attemptTo(text, task) {
      if (!env.onlineConsent) return panel.status(HELP.consent);
      drop();
      const mine = attempt;
      waitScreen(text);
      try {
        const got = await task();
        const r = got.room || got;
        if (mine !== attempt) { got.link?.close(); r.close(); return; } // the player went back meanwhile
        stay(r);
        if (got.link) {
          talk('guest', got.link);
          panel.status('Connecting to your opponent...');
        } else {
          hosting(room.kind === 'quick' ? '' : 'Waiting for your friend to join...');
        }
      } catch (e) {
        if (mine === attempt) choose(message(e));
      }
    }

    const message = (e) => (e.kind === 'blocked'
      ? 'Could not connect directly. Some school or work networks block this: try home Wi-Fi or a phone hotspot.'
      : e.message || 'Something went wrong. Please try again.');

    const quick = () => attemptTo('Looking for an opponent...', () => AR.rooms.quick(transport, quickFrom));
    const create = () => attemptTo('Making your room...', () => AR.rooms.create(transport));
    function join(text) {
      const code = C.normalize(text);
      if (!code) return panel.status(HELP.badCode);
      joinCode = code;
      return attemptTo(`Joining room ${code}...`, () => AR.rooms.join(transport, code));
    }

    // Back after the other player left: stay in the room if we can.
    async function resume(r, why) {
      stay(r);
      room.session = null;
      if (r.role === 'host') return hosting(`${why} Waiting in the room for them to come back (or someone new).`);
      if (r.kind !== 'private') return choose(why);
      // A guest: reconnect to the host if it's still there, else take the room over.
      const mine = ++attempt;
      waitScreen(`${why} Keeping room ${r.code} open...`);
      try {
        const back = await AR.rooms.join(transport, r.code).catch((e) => (e.kind === 'unavailable' ? null : Promise.reject(e)));
        if (mine !== attempt) { back?.link.close(); return; }
        if (back) {
          stay(back.room);
          talk('guest', back.link);
          return panel.status('Reconnecting...');
        }
        const mineRoom = await AR.rooms.takeOver(transport, r);
        if (mine !== attempt) { mineRoom.close(); return; }
        stay(mineRoom);
        hosting(`${why} You now host room ${r.code}: they can rejoin with the same code.`);
      } catch (e) {
        if (mine === attempt) choose(`${why} ${message(e)}`);
      }
    }

    function toTitle() {
      drop();
      panel.hide();
      director.go('title');
    }

    if (kept && !kept.closed) resume(kept, reason);
    else choose(joinCode ? `Tick the box, then press Join to join room ${joinCode}.` : reason);

    return {
      get session() { return session; },
      get room() { return room; },
      update() {
        greet();
        if (!session) return;
        session.tick();
        if (session.status === 'ready') {
          room.onGuestWaiting = null; // the next screens look after the room now
          panel.hide();
          director.emit('menuPick');
          director.go('onlineSelect', { session });
        } else if (session.status === 'closed') {
          const why = session.reason;
          session = null;
          if (room.role === 'host') {
            room.session = null;
            panel.status(`${why} Still waiting...`);
          } else if (room.kind === 'quick' && room.arena < C.QUICK_ARENAS) {
            quickFrom = room.arena + 1; // that arena was busy (or didn't answer): try the next
            quick();
          } else {
            choose(why);
          }
        }
      },
      draw(ctx) {
        env.arena.draw(ctx);
        AR.draw.cover(ctx, 'rgba(43, 15, 21, 0.6)');
      },
      // Esc / BACK: out of a room (or a try) to the first choice, or to the title from there.
      escape() {
        director.emit('menuBack');
        if (room || session || panel.view?.busy) choose();
        else toTitle();
      },
    };
  };
})(window.AR = window.AR || {});
