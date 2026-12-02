// track.js — the shape of the road: one lap of desert highway, built from
// named sections (straights, sweepers, a hill climb, an S-bend) so the track
// has a shape you remember, not an oval. Deterministic from a seed.
import { ROAD } from './config.js';

/** Tiny seeded generator (mulberry32): same seed, same road, every run. */
export function makeSeeded(seed) {
  let a = seed | 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function easeIn(start, end, t) {
  return start + (end - start) * t * t;
}
function easeInOut(start, end, t) {
  return start + (end - start) * (-Math.cos(t * Math.PI) / 2 + 0.5);
}
function easeOut(start, end, t) {
  return start + (end - start) * (1 - (1 - t) * (1 - t));
}

/** One lap, as a list of sections: [enter, hold, leave, curve, hill]. */
const LAP_SECTIONS = [
  [30, 60, 30, 0, 0], // opening straight, sun dead ahead
  [20, 40, 20, 2, 12], // long right sweeper climbing
  [15, 30, 15, 0, -12], // crest and drop
  [25, 45, 25, -3, 0], // left sweeper, brake-early corner
  [10, 20, 10, 0, 18], // hill climb toward the sun
  [20, 30, 20, 4, -18], // hard right, downhill
  [12, 18, 12, -4, 0], // S-bend left
  [12, 18, 12, 4, 0], // S-bend right
  [25, 50, 25, 0, 6], // valley straight
  [20, 35, 20, -2, -6], // gentle left, sunset straight
  [30, 70, 30, 0, 0], // final straight to the line
];

function buildSegments(sections) {
  const segments = [];
  let lastY = 0;
  function addSegment(curve, y) {
    const index = segments.length;
    segments.push({
      index,
      curve,
      p1: { world: { x: 0, y: lastY, z: index * ROAD.segmentLength }, camera: {}, screen: {} },
      p2: { world: { x: 0, y, z: (index + 1) * ROAD.segmentLength }, camera: {}, screen: {} },
      color: Math.floor(index / ROAD.rumbleLength) % 2 === 0 ? 'light' : 'dark',
      sprites: [],
    });
    lastY = y;
  }
  function addRoad(enter, hold, leave, curve, y) {
    const startY = lastY;
    const endY = startY + y * ROAD.segmentLength;
    const total = enter + hold + leave;
    for (let n = 0; n < enter; n += 1) addSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
    for (let n = 0; n < hold; n += 1) addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
    for (let n = 0; n < leave; n += 1) addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
  }
  for (const section of sections) addRoad(section[0], section[1], section[2], section[3], section[4]);
  return segments;
}

/**
 * Build the track. The road closes on itself: the last segment's height is
 * eased back to the first segment's, so lap 3 ends where lap 1 began.
 */
export function buildTrack(seed) {
  const random = makeSeeded(seed);
  // A little seed jitter on the sweeper strengths keeps seeds distinct
  // without changing the track's remembered shape.
  const sections = LAP_SECTIONS.map((s) => {
    const jitter = (random() - 0.5) * 0.6;
    return [s[0], s[1], s[2], s[3] === 0 ? 0 : s[3] + jitter, s[4]];
  });
  const segments = buildSegments(sections);
  const finish = segments.length - 1;
  // Close the loop in height so the finish line sits on level ground.
  const drop = segments[finish].p2.world.y;
  for (let i = 0; i < segments.length; i += 1) {
    const t = i / segments.length;
    segments[i].p1.world.y -= drop * t;
    segments[i].p2.world.y -= drop * ((i + 1) / segments.length);
  }
  return { segments, length: segments.length * ROAD.segmentLength, finishIndex: finish };
}

/** The segment a given distance along the track sits in. */
export function segmentAt(track, z) {
  const wrapped = ((z % track.length) + track.length) % track.length;
  return track.segments[Math.floor(wrapped / ROAD.segmentLength)];
}

/** How sharply the road bends in the next `ahead` segments (0 = straight). */
export function curveAhead(track, z, ahead) {
  let total = 0;
  const base = segmentAt(track, z);
  for (let i = 0; i < ahead; i += 1) {
    total += track.segments[(base.index + i) % track.segments.length].curve;
  }
  return total / ahead;
}
