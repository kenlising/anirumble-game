// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The online room panel (in index.html): shows the codes to copy and the box to
// paste into. Only sets text (textContent / value), never HTML.
// view: {
//   help     - instructions at the top
//   choose   - show the "Create a room" / "Join a room" buttons
//   code     - a code to copy (or null to hide that part)
//   codeLabel, paste (label for the paste box, or null to hide it), goLabel
//   busy     - disable the buttons while working
// }
(function (AR) {
  'use strict';

  AR.createRoomPanel = function (doc = document) {
    const $ = (id) => doc.getElementById(id);
    const panel = $('room');
    const el = {
      help: $('room-help'), choose: $('room-choose'), out: $('room-out'), code: $('room-code'),
      codeLabel: $('room-code-label'), copy: $('room-copy'), share: $('room-share'), in: $('room-in'),
      paste: $('room-paste'), pasteLabel: $('room-paste-label'), go: $('room-go'), status: $('room-status'),
      back: $('room-back'), create: $('room-create'), join: $('room-join'),
    };
    let handlers = {};
    const on = (button, name) => button.addEventListener('click', () => handlers[name]?.());
    on(el.create, 'create');
    on(el.join, 'join');
    on(el.go, 'go');
    on(el.back, 'back');

    // Copy: the clipboard if allowed, otherwise select the text so it can be copied by hand.
    el.copy.addEventListener('click', async () => {
      try {
        await window.navigator.clipboard.writeText(el.code.value);
        el.status.textContent = 'Code copied. Paste it into a chat with your friend.';
      } catch {
        el.code.select();
        el.status.textContent = 'Press Ctrl+C (or long-press and Copy) to copy the code.';
      }
    });
    // Share (phones): send the code straight to a chat app.
    el.share.hidden = typeof window.navigator?.share !== 'function';
    el.share.addEventListener('click', () => { window.navigator.share({ text: el.code.value }).catch(() => {}); });

    return {
      // handlers: { create, join, go(pastedText), back }
      show(view, newHandlers) {
        handlers = { ...newHandlers, go: () => newHandlers.go?.(el.paste.value) };
        panel.hidden = false;
        el.help.textContent = view.help || '';
        el.choose.hidden = !view.choose;
        el.out.hidden = !view.code;
        el.code.value = view.code || '';
        el.codeLabel.textContent = view.codeLabel || '';
        el.in.hidden = !view.paste;
        el.pasteLabel.textContent = view.paste || '';
        el.go.textContent = view.goLabel || 'Connect';
        for (const b of [el.create, el.join, el.go, el.copy, el.share]) b.disabled = Boolean(view.busy);
        if (!view.keepPaste) el.paste.value = '';
      },
      status(text) { el.status.textContent = text; },
      hide() {
        panel.hidden = true;
        handlers = {};
        el.paste.value = '';
        el.code.value = '';
        el.status.textContent = '';
        doc.activeElement?.blur?.(); // give the keyboard back to the game
      },
    };
  };
})(window.AR = window.AR || {});
