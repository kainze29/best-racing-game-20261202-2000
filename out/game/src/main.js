// Merapi Grand Prix: the game itself. One job: own the race state machine
// (menu, countdown, racing, finished), step every car each frame, and hand
// the frame to render.js. Also the ?shot= scenes and the ?selftest=1
// end-to-end race used by the build's play-test.
import { CANVAS_WIDTH, CANVAS_HEIGHT, CARS, COUNTDOWN_STEP } from './config.js';
import { buildTrack, checkpointIndexes } from './track.js';
import { makeCar, stepCar, separateCars } from './physics.js';
import { driveAI } from './ai.js';
import { bindInput, drivingInput } from './input.js';
import { drawRace, menuHitAreas } from './render.js';
import { unlockAudio, engineSound, beepCountdown, chimeLap, fanfareFinish, skidNoise, toggleMute } from './audio.js';
import { stageShot, simulate } from './shots.js';

const STEP = 1 / 60;
const canvas = document.getElementById('game');
canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;
const ctx = canvas.getContext('2d');

const track = buildTrack();
const checkpoints = checkpointIndexes(track);

// Four liveries so every car reads apart at a glance.
const LIVERIES = ['#e63329', '#ff8c1a', '#12a5a0', '#8e44ad'];
const NAMES = ['YOU', 'RARA', 'BIMO', 'SARI'];

const race = {
  phase: 'menu',
  selectedCar: 0,
  cars: [],
  elapsed: 0,
  countdownT: 0,
  lastBeep: -1,
  skids: [],
  lastLapShown: 1,
  player() {
    return this.cars.find((c) => c.isPlayer);
  },
  playerDistance() {
    const p = this.player();
    return p ? p.totalDistance : 0;
  },
  position(car) {
    const order = [...this.cars].sort((a, b) => b.totalDistance - a.totalDistance);
    return order.indexOf(car) + 1;
  },
  recordSkids() {
    for (const car of this.cars) {
      if (car.drifting || car.skid > 0.4) {
        this.skids.push({ x: car.x, y: car.y, angle: car.angle, life: 1 });
      }
    }
    if (this.skids.length > 500) this.skids.splice(0, this.skids.length - 500);
    for (const s of this.skids) s.life -= 0.004;
    this.skids = this.skids.filter((s) => s.life > 0);
  },
  resetRace() {
    this.cars = [];
    const playerDef = CARS[this.selectedCar];
    this.cars.push({ ...makeCar(track, 0, playerDef, playerDef.body, 'YOU', true), number: '7' });
    // Rivals: the other two car types plus a second Garuda in orange.
    const rivalDefs = [CARS[(this.selectedCar + 1) % 3], CARS[(this.selectedCar + 2) % 3], CARS[this.selectedCar]];
    const rivalNames = ['RARA', 'BIMO', 'SARI'];
    rivalDefs.forEach((def, i) => {
      const livery = LIVERIES[(i + 1) % LIVERIES.length];
      this.cars.push({ ...makeCar(track, i + 1, def, livery, rivalNames[i], false), number: String(i + 2) });
    });
    this.elapsed = 0;
    this.countdownT = 0;
    this.lastBeep = -1;
    this.skids = [];
    this.lastLapShown = 1;
    for (const car of this.cars) {
      car.lapStart = 0;
    }
  },
};

function startRace() {
  race.resetRace();
  race.phase = 'countdown';
  race.countdownT = 0;
  unlockAudio();
}

