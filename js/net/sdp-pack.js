// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Shrinks a connection description (SDP) to the few parts that change between
// games, as bytes, and builds a full description back from them. This keeps
// invite and reply codes short (about 120 characters instead of about 570).
//
// Kept: the security fingerprint (which proves the friend's game is the one
// that answers), the connection username and password, the setup role, and the
// device's connection addresses (host and internet address, UDP only).
// Everything else is the same in every AniRumble game and is rebuilt.
//
// Bytes: [setup] [fingerprint x32] [ufrag length, ufrag] [pwd length, pwd]
//        then per address: [kind] [address bytes] [port x2]
// pack() returns null when a description doesn't fit this shape (then the
// full description is sent instead). unpack() throws on anything malformed.
(function (AR) {
  'use strict';

  const SETUPS = ['actpass', 'active', 'passive'];
  const FINGERPRINT = 32;  // sha-256
  const MAX_ADDRESSES = 8;
  const ICE_TEXT = /^[A-Za-z0-9+/]+$/; // the only characters a username/password may have
  // Address kinds: low 2 bits = form, bit 2 = internet address (srflx) vs host.
  const FORMS = ['ipv4', 'ipv6', 'mdns'];
  const SIZE = { ipv4: 4, ipv6: 16, mdns: 16 };
  const SRFLX = 4;

  // --- Addresses <-> bytes ---

  function ipv4Bytes(text) {
    const parts = text.split('.');
    if (parts.length !== 4 || !parts.every((p) => /^\d{1,3}$/.test(p) && Number(p) <= 255)) return null;
    return parts.map(Number);
  }

  function ipv6Bytes(text) {
    if (!/^[0-9a-f:]+$/i.test(text) || text.split('::').length > 2) return null;
    const [head, tail] = text.includes('::') ? text.split('::') : [text, null];
    const groups = (s) => (s ? s.split(':') : []);
    const left = groups(head);
    const right = groups(tail);
    const missing = 8 - left.length - right.length;
    if (tail === null ? missing !== 0 : missing < 1) return null;
    const all = [...left, ...Array(tail === null ? 0 : missing).fill('0'), ...right];
    if (!all.every((g) => /^[0-9a-f]{1,4}$/i.test(g))) return null;
    return all.flatMap((g) => [parseInt(g, 16) >> 8, parseInt(g, 16) & 255]);
  }

  // Browsers hide the device's real local address behind a random name.
  function mdnsBytes(text) {
    const m = text.match(/^([0-9a-f]{8})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{12})\.local$/i);
    return m ? m.slice(1).join('').match(/../g).map((h) => parseInt(h, 16)) : null;
  }

  const hex = (bytes) => bytes.map((b) => b.toString(16).padStart(2, '0')).join('');

  function addressText(form, bytes) {
    if (form === 'ipv4') return bytes.join('.');
    if (form === 'ipv6') return hex(bytes).match(/.{4}/g).map((g) => g.replace(/^0+(?=.)/, '')).join(':');
    const h = hex(bytes);
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}.local`;
  }

  function addressBytes(text) {
    for (const [form, read] of [['ipv4', ipv4Bytes], ['ipv6', ipv6Bytes], ['mdns', mdnsBytes]]) {
      const bytes = read(text);
      if (bytes) return { form, bytes };
    }
    return null;
  }

  // --- Description -> bytes ---

  const line = (sdp, name) => (sdp.match(new RegExp(`^a=${name}:(.*)$`, 'm')) || [])[1]?.trim();

  // The addresses worth sending: UDP, component 1, host or internet address.
  function addresses(sdp) {
    const out = [];
    for (const [, rest] of sdp.matchAll(/^a=candidate:(.*)$/gm)) {
      const [, component, transport, , address, port, , type] = rest.trim().split(/\s+/);
      if (component !== '1' || transport.toLowerCase() !== 'udp' || !['host', 'srflx'].includes(type)) continue;
      const parsed = addressBytes(address);
      const p = Number(port);
      if (!parsed || !Number.isInteger(p) || p < 1 || p > 65535) continue;
      out.push([FORMS.indexOf(parsed.form) | (type === 'srflx' ? SRFLX : 0), ...parsed.bytes, p >> 8, p & 255]);
      if (out.length === MAX_ADDRESSES) break;
    }
    return out;
  }

  function pack(sdp) {
    const setup = SETUPS.indexOf(line(sdp, 'setup'));
    const fingerprint = line(sdp, 'fingerprint')?.match(/^sha-256 ((?:[0-9A-F]{2}:){31}[0-9A-F]{2})$/i);
    const ufrag = line(sdp, 'ice-ufrag');
    const pwd = line(sdp, 'ice-pwd');
    const found = addresses(sdp);
    const fits = setup >= 0 && fingerprint && [ufrag, pwd].every((t) => t && ICE_TEXT.test(t) && t.length < 256)
      && found.length > 0 && (sdp.match(/^m=/gm) || []).length === 1
      && /^m=application \d+ UDP\/DTLS\/SCTP webrtc-datachannel$/m.test(sdp)
      && line(sdp, 'mid') === '0' && line(sdp, 'sctp-port') === '5000';
    if (!fits) return null;
    const text = (t) => [t.length, ...[...t].map((c) => c.charCodeAt(0))];
    return Uint8Array.from([
      setup,
      ...fingerprint[1].split(':').map((h) => parseInt(h, 16)),
      ...text(ufrag),
      ...text(pwd),
      ...found.flat(),
    ]);
  }

  // --- Bytes -> description ---

  function unpack(bytes) {
    let at = 0;
    const take = (n) => {
      if (at + n > bytes.length) throw new Error('too short');
      const out = Array.from(bytes.slice(at, at + n));
      at += n;
      return out;
    };
    const text = (min) => {
      const t = String.fromCharCode(...take(take(1)[0]));
      if (t.length < min || !ICE_TEXT.test(t)) throw new Error('bad text');
      return t;
    };

    const setup = SETUPS[take(1)[0]];
    if (!setup) throw new Error('bad setup');
    const fingerprint = take(FINGERPRINT).map((b) => b.toString(16).padStart(2, '0').toUpperCase()).join(':');
    const ufrag = text(4);
    const pwd = text(22);
    const candidates = [];
    while (at < bytes.length) {
      const [kind] = take(1);
      const form = FORMS[kind & 3];
      if (!form || kind > (SRFLX | 3) || candidates.length === MAX_ADDRESSES) throw new Error('bad address');
      const address = addressText(form, take(SIZE[form]));
      const [hi, lo] = take(2);
      const port = (hi << 8) | lo;
      if (port < 1) throw new Error('bad port');
      const srflx = kind & SRFLX;
      // Standard priorities: host addresses are tried before internet addresses.
      const priority = (srflx ? 100 : 126) * 2 ** 24 + (65535 - candidates.length) * 2 ** 8 + 255;
      candidates.push(`a=candidate:${candidates.length + 1} 1 udp ${priority} ${address} ${port} typ `
        + (srflx ? 'srflx raddr 0.0.0.0 rport 0' : 'host'));
    }
    if (!candidates.length) throw new Error('no address');

    return [
      'v=0', 'o=- 0 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0',
      'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0',
      ...candidates,
      `a=ice-ufrag:${ufrag}`, `a=ice-pwd:${pwd}`,
      `a=fingerprint:sha-256 ${fingerprint}`, `a=setup:${setup}`,
      'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:262144', '',
    ].join('\r\n');
  }

  AR.sdpPack = Object.freeze({ pack, unpack });
})(window.AR = window.AR || {});
