// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The online room panel (in index.html): the consent box, Quick play, Create a
// private room, a box for a friend's room code, and (once hosting) the room code
// with its invite link. Only sets text (textContent / value), never HTML.
// view: {
//   help     - instructions at the top
//   choose   - show the consent box, Quick play / Create and the code box
//   consent  - whether the consent box starts ticked
//   joinCode - a code to put in the code box (from a #join= link)
//   code     - the room code to show (or null to hide that part)
//   link     - the invite link that Copy / Share send
//   busy     - working on something: only Back works
// }
(function (AR) {
  'use strict';

  AR.createRoomPanel = function (doc = document) {
    const $ = (id) => doc.getElementById(id);
    const panel = $('room');
    const el = {
      help: $('room-help'), choose: $('room-choose'), consent: $('room-consent'), quick: $('room-quick'),
      create: $('room-create'), joinCode: $('room-join-code'), join: $('room-join'), out: $('room-out'),
      code: $('room-code'), copy: $('room-copy'), share: $('room-share'), status: $('room-status'), back: $('room-back'),
    };
    let handlers = {};
    let view = null;
    let link = '';
    const on = (button, name, arg = () => undefined) => button.addEventListener('click', () => handlers[name]?.(arg()));
    on(el.quick, 'quick');
    on(el.create, 'create');
    on(el.join, 'join', () => el.joinCode.value);
    on(el.back, 'back');
    el.consent.addEventListener('change', () => handlers.consent?.(el.consent.checked));
    el.joinCode.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') handlers.join?.(el.joinCode.value);
    });

    // Copy: the clipboard if allowed, otherwise show the link so it can be copied by hand.
    el.copy.addEventListener('click', async () => {
      try {
        await window.navigator.clipboard.writeText(link);
        el.status.textContent = 'Invite link copied. Paste it into a chat with your friend.';
      } catch {
        el.status.textContent = `Copy this link by hand: ${link}`;
      }
    });
    // Share (phones): send the link straight to a chat app.
    el.share.hidden = typeof window.navigator?.share !== 'function';
    el.share.addEventListener('click', () => {
      window.navigator.share({ text: `Fight me in AniRumble! Room code ${el.code.textContent}`, url: link }).catch(() => {});
    });

    return {
      get view() { return view; },
      // handlers: { quick, create, join(codeText), consent(ticked), back }
      show(newView, newHandlers) {
        view = newView;
        handlers = newHandlers;
        panel.hidden = false;
        el.help.textContent = view.help || '';
        el.choose.hidden = !view.choose;
        if (view.choose) {
          el.consent.checked = Boolean(view.consent);
          if (view.joinCode) el.joinCode.value = view.joinCode;
        }
        el.out.hidden = !view.code;
        el.code.textContent = view.code || '';
        link = view.link || '';
        el.copy.hidden = !link;
        for (const b of [el.quick, el.create, el.join, el.copy, el.share]) b.disabled = Boolean(view.busy);
        el.status.textContent = '';
      },
      status(text) { el.status.textContent = text; },
      hide() {
        panel.hidden = true;
        handlers = {};
        view = null;
        link = '';
        el.code.textContent = '';
        el.status.textContent = '';
        doc.activeElement?.blur?.(); // give the keyboard back to the game
      },
    };
  };
})(window.AR = window.AR || {});
