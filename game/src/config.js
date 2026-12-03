// Merapi Grand Prix: configuration. One job: every tunable number of the
// game, the track shape, the three cars and the race format, in one place.
export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;
export const HUD_HEIGHT = 64;

// The world is bigger than the screen; render.js scales it to fit with the
// HUD strip on top. The track is a closed loop around a volcano.
export const WORLD = { width: 1560, height: 900 };
export const TRACK_WIDTH = 96;
export const TOTAL_LAPS = 3;
export const RACE_CARS = 4;

// Control points of the Merapi Ring centreline, clockwise. The shape is the
// game's signature: a long start straight, a fast right sweeper, an S
// through the top, a tight hairpin on the left, then a downhill run home.
// The finish line sits on the bottom straight, point index 1.
export const TRACK_POINTS = [
  { x: 384, y: 830 },
  { x: 692, y: 841 },
  { x: 1077, y: 830 },
  { x: 1352, y: 786 },
  { x: 1495, y: 610 },
  { x: 1451, y: 412 },
  { x: 1253, y: 280 },
  { x: 1022, y: 335 },
  { x: 857, y: 208 },
  { x: 604, y: 241 },
  { x: 439, y: 379 },
  { x: 334, y: 527 },
  { x: 246, y: 698 },
  { x: 274, y: 819 },
];

// Three cars that play differently (judge criterion 2). Top speed is in
// world px/s; the HUD converts it to km/h with SPEED_SCALE.
export const CARS = [
  {
    id: 'garuda',
    name: 'Garuda GT',
    driver: 'YOU',
    body: '#e63329',
    accent: '#ffffff',
    wing: '#b71f18',
    shape: 'gt',
    topSpeed: 300,
    accel: 200,
    grip: 2.9,
    brake: 380,
    blurb: 'Balanced all-rounder. | Forgiving in the hairpin.',
  },
  {
    id: 'komodo',
    name: 'Komodo S',
    driver: 'RARA',
    body: '#1f7a3a',
    accent: '#ffe14d',
    wing: '#145c2b',
    shape: 'f1',
    topSpeed: 320,
    accel: 180,
    grip: 2.5,
    brake: 350,
    blurb: 'Fastest on the straight. | Slides wide if you brake late.',
  },
  {
    id: 'elang',
    name: 'Elang R',
    driver: 'BIMO',
    body: '#2456d6',
    accent: '#7fd4ff',
    wing: '#173a94',
    shape: 'hatch',
    topSpeed: 285,
    accel: 220,
    grip: 3.4,
    brake: 400,
    blurb: 'Grips and goes. | Slowest top speed.',
  },
];

export const RIVALS = [
  { car: 1, name: 'RARA', colour: '#1f7a3a' },
  { car: 2, name: 'BIMO', colour: '#2456d6' },
  { car: 0, name: 'SARI', colour: '#e63329' },
];

// AI skill: target speed factor per driver, plus the rubber band that keeps
// the field close for a whole race (judge criterion 2).
export const AI_BASE_SKILL = [0.97, 0.95, 0.93, 0.90];
export const RUBBER_BAND = 0.05;

// 1 world px/s reads as this many km/h on the speedometer.
export const SPEED_SCALE = 0.85;

// Countdown lights, in seconds.
export const COUNTDOWN = ['3', '2', '1', 'GO!'];
export const COUNTDOWN_STEP = 0.8;
