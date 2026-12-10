// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// One fighter in 3D: its model (js/render3d/animal-model.js) built from meshes
// once, then posed every frame from the 2D fighter (where it stands, which way
// it faces, its pose), with a round shadow on whatever is below it.
//   root  - placed at the fighter's feet; mirrored to face left
//   pose  - leans, bobs, lies down when knocked out
//   spin  - turns around the body's middle (spinning specials)
//   bones - head, tail, wag (a wagging tail), wingNear, wingFar
// Each fighter has its own materials, so a hit can flash just that one white.
(function (AR) {
  'use strict';

  const { U, toWorld } = AR.camera3d;
  const PIVOTS = Object.freeze({
    body: [0, 0, 0], head: [0, 0, 0], tail: [-28, 60, 0], wag: [-30, 60, 0],
    wingNear: [-14, 104, 24], wingFar: [-14, 104, -24],
  });
  const SPIN_AT = 75;      // spins turn around this height
  const LIE_LIFT = 30;     // knocked out: lying on its back, this far up
  const FLASH = 0xffffff;
  const SHADOW_OPACITY = 0.32;

  AR.createRig3d = function (T, fighter, geo) {
    const model = AR.animalModel3d(fighter.look);
    const mats = AR.createMaterials3d(T);
    const root = new T.Group();
    const pose = new T.Group();
    const spin = new T.Group();
    root.add(pose);
    pose.add(spin);
    const inner = new T.Group(); // the model, shifted so `spin` turns around the middle
    inner.position.y = -SPIN_AT;
    spin.position.y = SPIN_AT;
    spin.add(inner);

    const bones = {};
    for (const [name, at] of Object.entries(PIVOTS)) {
      const bone = new T.Group();
      bone.position.set(...at);
      inner.add(bone);
      bones[name] = bone;
    }
    const shown = [];
    for (const shape of model.shapes) {
      const mesh = AR.mesh3d(T, shape, (s) => mats.get(s.color), geo);
      const pivot = PIVOTS[shape.bone];
      mesh.position.x -= pivot[0];
      mesh.position.y -= pivot[1];
      mesh.position.z -= pivot[2];
      bones[shape.bone].add(mesh);
      if (mesh.userData.show) shown.push(mesh);
    }

    // Arms and legs: a stretchy rod each, with a hand or foot on the end.
    const limb = (rodColor, endColor, endR) => {
      const rod = new T.Mesh(geo.cylinder, mats.get(rodColor));
      const end = new T.Mesh(geo.sphere(false), mats.get(endColor));
      end.scale.set(...(Array.isArray(endR) ? endR : [endR, endR, endR]));
      inner.add(rod, end);
      return { rod, end };
    };
    const { LEG_R, ARM_R, FOOT, HAND } = AR.LIMB_SIZES;
    const legs = [0, 1].map(() => limb(model.limbs.leg, model.limbs.foot, FOOT));
    const arms = [0, 1].map(() => limb(model.limbs.arm, model.limbs.hand, HAND));

    const shadow = new T.Mesh(new T.CircleGeometry(1, 24),
      new T.MeshBasicMaterial({ color: 0x1e0a00, transparent: true, opacity: SHADOW_OPACITY, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.renderOrder = AR.RENDER_ORDER.shadow;
    root.traverse((obj) => { obj.renderOrder = AR.RENDER_ORDER.fighter; }); // drawn over the platforms

    let flashing = false;
    function setFlash(on) {
      if (on === flashing) return;
      flashing = on;
      for (const m of mats.all()) m.emissive?.setHex(on ? FLASH : 0);
    }

    return {
      root,
      shadow,
      // Every frame: copy the 2D fighter's place and pose.
      update(f, platforms) {
        const p = AR.pose3d(f);
        root.position.set(...toWorld(f.x, f.y));
        root.scale.set(U * f.facing, U, U);
        pose.position.set(0, p.bob + (p.lying ? LIE_LIFT : 0), 0);
        pose.rotation.z = p.lying ? Math.PI / 2 : -p.lean;
        spin.rotation.z = -p.spin;
        bones.wag.rotation.z = p.wag;
        bones.wingNear.rotation.x = -p.flap;
        bones.wingFar.rotation.x = p.flap;
        p.legs.forEach((l, i) => {
          AR.placeRod3d(T, legs[i].rod, l.from, l.to, LEG_R);
          legs[i].end.position.set(l.to[0] + 5, l.to[1] + 2, l.to[2]);
        });
        p.arms.forEach((a, i) => {
          AR.placeRod3d(T, arms[i].rod, a.from, a.to, ARM_R);
          arms[i].end.position.set(...a.to);
        });
        for (const mesh of shown) mesh.visible = mesh.userData.show === 'eyes' ? p.eyes : p.tongue;
        setFlash(p.flash);
        // The shadow: on the platform or floor below, smaller the higher it is.
        const under = AR.physics.surfaceBelow(f.x, f.y, platforms);
        const size = Math.max(0.4, 1 - (under - f.y) / 400) * (f.w / 2) * U;
        shadow.position.set(...toWorld(f.x, under - 1));
        shadow.scale.set(size, size, 1);
      },
      dispose() {
        mats.dispose();
        shadow.geometry.dispose();
        shadow.material.dispose();
      },
    };
  };
})(window.AR = window.AR || {});
