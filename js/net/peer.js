// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The direct connection between two players' browsers (WebRTC data channel).
// The ONLY file in the game that opens a connection. How it works:
//   host:  createInvite() -> invite code ... acceptReply(reply code)
//   guest: createReply(invite code) -> reply code
// Then both are connected directly: game data goes only between the two players.
// One free public STUN server is used to find each device's internet address
// (it sees that address, like any website would). No relay (TURN) server is used.
(function (AR) {
  'use strict';

  AR.ICE_SERVERS = Object.freeze([Object.freeze({ urls: 'stun:stun.l.google.com:19302' })]);
  const GATHER_MS = 4000; // wait at most this long collecting connection addresses
  const CHANNEL = 'anirumble';

  // Resolves once the connection has collected its addresses (or after a timeout).
  function gathered(pc) {
    if (pc.iceGatheringState === 'complete') return Promise.resolve();
    return new Promise((resolve) => {
      const done = () => { clearTimeout(timer); resolve(); };
      const timer = setTimeout(done, GATHER_MS);
      pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') done(); });
    });
  }

  // handlers: { open(), message(text), close() }. RTC is swappable for tests.
  AR.createPeer = function (handlers, RTC = window.RTCPeerConnection) {
    if (typeof RTC !== 'function') throw new Error('This browser cannot play online.');
    const pc = new RTC({ iceServers: AR.ICE_SERVERS.map((s) => ({ ...s })) });
    let channel = null;
    let closed = false;

    function close() {
      if (closed) return;
      closed = true;
      try { channel?.close(); pc.close(); } catch { /* already closed */ }
      handlers.close();
    }

    function use(ch) {
      channel = ch;
      ch.addEventListener('open', () => handlers.open());
      ch.addEventListener('message', (e) => { if (typeof e.data === 'string') handlers.message(e.data); });
      ch.addEventListener('close', close);
    }

    pc.addEventListener('connectionstatechange', () => {
      if (['failed', 'closed'].includes(pc.connectionState)) close();
    });

    async function describe(kind) {
      await gathered(pc);
      return AR.codes.make(kind, pc.localDescription.sdp);
    }

    return {
      get open() { return channel?.readyState === 'open'; },
      // Host, step 1: the invite code to send to a friend.
      async createInvite() {
        use(pc.createDataChannel(CHANNEL, { ordered: true }));
        await pc.setLocalDescription(await pc.createOffer());
        return describe('invite');
      },
      // Guest: read the host's invite code, return the reply code to send back.
      async createReply(inviteCode) {
        const sdp = await AR.codes.read('invite', inviteCode);
        pc.addEventListener('datachannel', (e) => { if (e.channel.label === CHANNEL && !channel) use(e.channel); });
        await pc.setRemoteDescription({ type: 'offer', sdp });
        await pc.setLocalDescription(await pc.createAnswer());
        return describe('reply');
      },
      // Host, step 2: read the friend's reply code; the connection then opens by itself.
      async acceptReply(replyCode) {
        const sdp = await AR.codes.read('reply', replyCode);
        await pc.setRemoteDescription({ type: 'answer', sdp });
      },
      send(text) { if (channel?.readyState === 'open') channel.send(text); },
      close,
    };
  };
})(window.AR = window.AR || {});
