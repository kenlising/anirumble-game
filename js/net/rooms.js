// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Online rooms on top of the phone book (js/net/transport.js):
//   create(transport)        a private room with a fresh code (a new code if it's taken)
//   join(transport, code)    the private room with that code; if its host moved,
//                            the newest host (generation 1, 2) is found too
//   quick(transport, from)   quick play: join arena 1 (or `from`); nobody hosting
//                            it: become its host; busy: try the next one
//   takeOver(transport, room) the host left a private room: the guest hosts it
//                            next (same code, next generation), so the friend can rejoin
// A room is for two players. Its host takes the first guest; anyone else who
// comes while they play is told the room is full. A room outlives the screens
// it's used on, so it's kept on the session (session.room).
(function (AR) {
  'use strict';

  const C = AR.ROOM_CODES;
  const NEW_CODE_TRIES = 5;
  const FULL_GOODBYE_MS = 300; // let the "full" message go before hanging up

  const fail = (kind, message) => Object.assign(new Error(message), { kind });

  // fields: { kind: 'private' | 'quick', code, arena, gen, role, hosting }
  function makeRoom(fields) {
    const room = { session: null, guests: [], closed: false, ...fields };
    room.busy = () => Boolean(room.session && room.session.status !== 'closed');
    // A guest waiting to start a session with (host only), or null.
    room.nextGuest = () => (room.busy() ? null : room.guests.shift() || null);
    room.close = () => {
      if (room.closed) return;
      room.closed = true;
      for (const link of room.guests.splice(0)) link.close();
      room.hosting?.close();
    };
    return room;
  }

  async function hostAs(transport, id, fields) {
    const hosting = await transport.host(id);
    const room = makeRoom({ ...fields, role: 'host', hosting });
    hosting.onGuest = (link) => {
      if (room.closed || room.busy() || room.guests.length) {
        link.send(AR.net.format('full'));
        setTimeout(link.close, FULL_GOODBYE_MS);
        return;
      }
      room.guests.push(link);
      room.onGuestWaiting?.(); // so the screen can answer at once (even while its page is in the background)
    };
    return room;
  }

  // The other player's link in a room as its guest.
  const asGuest = (link, fields) => ({ room: makeRoom({ ...fields, role: 'guest' }), link });

  AR.rooms = Object.freeze({
    async create(transport, randInt) {
      for (let i = 0; i < NEW_CODE_TRIES; i++) {
        const code = C.make(randInt);
        try {
          return await hostAs(transport, C.roomId(code), { kind: 'private', code, gen: 0 });
        } catch (e) {
          if (e.kind !== 'taken') throw e;
        }
      }
      throw fail('other', 'Could not make a room code. Please try again.');
    },

    // Returns { room, link }.
    async join(transport, code, randInt) {
      for (let gen = 0; gen < C.MAX_GEN; gen++) {
        try {
          return asGuest(await transport.join(C.roomId(code, gen), C.guestId(randInt)), { kind: 'private', code, gen });
        } catch (e) {
          if (e.kind !== 'unavailable') throw e;
        }
      }
      throw fail('unavailable', `No room ${code} was found. Check the code with your friend.`);
    },

    // Returns { room, link } (joined an arena) or { room } (hosting one, waiting for a guest).
    async quick(transport, from = 1, randInt) {
      let blocked = null;
      for (let arena = from; arena <= C.QUICK_ARENAS; arena++) {
        const id = C.arenaId(arena);
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            return asGuest(await transport.join(id, C.guestId(randInt)), { kind: 'quick', arena, gen: 0 });
          } catch (e) {
            if (e.kind === 'blocked') { blocked = e; break; } // there but unreachable: try the next arena
            if (e.kind !== 'unavailable') throw e; // no service, or this browser can't: say so
          }
          try {
            return { room: await hostAs(transport, id, { kind: 'quick', arena, gen: 0 }) };
          } catch (e) {
            if (e.kind !== 'taken') throw e; // someone became its host first: join them instead
          }
        }
      }
      // Unreachable arenas and nowhere to host: most likely this network blocks direct connections.
      throw blocked || fail('busy', 'Every quick play arena is busy. Try again soon, or make a private room.');
    },

    async takeOver(transport, room) {
      for (let gen = room.gen + 1; gen < C.MAX_GEN; gen++) {
        try {
          return await hostAs(transport, C.roomId(room.code, gen), { kind: 'private', code: room.code, gen });
        } catch (e) {
          if (e.kind !== 'taken') throw e;
        }
      }
      throw fail('other', 'The room has closed.');
    },
  });
})(window.AR = window.AR || {});
