// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The ONLY file that talks to the internet, and only once a player goes online.
// PeerJS's free public server (0.peerjs.com) is a "phone book": a browser
// registers under a name (js/net/room-codes.js) and others ask to be put
// through to that name. Once introduced, the two browsers talk directly
// (WebRTC): the game data never goes through that server.
// PeerJS (js/vendor/peerjs/, MIT licence) is loaded from this site only when needed.
//
// Privacy: the PeerJS server sees each player's IP address and room name, and
// the two players' browsers can see each other's public IP address. The lobby
// asks players to agree to this first. Only STUN servers are used (they tell a
// browser its own public address); no relay server.
//
//   host(id)          -> { onGuest(link), close() }   register as a room; guests arrive as links
//   join(hostId, myId) -> link                         connect to a room
//   link: { listen({ message(text), close() }), send(text), close() }
// Errors carry a `kind`: 'taken' (name in use), 'unavailable' (nobody has that
// name), 'blocked' (no direct connection formed), 'network' or 'other'.
(function (AR) {
  'use strict';

  const SERVER = Object.freeze({ host: '0.peerjs.com', port: 443, path: '/', secure: true });
  AR.ICE_SERVERS = Object.freeze([
    Object.freeze({ urls: 'stun:stun.l.google.com:19302' }),
    Object.freeze({ urls: 'stun:stun.cloudflare.com:3478' }),
  ]);
  const LIBRARY = 'js/vendor/peerjs/peerjs.min.js';
  const SERVER_TIMEOUT = 12000; // ms to reach the phone book
  const JOIN_TIMEOUT = 25000;   // ms for the direct connection (slow on mobile data)
  const EARLY_LIMIT = 200;      // messages kept before anyone listens

  const KIND = Object.freeze({ 'unavailable-id': 'taken', 'peer-unavailable': 'unavailable', network: 'network',
    'server-error': 'network', 'socket-error': 'network', 'socket-closed': 'network', 'browser-incompatible': 'unsupported' });
  const fail = (kind, message) => Object.assign(new Error(message), { kind });
  const SAYS = Object.freeze({
    taken: 'That room name is already in use.',
    unavailable: 'Nobody is in that room.',
    network: 'Could not reach the online service. Check your connection and try again.',
    unsupported: 'This browser cannot play online. Try an up-to-date Chrome, Edge, Firefox or Safari.',
    other: 'Online play hit a problem. Please try again.',
  });
  // A PeerJS error as one of ours, in plain words.
  const failFrom = (err) => {
    const kind = KIND[err?.type] || 'other';
    return fail(kind, SAYS[kind]);
  };

  let loading = null;
  function loadPeerJs() {
    if (window.Peer) return Promise.resolve(window.Peer);
    loading ||= new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = LIBRARY;
      s.addEventListener('load', () => (window.Peer ? resolve(window.Peer) : reject(fail('other', 'Online play could not start.'))));
      s.addEventListener('error', () => { loading = null; reject(fail('network', 'Online play could not load. Check your connection.')); });
      document.head.append(s);
    });
    return loading;
  }

  // Registers this browser in the phone book under `id`.
  async function openPeer(id) {
    if (typeof window.RTCPeerConnection !== 'function') throw fail('unsupported', SAYS.unsupported);
    const Peer = await loadPeerJs();
    return new Promise((resolve, reject) => {
      const peer = new Peer(id, { ...SERVER, config: { iceServers: AR.ICE_SERVERS.map((s) => ({ ...s })) }, debug: 0 });
      const timer = setTimeout(() => { peer.destroy(); reject(fail('network', SAYS.network)); }, SERVER_TIMEOUT);
      peer.once('open', () => { clearTimeout(timer); resolve(peer); });
      peer.once('error', (err) => { clearTimeout(timer); peer.destroy(); reject(failFrom(err)); });
    });
  }

  // One open connection to the other player, text only. ownsPeer: closing it
  // also leaves the phone book (a guest's throwaway name).
  function makeLink(conn, peer, ownsPeer) {
    let handlers = null;
    const early = [];
    let ended = false;
    const end = () => {
      if (ended) return;
      ended = true;
      try { conn.close(); } catch { /* already closed */ }
      if (ownsPeer) peer.destroy();
      handlers?.close();
    };
    conn.on('data', (data) => {
      if (typeof data !== 'string' || ended) return;
      if (handlers) handlers.message(data);
      else if (early.length < EARLY_LIMIT) early.push(data);
    });
    conn.on('close', end);
    conn.on('error', end);
    return {
      listen(h) {
        handlers = h;
        for (const text of early.splice(0)) h.message(text);
        if (ended) h.close();
      },
      send(text) { if (!ended && conn.open) conn.send(text); },
      close: end,
    };
  }

  AR.transport = Object.freeze({
    async host(id) {
      const peer = await openPeer(id);
      let closed = false;
      const room = {
        onGuest: null,
        close() { closed = true; peer.destroy(); },
      };
      peer.on('connection', (conn) => {
        if (closed) { conn.close(); return; }
        conn.on('open', () => (closed || !room.onGuest ? conn.close() : room.onGuest(makeLink(conn, peer, false))));
      });
      // Lost the line to the phone book: keep playing, and register again for new guests.
      peer.on('disconnected', () => { if (!closed && !peer.destroyed) peer.reconnect(); });
      peer.on('error', () => {});
      return room;
    },

    async join(hostId, myId) {
      const peer = await openPeer(myId);
      return new Promise((resolve, reject) => {
        const conn = peer.connect(hostId, { serialization: 'raw', reliable: true });
        let open = false;
        const give = (err) => {
          if (open) return;
          open = true; // settled
          clearTimeout(timer);
          peer.destroy();
          reject(err);
        };
        // The room answered but no direct connection formed in time (or the browser gave up).
        const timer = setTimeout(() => give(fail('blocked', 'No direct connection.')), JOIN_TIMEOUT);
        conn.on('iceStateChanged', (state) => { if (state === 'failed') give(fail('blocked', 'No direct connection.')); });
        peer.on('error', (err) => give(failFrom(err)));
        conn.on('open', () => {
          if (open) return;
          open = true;
          clearTimeout(timer);
          resolve(makeLink(conn, peer, true));
        });
      });
    },
  });
})(window.AR = window.AR || {});