function stepRace(dt) {
  if (race.phase === 'countdown') {
    race.countdownT += dt;
    const idx = Math.floor(race.countdownT / COUNTDOWN_STEP);
    if (idx !== race.lastBeep && idx <= 3) {
      race.lastBeep = idx;
      beepCountdown(idx === 3);
    }
    if (race.countdownT >= COUNTDOWN_STEP * 4) {
      race.phase = 'racing';
      race.elapsed = 0;
      for (const car of race.cars) car.lapStart = 0;
    }
    return;
  }
  if (race.phase !== 'racing' && race.phase !== 'finishing') return;
  race.elapsed += dt;
  const player = race.player();
  for (const car of race.cars) {
    const input = car.isPlayer && race.phase === 'racing' ? drivingInput() : driveAI(car, track, race.cars.indexOf(car), race.playerDistance(), dt);
    stepCar(car, input, dt, track, checkpoints, race.elapsed);
    if (car.drifting && Math.random() < 0.3) skidNoise();
  }
  for (let a = 0; a < race.cars.length; a += 1) {
    for (let b = a + 1; b < race.cars.length; b += 1) separateCars(race.cars[a], race.cars[b]);
  }
  race.recordSkids();
  if (player.lap > race.lastLapShown && !player.finished) {
    race.lastLapShown = player.lap;
    chimeLap();
  }
  if (player.finished && race.phase === 'racing') {
    // The player is done, but the race is not: let the field finish (the
    // results table needs every car's own time) while the player coasts
    // on autopilot, for at most 20 more seconds.
    race.phase = 'finishing';
    fanfareFinish();
  }
  if (race.phase === 'finishing' && (race.cars.every((c) => c.finished) || race.elapsed > player.finishTime + 20)) {
    race.phase = 'finished';
  }
  engineSound(Math.abs(player.speed) / player.def.topSpeed, race.phase !== 'finished');
}

function frame(now) {
  stepRace(STEP);
  drawRace(ctx, race, track);
  requestAnimationFrame(frame);
}

bindInput(canvas);

window.__onCanvasClick = (x, y) => {
  unlockAudio();
  if (race.phase !== 'menu') return;
  const areas = menuHitAreas();
  for (const card of areas.cards) {
    if (x >= card.x && x <= card.x + card.w && y >= card.y && y <= card.y + card.h) {
      race.selectedCar = card.car;
      return;
    }
  }
  const s = areas.start;
  if (x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h) startRace();
};

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'm') toggleMute();
  if (k === 'r' && race.phase !== 'menu') startRace();
  if (k === 'enter' && race.phase === 'menu') startRace();
});

// ---- Deterministic screenshot scenes (?shot=cover|start|hairpin|finish) ----
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
if (shotName) {
  race.selectedCar = 0;
  race.resetRace();
  const at = Number(params.get('at'));
  if (at > 0) race.coverAt = at;
  stageShot(shotName, race, track, checkpoints);
  drawRace(ctx, race, track);
  document.title = `shot:${shotName}`;
} else if (params.get('selftest') === '1') {
  // Headless end-to-end play-test: autopilot the full 3-lap race and report.
  const log = document.createElement('div');
  log.id = 'selftest';
  document.body.appendChild(log);
  const errors = [];
  window.addEventListener('error', (e) => errors.push(String(e.message)));
  try {
    race.selectedCar = 0;
    race.resetRace();
    race.phase = 'racing';
    simulate(race, track, checkpoints, 400);
    const player = race.player();
    const order = [...race.cars].sort((a, b) => (a.finishTime || 1e9) - (b.finishTime || 1e9));
    const result = {
      pass: player.finished && errors.length === 0,
      playerFinished: player.finished,
      playerPlace: order.indexOf(player) + 1,
      playerLaps: player.lap,
      finishTime: player.finishTime,
      bestLap: player.bestLap,
      allFinished: race.cars.every((c) => c.finished),
      cars: race.cars.map((c) => ({ name: c.name, lap: c.lap, finished: c.finished, finishTime: c.finishTime })),
      errors,
    };
    log.textContent = JSON.stringify(result);
    document.title = result.pass ? 'SELFTEST PASS' : 'SELFTEST FAIL';
  } catch (err) {
    log.textContent = JSON.stringify({ pass: false, error: String(err && err.message) });
    document.title = 'SELFTEST FAIL';
  }
} else {
  race.resetRace();
  requestAnimationFrame(frame);
}
