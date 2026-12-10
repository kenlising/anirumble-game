// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Loads Three.js (js/vendor/three/, MIT licence: the free 3D drawing library)
// from this site, only when the 3D mode is first played, so 2D players never
// download it. It is the only file that names the library.
(function (AR) {
  'use strict';

  const LIBRARY = 'js/vendor/three/three.min.js';
  let loading = null;

  // Resolves to the THREE library, or rejects if it can't load.
  AR.loadThree = function (doc = document) {
    if (window.THREE) return Promise.resolve(window.THREE);
    loading ||= new Promise((resolve, reject) => {
      const s = doc.createElement('script');
      s.src = LIBRARY;
      s.addEventListener('load', () => (window.THREE ? resolve(window.THREE) : reject(new Error('3D could not start.'))));
      s.addEventListener('error', () => { loading = null; reject(new Error('3D could not load. Check your connection.')); });
      doc.head.append(s);
    });
    return loading;
  };
})(window.AR = window.AR || {});
