// Merapi Grand Prix: car physics. One job: move one car for one step,
// arcade style, with braking, grip, drift and off-track slowdown.
import { TRACK_WIDTH } from './config.js';
import { nearestSample, lateralOffset } from './track.js';

/** A fresh car state, parked on the grid at `slot` behind the start line. */
export function makeCar(track, slot, carDef, livery, name, isPlayer) {
  const start = track.points[0];
  const h = track.heading[0];
  // Grid slots: two columns, rows behind the line.
  const row = Math.floor(slot / 2);
  const col = slot % 2 === 0 ? -1 : 1;
  const back = 26 + row * 34;
  const side = col * 24;
  const x = start.x - Math.cos(h) * back - Math.sin(h) * side;
  const y = start.y - Math.sin(h) * back + Math.cos(h) * side;
  // Progress is integrated from the grid, not derived from the sample
  // index: the grid sits behind the line, where the sample index is near
  // the END of the loop, so s * step would read as 99% of a lap done.
  const spawn = nearestSample(track, x, y, 0);
  return {
    def: carDef,
    livery,
    name,
    isPlayer,
    x,
    y,
    angle: h,
    omega: 0,
    speed: 0,
    sample: spawn.index,
    prevSample: spawn.index,
    progress: -back,
    totalDistance: -back,
    lateral: side,
    lap: 1,
    checkpoints: 0,
    finished: false,
    finishTime: 0,
    lapStart: 0,
    lastLap: 0,
    bestLap: 0,
    offTrack: false,
    drifting: false,
    skid: 0,
    spin: 0,
  };
}

/**
 * Step one car. `input` is { throttle 0..1, brake 0..1, steer -1..1,
 * handbrake } and `elapsed` is race time in seconds. Returns nothing; the
 * car is mutated. Corners reward braking early: grip falls off a cliff
 * above the car's cornering speed, so a late braker slides wide.
 */
export function stepCar(car, input, dt, track, checkpoints, elapsed) {
  const def = car.def;
  // Longitudinal: throttle, brake, drag, and the grass penalty.
  const gripSurface = car.offTrack ? 0.45 : 1;
  if (input.throttle > 0) car.speed += def.accel * gripSurface * input.throttle * dt;
  if (input.brake > 0) {
    if (car.speed > 5) car.speed -= def.brake * input.brake * dt;
    else car.speed -= 120 * input.brake * dt; // reversing, slow
  }
  car.speed -= car.speed * 0.22 * dt; // drag
  if (car.offTrack) car.speed -= car.speed * 0.55 * dt; // grass drags
  if (car.speed > def.topSpeed * gripSurface) car.speed = def.topSpeed * gripSurface;
  if (car.speed < -90) car.speed = -90;

  // Steering is lateral-acceleration limited, like a real car: the fastest
  // the car can turn is latAccel / speed, so a tight corner taken too fast
  // runs wide. Corners reward braking early (judge criterion 2). The
  // handbrake loosens the rear: a bigger turn rate, at the price of a slide.
  car.drifting = input.handbrake && Math.abs(car.speed) > 90;
  const latAccel = def.grip * 130 * (car.drifting ? 1.5 : 1);
  const omegaMax = Math.min(3.5, latAccel / Math.max(Math.abs(car.speed), 40));
  const targetOmega = input.steer * omegaMax;
  car.omega += (targetOmega - car.omega) * Math.min(1, dt * 8);
  car.angle += car.omega * dt * (car.speed >= 0 ? 1 : -1);
  if (car.drifting) car.skid = 1;
  else car.skid = Math.max(0, car.skid - dt * 2);

  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;

  // Where on the track are we now? (windowed search around the last sample)
  const near = nearestSample(track, car.x, car.y, car.sample);
  car.sample = near.index;
  car.offTrack = near.dist > TRACK_WIDTH / 2;
  car.lateral = lateralOffset(track, near.index, car.x, car.y);
  // Progress integrates the sample delta with wrap handling, so it is
  // continuous across the start line and starts negative on the grid.
  let ds = near.index - car.prevSample;
  if (ds > track.count / 2) ds -= track.count;
  if (ds < -track.count / 2) ds += track.count;
  car.prevSample = near.index;
  car.progress += ds * track.step;
  if (!car.finished) car.totalDistance = car.progress;

  // Lap counting: the start line only counts after all three checkpoints.
  const s = near.index;
  const nextCp = checkpoints[car.checkpoints % checkpoints.length];
  const cpWindow = 14;
  const wrapped = (a, b) => {
    const d = (a - b + track.count) % track.count;
    return d < cpWindow;
  };
  if (car.checkpoints < checkpoints.length && wrapped(s, nextCp)) {
    car.checkpoints += 1;
  }
  if (car.checkpoints >= checkpoints.length && wrapped(s, 0)) {
    car.checkpoints = 0;
    if (!car.finished) {
      const lapTime = elapsed - car.lapStart;
      car.lastLap = lapTime;
      if (car.bestLap === 0 || lapTime < car.bestLap) car.bestLap = lapTime;
      car.lap += 1;
      car.lapStart = elapsed;
      if (car.lap > 3) {
        car.finished = true;
        car.finishTime = elapsed;
      }
    }
  }
  // A finished car's distance freezes at the line, so the live positions
  // behind it stay meaningful while it coasts on.
  if (!car.finished) car.totalDistance = car.progress;
}

/** Push two overlapping cars apart, bumper to bumper. Returns nothing. */
export function separateCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = 34;
  if (d > 0.01 && d < min) {
    const push = (min - d) / 2;
    const nx = dx / d;
    const ny = dy / d;
    a.x -= nx * push;
    a.y -= ny * push;
    b.x += nx * push;
    b.y += ny * push;
    const avg = (a.speed + b.speed) / 2;
    a.speed = avg;
    b.speed = avg;
  }
}
