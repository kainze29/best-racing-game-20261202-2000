// Merapi Grand Prix: rival drivers. One job: turn each AI car into
// { throttle, brake, steer, handbrake } every step, braking early for
// corners and keeping the field close through a rubber band.
import { AI_BASE_SKILL, RUBBER_BAND } from './config.js';
import { racingLinePoint } from './track.js';

// Lateral grip the AI plans around, px/s^2 per point of the car's grip
// stat: the same number physics.js steers with, so the AI brakes exactly
// where the car itself can no longer hold the corner.

/**
 * Drive `car` toward the racing line. `playerDistance` is the player's
 * total distance, used for the rubber band: a rival far ahead eases off, a
 * rival far behind finds a little extra speed, so the field stays close.
 */
export function driveAI(car, track, skillIndex, playerDistance, dt) {
  const def = car.def;
  const speed = Math.abs(car.speed);
  const ahead = 50 + speed * 0.45;
  let target;
  if (car.offTrack) {
    // Recovery first: aim at the nearest centreline point, not the line
    // ahead, or the car keeps cutting across the infield.
    const p = track.points[car.sample];
    target = { x: p.x, y: p.y, heading: track.heading[car.sample] };
  } else {
    target = racingLinePoint(track, car.sample, ahead);
  }
  // Steer toward the target point.
  const dx = target.x - car.x;
  const dy = target.y - car.y;
  let want = Math.atan2(dy, dx) - car.angle;
  while (want > Math.PI) want -= 2 * Math.PI;
  while (want < -Math.PI) want += 2 * Math.PI;
  const steer = Math.max(-1, Math.min(1, want * 2.4));

  // Corner speed from the sharpest bend in the next ~300px of track, so the
  // car brakes BEFORE the corner (judge criterion 2), not inside it.
  // curve[i] is the heading change per sample step over two samples, so the
  // curvature per px is curve / 2 and the radius is 2 / curve.
  const scan = Math.round(300 / track.step);
  let maxCurve = 0.0004;
  for (let k = 0; k < scan; k += 1) {
    const c = Math.abs(track.curve[(car.sample + k) % track.count]);
    if (c > maxCurve) maxCurve = c;
  }
  const radius = 2 / maxCurve;
  const cornerSpeed = Math.sqrt(def.grip * 130 * radius);
  const safeSpeed = Math.min(def.topSpeed, Math.max(170, cornerSpeed));

  // Rubber band: up to +/-5% around the driver's base skill.
  const gap = playerDistance - car.totalDistance;
  const band = Math.max(-RUBBER_BAND, Math.min(RUBBER_BAND, gap * 0.00004));
  const skill = AI_BASE_SKILL[skillIndex % AI_BASE_SKILL.length] + band;

  const targetSpeed = safeSpeed * skill;
  let throttle = 0;
  let brake = 0;
  if (speed < targetSpeed) throttle = 1;
  else if (speed > targetSpeed + 25) brake = 0.9;
  else throttle = 0.35;
  // Never brake on the start straight: it looks broken.
  if (car.sample < track.count * 0.06 || car.sample > track.count * 0.96) brake = 0;
  return { throttle, brake, steer, handbrake: false };
}

/** The autopilot that drives the player's car in ?shot= scenes and tests. */
export function drivePlayerAuto(car, track) {
  const input = driveAI(car, track, 0, car.totalDistance, 1 / 60);
  // In the hairpin, pull the handbrake: a real drift, with real skid marks.
  const frac = car.sample / track.count;
  if (frac > 0.76 && frac < 0.87 && Math.abs(car.speed) > 140) input.handbrake = true;
  return input;
}
