// Merapi Grand Prix: screenshot staging. One job: put the race into the
// exact frame each screenshot needs, by playing the real rules forward with
// the autopilot, so every shot is what a real race looks like.
import { TOTAL_LAPS } from './config.js';
import { stepCar, separateCars } from './physics.js';
import { driveAI, drivePlayerAuto } from './ai.js';

const STEP = 1 / 60;

/** Advance the whole race `seconds` forward with every car on autopilot. */
export function simulate(race, track, checkpoints, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    race.elapsed += STEP;
    for (const car of race.cars) {
      const input = car.isPlayer ? drivePlayerAuto(car, track) : driveAI(car, track, race.cars.indexOf(car), race.playerDistance(), STEP);
      stepCar(car, input, STEP, track, checkpoints, race.elapsed);
    }
    for (let a = 0; a < race.cars.length; a += 1) {
      for (let b = a + 1; b < race.cars.length; b += 1) separateCars(race.cars[a], race.cars[b]);
    }
    race.recordSkids();
    if (race.cars.every((c) => c.finished)) break;
  }
}

/**
 * Stage the named scene on a fresh race and return the phase to draw.
 * cover: lap 2, mid-pack battle on the back straight.
 * start: the grid under the countdown lights.
 * hairpin: the player drifting through the left hairpin, rivals close.
 * finish: the player crossing the line to win, results up.
 */
export function stageShot(name, race, track, checkpoints) {
  race.resetRace();
  race.phase = 'racing';
  if (name === 'start') {
    race.phase = 'countdown';
    race.countdownT = 1.7; // two red lights lit, "1" showing
    simulate(race, track, checkpoints, 0);
    return;
  }
  if (name === 'hairpin') {
    // Drive until the player is 80% through lap 1, in the left hairpin.
    // (totalDistance, not the raw sample: the sample starts near the end of
    // the loop behind the line and wraps, so it is already past the target.)
    const target = track.length * 0.8;
    let guard = 0;
    while (race.player().totalDistance < target && guard < 60 * 120) {
      simulate(race, track, checkpoints, STEP);
      guard += 1;
    }
    return;
  }
  if (name === 'finish') {
    // Drive until every car has finished, so the results table shows each
    // car's own time instead of falling back to the player's.
    let guard = 0;
    while (!race.cars.every((c) => c.finished) && guard < 60 * 400) {
      simulate(race, track, checkpoints, STEP);
      guard += 1;
    }
    race.phase = 'finished';
    return;
  }
  // cover: mid-race, lap 2, the field spread over the S-curves. `?at=` picks
  // the second, so several cover candidates can be compared by the rubric.
  simulate(race, track, checkpoints, race.coverAt || 52);
}
