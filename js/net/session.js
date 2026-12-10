// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Two players' games talking, on top of a link (js/net/transport.js):
//   - checks both games are the same version (hello)
//   - measures the connection's delay (ping / pong), for the lockstep delay
//   - checks every incoming message (AR.net.parse) and queues the good ones
// The host is player 1 (left), the guest is player 2 (right).
// status: 'waiting' -> 'ready' (connected, same version) -> 'closed'
// room: the room it's in (js/net/rooms.js), kept for after the friend leaves.
(function (AR) {
  'use strict';

  const MAX_QUEUED = 3000;   // messages waiting for a screen to take them
  const PING_EVERY = 30;     // frames
  const MAX_BAD = 100;       // this many broken messages: something is wrong, hang up
  const HELLO_FRAMES = 60 * 30; // no hello in 30 s: the other game isn't answering (a phone may be slow to wake)

  // role: 'host' or 'guest'. link: the open connection. now is swappable for tests.
  AR.createSession = function ({ role, link, room = null, now = () => performance.now() }) {
    const queue = [];
    let bad = 0;
    let frames = 0;
    let unanswered = 0;

    const s = {
      role,
      me: role === 'host' ? 0 : 1,
      status: 'waiting',
      rtt: null,        // round trip in ms, once measured
      reason: '',       // why the connection closed, for the player
      full: false,      // the room was already full
      leftBehind: false, // closed by the other side (they left, or the line dropped), not by us
      room,
      link,
      send: (t, data) => link.send(AR.net.format(t, data)),
    };

    function close(reason) {
      if (s.status === 'closed') return;
      s.reason = s.reason || reason;
      s.status = 'closed';
      link.close();
    }

    function receive(text) {
      const msg = AR.net.parse(text);
      if (!msg) {
        if (++bad > MAX_BAD) close('The connection sent bad data.');
        return;
      }
      if (msg.t === 'hello') { if (s.status === 'waiting') s.status = 'ready'; return; }
      if (msg.t === 'ping') return s.send('pong', { n: msg.n });
      if (msg.t === 'pong') {
        const rtt = Math.max(0, now() - msg.n);
        s.rtt = s.rtt === null ? rtt : s.rtt * 0.8 + rtt * 0.2;
        return;
      }
      if (msg.t === 'bye') { s.leftBehind = true; return close('Your friend left the room.'); }
      if (msg.t === 'full') {
        s.full = true;
        return close('That room is full: two players are already in it.');
      }
      queue.push(msg);
      if (queue.length > MAX_QUEUED) queue.shift();
    }

    link.listen({
      message: (text) => {
        // A hello from a different version fails the check: explain instead of ignoring.
        if (s.status === 'waiting' && /"t":"hello"/.test(text) && !AR.net.parse(text)) {
          return close('Your friend has a different version of AniRumble. Both refresh the page and try again.');
        }
        receive(text);
      },
      close: () => { if (s.status !== 'closed') s.leftBehind = true; close('The connection was lost.'); },
    });
    s.send('hello', { v: AR.net.VERSION });

    // Once per frame: keep measuring the delay, and give up on a game that never answers.
    s.tick = () => {
      if (s.status === 'waiting' && ++unanswered > HELLO_FRAMES) close('The other game did not answer.');
      if (s.status === 'ready' && frames++ % PING_EVERY === 0) s.send('ping', { n: Math.floor(now()) });
    };

    // Take (and remove) the queued messages that pass `wanted(msg)`, oldest first.
    // The rest stay queued for the screen they belong to.
    s.take = (wanted) => {
      const taken = [];
      for (let i = 0; i < queue.length;) {
        if (wanted(queue[i])) taken.push(...queue.splice(i, 1));
        else i++;
      }
      return taken;
    };

    // Leave the room politely.
    s.leave = () => {
      if (s.status === 'ready') s.send('bye');
      close('You left the room.');
    };

    // Leaves for the lobby: returns its args { reason, room }. The room is kept
    // (to wait for the friend, or take it over) only if the other side went
    // away and `keep` allows it; otherwise it is closed here.
    s.handOff = (reason, keep = true) => {
      const kept = keep && s.leftBehind && s.room && !s.room.closed ? s.room : null;
      s.leave();
      if (!kept) s.room?.close();
      return { reason, room: kept };
    };

    return s;
  };
})(window.AR = window.AR || {});
