// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// One fighter in 3D: its model (js/render3d/animal-model.js) built from meshes
// once, then posed every frame from the 2D fighter (where it stands, which way
// it faces, its pose), with a round shadow on whatever is below it.
//   root  - placed at the fighter's feet; mirrored to face left
//   pose  - leans, bobs, lies down when knocked out
//   spin  - turns around the body's middle (spinning specials)
//   bones - head, tail, wag (a wagging tail), wingNear, wingFar
// The head is drawn bigger than the 2D one (a big round head, nearly as big
// as the body, is what makes a cartoon animal cute), growing up from the neck.
// The eyes blink and the body squashes and stretches (js/render3d/alive-3d.js).
// Each fighter has its own materials, so a hit can flash just that one white.
// Loose parts move as if they had weight (js/animals/sway.js): the tail bone
// swings, and a part shape marked { sway: kind, root, side } turns about its
// root on that kind's spring (ears, whiskers, manes, trunks, antennae, fins).
(function (AR) {
  'use strict';

  const { U, toWorld } = AR.camera3d;
  const PIVOTS = Object.freeze({
    body: [0, 0, 0], head: [10, 104, 0], tail: [-28, 60, 0], wag: [-30, 60, 0],
    wingNear: [-14, 104, 24], wingFar: [-14, 104, -24],
  });
  const HEAD_SCALE = 1.25; // around the neck (the head bone's pivot)
  const SHUT = 0.1;         // how open a shut eye is (a thin line)
  const SPIN_AT = 75;      // spins turn around this height
  const LIE_LIFT = 30;     // knocked out: lying on its back, this far up
  const FLASH = 0xffffff;
  const SHADOW_OPACITY = 0.32;

  AR.createRig3d = function (T, fighter, geo, rand = Math.random) {
    const model = AR.animalModel3d(fighter.look);
    const mats = AR.createMaterials3d(T);
    const alive = AR.createAlive3d(rand);
    const look = (s) => mats.get(s.color, s.eye ? { glow: true } : { toon: true, coat: s.coat });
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
    bones.head.scale.setScalar(HEAD_SCALE);

    // Swaying parts: a group at each part's root, on its bone, turned every frame.
    const swaying = new Map(); // key -> { group, kind, side, root }
    const swayGroup = (shape) => {
      const gain = shape.gain ?? 1;
      const key = [shape.bone, shape.sway, shape.side || 0, gain, ...shape.root].join();
      if (!swaying.has(key)) {
        const group = new T.Group();
        const pivot = PIVOTS[shape.bone];
        group.position.set(shape.root[0] - pivot[0], shape.root[1] - pivot[1], shape.root[2] - pivot[2]);
        bones[shape.bone].add(group);
        swaying.set(key, { group, kind: shape.sway, side: shape.side || 0, gain, root: shape.root });
      }
      return swaying.get(key);
    };
    // Where a shape hangs: its swaying group (and the point it is measured from), or its bone.
    const holderOf = (shape) => {
      if (!shape.sway) return { parent: bones[shape.bone], origin: PIVOTS[shape.bone] };
      const s = swayGroup(shape);
      return { parent: s.group, origin: s.root };
    };

    // Each eye is a little group at its centre, so it can squash shut there.
    const eyes = new Map();
    const eyeGroup = (shape) => {
      const key = shape.eye.join();
      if (!eyes.has(key)) {
        const g = new T.Group();
        const { parent, origin } = holderOf(shape);
        g.position.set(shape.eye[0] - origin[0], shape.eye[1] - origin[1], shape.eye[2] - origin[2]);
        parent.add(g);
        eyes.set(key, g);
      }
      return eyes.get(key);
    };
    const shown = [];
    const shines = [];
    for (const shape of model.shapes) {
      const mesh = AR.mesh3d(T, shape, look, geo, false, mats.ink());
      const holder = holderOf(shape);
      const origin = shape.eye || holder.origin;
      mesh.position.x -= origin[0];
      mesh.position.y -= origin[1];
      mesh.position.z -= origin[2];
      (shape.eye ? eyeGroup(shape) : holder.parent).add(mesh);
      if (mesh.userData.show) shown.push(mesh);
      if (shape.shine) shines.push(mesh);
    }

    // Arms and legs: a stretchy rod each, with the animal's own hand or foot on
    // the end (a hoof, a paw, bird toes...: js/render3d/builds-3d.js), all outlined.
    const { leg: LEG_R, arm: ARM_R, foot: FOOT, hand: HAND } = model.ends;
    const ink = AR.INK_3D.width;
    const limb = (rodColor, rodR, endShapes) => {
      const rod = new T.Mesh(geo.cylinder, mats.get(rodColor, { toon: true, coat: model.coat }));
      AR.addInk3d(T, rod, geo.cylinder, mats.ink(), [(rodR + ink) / rodR, 1, (rodR + ink) / rodR]);
      const end = new T.Group();
      for (const shape of endShapes) end.add(AR.mesh3d(T, shape, look, geo, false, mats.ink()));
      inner.add(rod, end);
      return { rod, end };
    };
    const legs = [0, 1].map(() => limb(model.limbs.leg, LEG_R, FOOT));
    // A snake has no legs: it rests on its coil (part of the model), and its
    // tail whips out as the near "leg" when it kicks.
    const coiled = Boolean(AR.build3d(fighter.look.animal).coil);
    const COIL_FRONT = Object.freeze([8, 22, 26]); // leg marks and the leg wrap go on the coil
    const arms = [0, 1].map(() => limb(model.limbs.arm, ARM_R, HAND));

    // Fight marks (js/render3d/marks-3d.js): rebuilt whenever the fighter's list changes
    // (a new hit, the oldest fading, or a new round healing them all).
    let marksShown = [];
    const markObjects = []; // meshes on the head and body bones
    const legMarks = [];    // { group, t }: on the near leg, moved with it every frame
    function syncMarks(f) {
      const marks = f.injury?.marks || [];
      if (marks.length === marksShown.length && marks.every((m, i) => m === marksShown[i])) return;
      for (const obj of markObjects) obj.parent.remove(obj);
      for (const { group } of legMarks) inner.remove(group);
      markObjects.length = 0;
      legMarks.length = 0;
      for (const m of marks) {
        if (m.zone === 'legs') {
          const group = new T.Group();
          for (const shape of AR.legMarkShapes3d(m, LEG_R)) group.add(AR.mesh3d(T, shape, look, geo));
          inner.add(group);
          legMarks.push({ group, t: 0.45 + m.v * 0.15 }); // partway down the leg
          continue;
        }
        const { bone, shapes } = AR.markShapes3d(m);
        for (const shape of shapes) {
          const mesh = AR.mesh3d(T, shape, look, geo);
          mesh.position.x -= PIVOTS[bone][0];
          mesh.position.y -= PIVOTS[bone][1];
          mesh.position.z -= PIVOTS[bone][2];
          bones[bone].add(mesh);
          markObjects.push(mesh);
        }
      }
      marksShown = [...marks];
    }

    // Bandages on injured parts (marks-3d.js), rebuilt when the injuries change.
    let bandagesFor = '';
    const bandageObjects = [];
    const legWrap = new T.Group(); // around the near leg, turned along it every frame
    inner.add(legWrap);
    const UP = new T.Vector3(0, 1, 0);
    const legDir = new T.Vector3();
    function syncBandages(f) {
      const has = f.injury?.has || [];
      const key = has.join();
      if (key === bandagesFor) return;
      bandagesFor = key;
      for (const obj of bandageObjects) obj.parent.remove(obj);
      bandageObjects.length = 0;
      for (const id of has) {
        const shapes = id === 'legs' ? AR.legBandageShapes3d(LEG_R) : AR.bandageShapes3d(id)?.shapes || [];
        const bone = id === 'legs' ? null : AR.bandageShapes3d(id).bone;
        for (const shape of shapes) {
          const mesh = AR.mesh3d(T, shape, look, geo, false, mats.ink());
          if (bone) {
            mesh.position.x -= PIVOTS[bone][0];
            mesh.position.y -= PIVOTS[bone][1];
            mesh.position.z -= PIVOTS[bone][2];
            bones[bone].add(mesh);
          } else legWrap.add(mesh);
          bandageObjects.push(mesh);
        }
      }
    }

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
      // First person: this is the player's own fighter, seen from inside its
      // head. Only the arms and legs show (punching and kicking in front).
      firstPerson(on) {
        for (const bone of Object.values(bones)) bone.visible = !on;
        shadow.visible = !on;
      },
      // Every frame: copy the 2D fighter's place and pose.
      update(f, platforms) {
        const p = AR.pose3d(f);
        const life = alive.update(f);
        root.position.set(...toWorld(f.x, f.y));
        root.scale.set(U * f.facing, U, U);
        pose.position.set(0, p.bob + (p.lying ? LIE_LIFT : 0), 0);
        pose.rotation.z = p.lying ? Math.PI / 2 : -p.lean;
        if (p.lying) pose.scale.set(1, 1, 1);
        else pose.scale.set(life.sx, life.sy, life.sx); // squash and stretch, from the feet
        spin.rotation.z = -p.spin;
        // Loose parts on their springs (js/animals/sway.js).
        const sway = AR.sway(f);
        bones.tail.rotation.set(0, sway.tail.y, sway.tail.z);
        bones.wag.rotation.set(0, sway.tail.y * 0.5, p.wag + sway.tail.z * 0.5);
        for (const { group, kind, side, gain } of swaying.values()) {
          const s = sway[kind];
          group.rotation.set(side * (s.x || 0) * gain, kind === 'tail' ? s.y * gain : 0, s.z * gain);
        }
        bones.wingNear.rotation.x = -p.flap;
        bones.wingFar.rotation.x = p.flap;
        p.legs.forEach((l, i) => {
          const shown = !coiled || (i === 1 && p.kicking);
          legs[i].rod.visible = legs[i].end.visible = shown;
          if (!shown) return;
          const from = coiled ? [-6, 20, l.from[2]] : l.from; // out of the coil
          AR.placeRod3d(T, legs[i].rod, from, l.to, LEG_R);
          legs[i].end.position.set(l.to[0] + 3, l.to[1] + 2, l.to[2]);
        });
        syncMarks(f);
        syncBandages(f);
        const near = coiled && !p.kicking ? { from: COIL_FRONT, to: [COIL_FRONT[0] + 10, COIL_FRONT[1], COIL_FRONT[2]] } : p.legs[1];
        // The leg wrap: partway down the near leg, turned to run along it.
        legWrap.position.set(...near.from.map((v, k) => v + (near.to[k] - v) * 0.46));
        legDir.set(near.to[0] - near.from[0], near.to[1] - near.from[1], near.to[2] - near.from[2]);
        if (legDir.lengthSq() > 0) legWrap.quaternion.setFromUnitVectors(UP, legDir.normalize());
        for (const { group, t } of legMarks) group.position.set(...near.from.map((v, k) => v + (near.to[k] - v) * t));
        p.arms.forEach((a, i) => {
          AR.placeRod3d(T, arms[i].rod, a.from, a.to, ARM_R);
          arms[i].end.position.set(...a.to);
        });
        for (const mesh of shown) mesh.visible = p.tongue;
        // Eyes: shut when knocked out, and now and then for a blink.
        const shut = p.eyes ? life.blink : 1;
        for (const g of eyes.values()) g.scale.y = 1 - (1 - SHUT) * shut;
        for (const mesh of shines) mesh.visible = shut < 0.5;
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
