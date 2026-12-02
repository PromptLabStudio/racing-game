// The circuit: a closed loop built from a Catmull-Rom spline through hand-placed
// control points, sampled into a dense centreline. Everything the race needs —
// where the asphalt is, which way it runs, where the start line sits — comes from
// that centreline, so the track, the minimap and the autopilot all agree with each
// other by construction.

import { TRACK_HALF_WIDTH } from './config.js';

/** Control points of the loop, in world pixels. The dip in the middle is an S-bend. */
const CONTROL = [
  [420, 300],
  [920, 215],
  [1520, 235],
  [2120, 300],
  [2470, 460],
  [2520, 820],
  [2310, 1060],
  [2360, 1360],
  [2110, 1560],
  [1600, 1500],
  [1410, 1240],
  [1110, 1300],
  [900, 1560],
  [500, 1500],
  [300, 1200],
  [350, 900],
  [280, 600],
];

/** How far apart, in pixels, two neighbouring centreline samples sit. */
const SAMPLE_STEP = 8;

/** Catmull-Rom through four points, t in [0, 1]. */
function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/**
 * Sample the closed spline into a centreline: an array of {x, y, angle} where angle
 * is the driving direction there, plus the loop's total length. Sample 0 is the
 * start/finish line.
 */
export function buildTrack() {
  const n = CONTROL.length;
  const raw = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = CONTROL[(i - 1 + n) % n];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n];
    const p3 = CONTROL[(i + 2) % n];
    const segLen = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const steps = Math.max(4, Math.round(segLen / SAMPLE_STEP));
    for (let s = 0; s < steps; s += 1) {
      const [x, y] = catmull(p0, p1, p2, p3, s / steps);
      raw.push({ x, y });
    }
  }
  const points = raw.map((p, i) => {
    const next = raw[(i + 1) % raw.length];
    return { x: p.x, y: p.y, angle: Math.atan2(next.y - p.y, next.x - p.x) };
  });
  let length = 0;
  for (let i = 0; i < points.length; i += 1) {
    const next = points[(i + 1) % points.length];
    length += Math.hypot(next.x - points[i].x, next.y - points[i].y);
  }
  return { points, length, halfWidth: TRACK_HALF_WIDTH, count: points.length };
}

/**
 * Index of the centreline sample nearest to (x, y). `hint` is the last known
 * index: the search walks outwards from it, so the common case stays cheap, and
 * falls back to a full scan when the car is far from the hint.
 */
export function nearestIndex(track, x, y, hint) {
  const pts = track.points;
  const n = pts.length;
  const dist2 = (i) => {
    const dx = pts[i].x - x;
    const dy = pts[i].y - y;
    return dx * dx + dy * dy;
  };
  let best = hint;
  let bestD = dist2(hint);
  for (let d = 1; d <= 60; d += 1) {
    let improved = false;
    for (const i of [(hint + d) % n, (hint - d + n) % n]) {
      const dd = dist2(i);
      if (dd < bestD) {
        bestD = dd;
        best = i;
        improved = true;
      }
    }
    if (!improved && d > 8) break;
  }
  if (bestD > track.halfWidth * track.halfWidth * 4) {
    for (let i = 0; i < n; i += 1) {
      const dd = dist2(i);
      if (dd < bestD) {
        bestD = dd;
        best = i;
      }
    }
  }
  return { index: best, distance: Math.sqrt(bestD) };
}

/** The centreline point `ahead` samples past index `i` (wrapping around the loop). */
export function pointAhead(track, i, ahead) {
  return track.points[(i + ahead) % track.count];
}
