// Small math helpers and the seeded random generator. The seed is what makes
// a world reproducible: the same seed grows the same vale, which the staged
// screenshot scenes rely on to frame the same moment every time.

/** A tiny fast seeded PRNG (mulberry32). Returns a function giving [0, 1). */
export function mulberry32(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

/** Smooth in-out easing for camera and flicker work. */
export function easeInOut(t) {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

/** Distance between two points, named so call sites read plainly. */
export function distance(x1, y1, x2, y2) {
  return Math.hypot(x2 - x1, y2 - y1);
}

/** Pick a point at a random angle and distance band around (x, y). */
export function ringPoint(rng, x, y, minDist, maxDist) {
  const angle = rng() * Math.PI * 2;
  const dist = minDist + rng() * (maxDist - minDist);
  return { x: x + Math.cos(angle) * dist, y: y + Math.sin(angle) * dist, angle };
}

/** A random number in [min, max) from a seeded generator. */
export function randRange(rng, min, max) {
  return min + rng() * (max - min);
}
