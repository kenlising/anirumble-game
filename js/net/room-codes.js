// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Room codes, and the names the rooms go by in PeerJS's "phone book"
// (js/net/transport.js). A code is 5 characters with no look-alikes (no 0/O,
// no 1/I), like K7QX2, made with the browser's secure random numbers.
//   private room:  anirumble-vN-room-K7QX2     (a new host after a migration: ...-K7QX2-1)
//   quick play:    anirumble-vN-arena-1 ... -arena-5
//   a guest:       anirumble-vN-p-<random>   (a throwaway name: nothing about the player)
// The game version is in every name, so different versions never meet.
(function (AR) {
  'use strict';

  const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const GUEST_ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789';
  const LENGTH = 5;
  const CODE_RE = new RegExp(`^[${ALPHABET}]{${LENGTH}}$`);
  const prefix = () => `anirumble-v${AR.net.VERSION}`;

  // A secure random whole number from 0 to n - 1.
  function secureInt(n) {
    const buf = new Uint32Array(1);
    window.crypto.getRandomValues(buf);
    return buf[0] % n;
  }

  const pick = (alphabet, length, randInt) => Array.from({ length }, () => alphabet[randInt(alphabet.length)]).join('');

  AR.ROOM_CODES = Object.freeze({
    ALPHABET,
    LENGTH,
    QUICK_ARENAS: 5,   // quick play arenas 1 to 5
    MAX_GEN: 3,        // a room can move to a new host this many times (generations 0, 1, 2)

    make: (randInt = secureInt) => pick(ALPHABET, LENGTH, randInt),

    // Tidies what someone typed (" k7qx2" -> "K7QX2"); null if it can't be a code.
    normalize(raw) {
      const code = String(raw ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      return CODE_RE.test(code) ? code : null;
    },

    roomId: (code, gen = 0) => `${prefix()}-room-${code}${gen ? `-${gen}` : ''}`,
    arenaId: (n) => `${prefix()}-arena-${n}`,
    guestId: (randInt = secureInt) => `${prefix()}-p-${pick(GUEST_ALPHABET, 14, randInt)}`,

    // The link that opens the game straight into joining this room.
    joinLink: (code, place) => `${place.origin}${place.pathname}#join=${code}`,
    // The code in a "#join=K7QX2" link, or null.
    fromHash(hash) {
      const m = /^#join=([A-Za-z0-9]{1,10})$/.exec(String(hash ?? ''));
      return m ? AR.ROOM_CODES.normalize(m[1]) : null;
    },
  });
})(window.AR = window.AR || {});
