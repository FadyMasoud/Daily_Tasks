// Lottie (Bodymovin 5) animation for the opening screen, built in code so it can
// follow the theme colour: a ring draws itself around an open book whose pages
// pop open, then a soft pulse. 200×200, 60 fps, 1.5 s.

const FR = 60;
const OUT = 90;

// Static and animated property helpers.
// Animated keyframe values must be arrays in Lottie, even for one number.
const val  = k => ({ a: 0, k });
const anim = frames => ({
  a: 1,
  k: frames.map(([t, v], i) => {
    const s = Array.isArray(v) ? v : [v];
    return i < frames.length - 1
      ? { t, s, i: { x: [0.3], y: [1] }, o: { x: [0.5], y: [0] } } // ease-out
      : { t, s };
  }),
});

const transform = (extra = {}) => ({
  ty: 'tr', nm: 'Transform',
  p: val([0, 0]), a: val([0, 0]), s: val([100, 100]), r: val(0),
  o: val(100), sk: val(0), sa: val(0), ...extra,
});

const layerTransform = (extra = {}) => ({
  o: val(100), r: val(0), p: val([100, 100, 0]), a: val([0, 0, 0]), s: val([100, 100, 100]), ...extra,
});

const path = (v, closed = true) => ({
  ty: 'sh', nm: 'Path',
  ks: val({ i: v.map(() => [0, 0]), o: v.map(() => [0, 0]), v, c: closed }),
});

const shapeLayer = (ind, nm, ks, shapes) => ({
  ddd: 0, ind, ty: 4, nm, sr: 1, ks, ao: 0, shapes, ip: 0, op: OUT, st: 0, bm: 0,
});

/** @param {number[]} rgb  colour as [r, g, b] in 0–1 */
export function makeSplashAnimation(rgb) {
  const color = val([...rgb, 1]);
  const soft  = val([...rgb, 1]);

  // Ring: draws from 0 → 100 % while slowly turning
  const ring = shapeLayer(1, 'ring',
    layerTransform({ r: anim([[0, -90], [OUT, 270]]) }),
    [{
      ty: 'gr', nm: 'ring', it: [
        { ty: 'el', nm: 'Ellipse', d: 1, s: val([168, 168]), p: val([0, 0]) },
        { ty: 'st', nm: 'Stroke', c: color, o: val(100), w: val(7), lc: 2, lj: 2 },
        { ty: 'tm', nm: 'Trim', s: val(0), e: anim([[0, 0], [52, 100]]), o: val(0), m: 1 },
        transform(),
      ],
    }]);

  // Faint full ring behind it
  const track = shapeLayer(2, 'track', layerTransform({ o: val(14) }), [{
    ty: 'gr', nm: 'track', it: [
      { ty: 'el', nm: 'Ellipse', d: 1, s: val([168, 168]), p: val([0, 0]) },
      { ty: 'st', nm: 'Stroke', c: soft, o: val(100), w: val(7), lc: 2, lj: 2 },
      transform(),
    ],
  }]);

  // Book: two pages that scale up with a small overshoot, then a gentle pulse
  const page = (side) => {
    const s = side; // -1 left, 1 right
    return {
      ty: 'gr', nm: side < 0 ? 'left page' : 'right page', it: [
        path([[4 * s, -30], [46 * s, -38], [46 * s, 30], [4 * s, 38]]),
        { ty: 'fl', nm: 'Fill', c: color, o: val(100), r: 1 },
        transform(),
      ],
    };
  };
  const book = shapeLayer(3, 'book',
    layerTransform({
      s: anim([[14, [0, 0, 100]], [36, [112, 112, 100]], [46, [100, 100, 100]], [70, [100, 100, 100]], [80, [106, 106, 100]], [OUT, [100, 100, 100]]]),
      o: anim([[14, 0], [24, 100]]),
    }),
    [page(-1), page(1)]);

  return {
    v: '5.7.4', fr: FR, ip: 0, op: OUT, w: 200, h: 200, nm: 'splash', ddd: 0,
    assets: [], layers: [book, ring, track],
  };
}
