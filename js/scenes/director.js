// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Switches between screens (scenes): title, select, fight.
// Each scene file adds a factory to AR.SCENES: (director, args) -> scene, where
// a scene has update(inputs), draw(ctx) and optionally escape(), tap(x, y),
// scroll(dy), leave() (called when another screen takes over)
// and usesPad (true when it needs the on-screen touch pad).
// director.env holds things every scene shares (arena, HUD, debug options).
(function (AR) {
  'use strict';

  AR.SCENES = {};

  AR.createDirector = function ({ scenes = AR.SCENES, env = {} } = {}) {
    let scene = null;
    const d = {
      env,
      name: null,
      get scene() { return scene; },
      go(name, args = {}) {
        if (!scenes[name]) throw new Error(`Unknown scene: ${name}`);
        scene?.leave?.(); // the old screen tidies up (a 3D fight frees its 3D things)
        d.name = name;
        scene = scenes[name](d, args);
      },
      update: (inputs) => scene.update(inputs),
      draw: (ctx) => scene.draw(ctx),
      escape: () => scene.escape?.(),
      canEscape: () => Boolean(scene.escape), // whether a Back button makes sense here
      usesPad: () => Boolean(scene.usesPad),  // fights need the touch pad; menus are tapped
      tap: (x, y) => scene.tap?.(x, y),       // a touch at game position (x, y)
      scroll: (dy) => scene.scroll?.(dy),     // drag or mouse wheel: move a list by dy (down is positive)
      pause: () => scene.pause?.(),           // the page was hidden: pause a fight
      emit: (type, data) => env.events?.emit(type, data), // report something for sound
    };
    return d;
  };
})(window.AR = window.AR || {});
