// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// A fighter's 3D model and pose, as plain data (shapes: js/render3d/shapes-3d.js).
//   AR.animalModel3d(look) -> { shapes, limbs }   built once per fighter
//   AR.pose3d(f)          -> where everything is this frame
// The model is the shared skeleton (body, belly, head), a cute face
// (js/render3d/face-3d.js), tufts of fur if it is furry (feathers on a bird), plus the 3D
// versions of the animal's parts (js/render3d/*parts-3d.js), in the colours
// of the animal each part came from (and its colour skin). Arms and legs
// bend every frame, so they are listed as limbs, not shapes. The pose comes
// from the same rules as the 2D drawing (AR.animalPose), so a punch, kick,
// block or knockout looks the same in both.
// Each shape carries its coat (js/render3d/coat-3d.js): the body's fur,
// feathers or scales, or a part's own (horn, shell, fin); eyes, teeth and
// other small or shiny bits stay bare.
(function (AR) {
  'use strict';

  const { ball, RIG, WHITE, OUTLINE } = AR.shapes3d;

  const bare = (s) => s.eye || s.shine || s.face || s.show || s.ink === false || s.color === WHITE || s.color === OUTLINE;
  // A shape that names its own coat (a feather's vane) keeps it.
  const withCoat = (coat) => (s) => (bare(s) || s.coat ? s : Object.freeze({ ...s, coat }));

  // Feet and hands wear the coat too, a furry animal's with tufts round its
  // ankles and wrists (js/render3d/fur-3d.js); hooves and claws keep their horn.
  const coatEnds = (ends, look, coat) => Object.freeze({
    ...ends,
    foot: Object.freeze([...ends.foot, ...AR.furCuffs(look, 'foot', ends.leg)].map(withCoat(coat))),
    hand: Object.freeze([...ends.hand, ...AR.furCuffs(look, 'hand', ends.arm)].map(withCoat(coat))),
  });

  AR.animalModel3d = function (look) {
    const c = look.colors;
    const parts = ['back', 'mid', 'face'].flatMap((layer) => look.layers[layer]);
    const coat = AR.coatOf(look.animal);
    // The skin always wears the coat, even in white (a white chicken is still feathered).
    const skin = (s) => Object.freeze({ ...s, coat });
    const shapes = [
      ...[
        ball([RIG.body.x, RIG.body.y, 0], [RIG.body.rx, RIG.body.ry, RIG.body.rz], c.body),
        ball([RIG.body.x + 14, RIG.body.y - 6, 0], [22, 30, 25], c.belly),
        ball([RIG.head.x, RIG.head.y, 0], RIG.head.r, c.body, { bone: 'head' }),
        ...AR.fur3d(look), // tufts of fur, on a furry animal (js/render3d/fur-3d.js)
        ...AR.feathers3d(look), // or feathers all over, on a bird (js/render3d/feathers-3d.js)
      ].map(skin),
      ...[
        ...AR.face3d(look),
        ...(AR.build3d(look.animal).coil ? AR.coil3d(c) : []), // a snake rests on its coiled tail
      ].map(withCoat(coat)),
      ...parts.flatMap(({ name, colors }) => AR.PARTS_3D[name](colors).map(withCoat(AR.coatOfPart(name) || coat))),
    ].map((s) => (s.bone ? s : Object.freeze({ ...s, bone: 'body' })));
    return Object.freeze({
      shapes: Object.freeze(shapes),
      coat, // the arms' and legs' coat
      // Limb colours: legs and arms in the body colour, with feet in the accent.
      limbs: Object.freeze({ leg: c.body, foot: c.accent, arm: c.body, hand: c.body }),
      // Its own feet and hands (hooves, paws, bird feet...) and limb thickness (builds-3d.js).
      ends: coatEnds(AR.limbEnds3d(look), look, coat),
    });
  };

  const REST_HAND = Object.freeze([22, 72]);
  const GUARDING = new Set(['block', 'blockstun']);

  // From a 2D pose point [x, y down] to 3D (y up) at depth z.
  const up = ([x, y], z) => [x, -y, z];

  AR.pose3d = function (f) {
    const p = AR.animalPose(f);
    const R = AR.ANIMAL_RIG;
    // Legs: far one (index 0) and near one (index 1, the one that kicks).
    const legs = R.hips.map((hx, i) => {
      const side = i === 0 ? -1 : 1;
      const foot = AR.animalFoot(p, hx, i);
      const z = side * RIG.hipZ;
      return Object.freeze({ from: [hx * 0.4, RIG.hipY, z], to: up(foot, z) });
    });
    // Arms: the near one punches and throws; the far one rests, or guards too.
    const farHand = GUARDING.has(f.state) || p.both ? up(p.hand, 0) : [REST_HAND[0], REST_HAND[1], 0];
    const arms = [-1, 1].map((side) => {
      const z = side * RIG.shoulderZ;
      const hand = side > 0 ? up(p.hand, z) : [farHand[0], farHand[1], z];
      return Object.freeze({ from: [RIG.shoulder[0], RIG.shoulder[1], z], to: hand });
    });
    return Object.freeze({
      kicking: Boolean(p.kick), // a snake's tail only shows whipping out to kick
      lean: p.lean,
      bob: -p.bob,       // 2D bob is downwards
      spin: p.spin,
      lying: p.lying,
      legs: Object.freeze(legs),
      arms: Object.freeze(arms),
      flap: f.grounded ? 0 : Math.sin(f.age * 0.6) * 0.6,
      wag: Math.sin(f.age * 0.4) * 0.35,
      tongue: f.age % 90 <= 25,
      eyes: f.state !== 'ko',
      flash: f.flash > 0,
    });
  };
})(window.AR = window.AR || {});
