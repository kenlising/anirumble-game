// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Invite and reply codes: the connection details one game gives the other,
// squeezed into text that can be pasted into any chat app.
//   AR1i.xxxx - invite code (from the host)
//   AR1r.xxxx - reply code (from the guest)
// Usually only the parts of the details that change are sent (js/net/sdp-pack.js,
// about 120 characters); otherwise all of them, compressed when the browser can.
// Written in letters, digits, "-" and "_" only. They include this device's
// connection address (IP).
(function (AR) {
  'use strict';

  const PREFIX = { invite: 'AR1i', reply: 'AR1r' };
  const MAX_CODE = 8000;
  const MAX_DETAILS = 12000;

  // Bytes <-> URL-safe base64 text.
  const toText = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const fromText = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

  // Run bytes through a browser (de)compression stream.
  async function pipe(bytes, Stream) {
    const out = new Response(new Blob([bytes]).stream().pipeThrough(new Stream('deflate-raw')));
    return new Uint8Array(await out.arrayBuffer());
  }
  const canCompress = () => typeof window.CompressionStream === 'function' && typeof window.Response === 'function';

  AR.codes = Object.freeze({
    // kind: 'invite' or 'reply'. details: the connection description (text).
    async make(kind, details) {
      // 'm' = only the parts that change, 'z' = all, compressed, 'p' = all, plain (older browsers).
      const packed = AR.sdpPack.pack(details);
      if (packed) return `${PREFIX[kind]}m.${toText(packed)}`;
      const raw = new TextEncoder().encode(details);
      return canCompress()
        ? `${PREFIX[kind]}z.${toText(await pipe(raw, window.CompressionStream))}`
        : `${PREFIX[kind]}p.${toText(raw)}`;
    },

    // A pasted code -> the connection description. Throws a message to show the
    // player when the code is the wrong kind or damaged.
    async read(kind, pasted) {
      const code = String(pasted || '').replace(/\s+/g, '');
      const other = kind === 'invite' ? 'reply' : 'invite';
      if (code.startsWith(PREFIX[other])) throw new Error(`That is a ${other} code. Paste the ${kind} code here.`);
      const match = code.match(/^AR1[ir]([mzp])\.([A-Za-z0-9_-]+)$/);
      if (!code.startsWith(PREFIX[kind]) || !match || code.length > MAX_CODE) {
        throw new Error(`That doesn't look like an AniRumble ${kind} code. Copy the whole code and try again.`);
      }
      let details;
      try {
        const bytes = fromText(match[2]);
        details = match[1] === 'm' ? AR.sdpPack.unpack(bytes)
          : new TextDecoder().decode(match[1] === 'z' ? await pipe(bytes, window.DecompressionStream) : bytes);
      } catch {
        throw new Error('That code is damaged (part of it may be missing). Copy the whole code again.');
      }
      if (details.length > MAX_DETAILS || !details.startsWith('v=0')) throw new Error('That code is damaged. Ask for a new one.');
      return details;
    },
  });
})(window.AR = window.AR || {});
