// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The online mode of the fight screen (see js/scenes/fight.js): this player
// uses player 1's keys (or touch) on their own device; the friend's buttons
// come over the connection, frame by frame (lockstep, js/net/online-feed.js).
// online: { session, fight (this fight's number), delay (lockstep frames) }.
(function (AR) {
  'use strict';

  AR.createOnlinePlay = function (director, match, picks, { session, fight, delay }) {
    const me = session.me;
    const feed = AR.createOnlineFeed({ session, fight, delay, fingerprint: () => AR.fightFingerprint(match.fighters) });
    match.battle.tags[me].text = 'YOU';
    let left = false;

    const play = {
      me, // the fighter played on this device
      pauseItems: [{ id: 'resume', label: 'Back to the fight' }, { id: 'title', label: 'Leave room' }],
      pauseStops: false, // the friend is still playing
      keys: me ? [false, true] : [true, false],
      tags: me ? ['(FRIEND)', ''] : ['', '(FRIEND)'],
      note: 'Online match',
      frame(inputs) {
        session.tick();
        return feed.next(inputs[0].held);
      },
      played: () => feed.played(),
      // Something went wrong: the message to show, or null.
      problem() {
        if (session.status === 'closed') return session.reason || 'The connection was lost.';
        if (feed.outOfSync) return 'The two games got out of sync.';
        return null;
      },
      waiting: () => feed.waiting,
      toSelect: () => director.go('onlineSelect', { session, picks, fight }),
      // Back to the lobby, saying why.
      leave() {
        if (left) return;
        left = true;
        const reason = play.problem() || 'You left the room.';
        director.go('online', session.handOff(reason, !feed.outOfSync)); // out of sync: both start afresh
      },
    };
    return play;
  };
})(window.AR = window.AR || {});
