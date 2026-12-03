// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// An online room between two players, on top of the direct connection:
//   - checks both games are the same version (hello)
//   - measures the connection's delay (ping / pong), for the lockstep delay
//   - checks every incoming message (AR.net.parse) and queues the good ones
// The host is player 1 (left), the guest is player 2 (right).
// status: 'waiting' -> 'ready' (connected, same version) -> 'closed'
(function (AR) {
  'use strict';

  const MAX_QUEUED = 3000;   // messages waiting for a screen to take them
  const PING_EVERY = 30;     // frames
  const MAX_BAD = 100;       // this many broken messages: something is wrong, hang up

  // role: 'host' or 'guest'. createPeer and now are swappable for tests.
  AR.createSession = function ({ role, createPeer = AR.createPeer, now = () => performance.now() }) {
    const queue = [];
    let bad = 0;
    let frames = 0;

    const s = {
      role,
      me: role === 'host' ? 0 : 1,
      status: 'waiting',
      rtt: null,        // round trip in ms, once measured
      reason: '',       // why the room closed, for the player
      send: (t, data) => peer.send(AR.net.format(t, data)),
    };

    function close(reason) {
      if (s.status === 'closed') return;
      s.reason = s.reason || reason;
      s.status = 'closed';
      peer.close();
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
      if (msg.t === 'bye') return close('Your friend left the room.');
      queue.push(msg);
      if (queue.length > MAX_QUEUED) queue.shift();
    }

    const peer = createPeer({
      open: () => s.send('hello', { v: AR.net.VERSION }),
      message: (text) => {
        // A hello from a different version fails the check: explain instead of ignoring.
        if (s.status === 'waiting' && /"t":"hello"/.test(text) && !AR.net.parse(text)) {
          return close('Your friend has a different version of AniRumble. Both refresh the page and try again.');
        }
        receive(text);
      },
      close: () => close('The connection was lost.'),
    });

    s.peer = peer;

    // Once per frame: keep measuring the delay.
    s.tick = () => {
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

    return s;
  };
})(window.AR = window.AR || {});
