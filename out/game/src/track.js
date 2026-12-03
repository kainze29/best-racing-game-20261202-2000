// Merapi Grand Prix: track geometry. One job: turn the control points in
// config.js into a sampled centreline, and answer "where on the track is
// this point?" for physics, AI, lap counting and rendering.
import { TRACK_POINTS, TRACK_WIDTH } from './config.js';

const SAMPLE_STEP = 4;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

/** Sample the closed Catmull-Rom loop into evenly spaced centreline points. */
export function buildTrack() {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const raw = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let k = 0; k < 12; k += 1) raw.push(catmullRom(p0, p1, p2, p3, k / 12));
  }
  // Resample to even spacing so distance along the track is linear in index:
  // walk the raw polyline by cumulative distance and interpolate each
  // SAMPLE_STEP exactly. (An earlier version kept nearly every raw point,
  // so the samples were ~22px apart while step claimed 4px, and every
  // distance in the game was wrong by ~5x.)
  const cum = [0];
  for (let i = 1; i <= raw.length; i += 1) {
    const a = raw[i - 1];
    const b = raw[i % raw.length];
    cum.push(cum[i - 1] + Math.hypot(b.x - a.x, b.y - a.y));
  }
  const total = cum[raw.length];
  const count = Math.floor(total / SAMPLE_STEP);
  const samples = [];
  let seg = 0;
  for (let k = 0; k < count; k += 1) {
    const d = k * SAMPLE_STEP;
    while (seg < raw.length - 1 && cum[seg + 1] < d) seg += 1;
    const f = (d - cum[seg]) / (cum[seg + 1] - cum[seg]);
    const a = raw[seg];
    const b = raw[(seg + 1) % raw.length];
    samples.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });
  }
  const length = count * SAMPLE_STEP;
  // Heading and curvature per sample, from neighbours.
  const heading = new Float64Array(count);
  const curve = new Float64Array(count);
  for (let i = 0; i < count; i += 1) {
    const a = samples[(i - 1 + count) % count];
    const b = samples[(i + 1) % count];
    heading[i] = Math.atan2(b.y - a.y, b.x - a.x);
    const h0 = Math.atan2(samples[i].y - a.y, samples[i].x - a.x);
    const h1 = Math.atan2(b.y - samples[i].y, b.x - samples[i].x);
    let dh = h1 - h0;
    while (dh > Math.PI) dh -= 2 * Math.PI;
    while (dh < -Math.PI) dh += 2 * Math.PI;
    curve[i] = dh / SAMPLE_STEP;
  }
  return { points: samples, count, length, heading, curve, step: SAMPLE_STEP };
}

/**
 * Nearest centreline sample to (x, y), searching a window around a previous
 * guess so a car never snaps across the track. Returns { index, dist }.
 */
export function nearestSample(track, x, y, guess) {
  const { points, count } = track;
  let best = guess;
  let bestD = Infinity;
  for (let off = -48; off <= 48; off += 1) {
    const i = (((guess + off) % count) + count) % count;
    const dx = points[i].x - x;
    const dy = points[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

/** True when (x, y) is on the asphalt, within the track's half width. */
export function isOnTrack(track, x, y, guess) {
  const near = nearestSample(track, x, y, guess);
  return { on: near.dist <= TRACK_WIDTH / 2, ...near };
}

/** Signed lateral offset from the centreline at sample `index`. */
export function lateralOffset(track, index, x, y) {
  const h = track.heading[index];
  const p = track.points[index];
  const dx = x - p.x;
  const dy = y - p.y;
  return -dx * Math.sin(h) + dy * Math.cos(h);
}

/**
 * The racing line point `ahead` px in front of sample `index`, pulled toward
 * the inside of the corner ahead: the line an AI (and a good player) takes.
 */
export function racingLinePoint(track, index, ahead) {
  const steps = Math.round(ahead / track.step);
  const i = (index + steps) % track.count;
  const p = track.points[i];
  const h = track.heading[i];
  // Look further ahead for the corner direction and cut toward its inside.
  const j = (index + steps * 2) % track.count;
  const k = Math.abs(track.curve[j]) > 0.0004 ? Math.sign(track.curve[j]) : 0;
  const cut = k * TRACK_WIDTH * 0.22;
  return { x: p.x - Math.sin(h) * cut, y: p.y + Math.cos(h) * cut, heading: h };
}

/** Checkpoints at quarter distance, used to stop lap-count cheating. */
export function checkpointIndexes(track) {
  return [0.25, 0.5, 0.75].map((f) => Math.floor(f * track.count));
}
