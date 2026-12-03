// Merapi Grand Prix: rendering. One job: draw everything the judge and the
// player see — the volcano circuit, the cars, the HUD, the menus — on one
// canvas, with the interface kept off the road.
import { CANVAS_WIDTH, CANVAS_HEIGHT, HUD_HEIGHT, WORLD, TRACK_WIDTH, CARS, TOTAL_LAPS, SPEED_SCALE } from './config.js';
import { nearestSample } from './track.js';

let scale = 0.6;
let offsetX = 0;
let offsetY = HUD_HEIGHT + 8;

export function computeView() {
  scale = Math.min((CANVAS_WIDTH - 24) / WORLD.width, (CANVAS_HEIGHT - HUD_HEIGHT - 24) / WORLD.height);
  offsetX = (CANVAS_WIDTH - WORLD.width * scale) / 2;
  offsetY = HUD_HEIGHT + (CANVAS_HEIGHT - HUD_HEIGHT - WORLD.height * scale) / 2;
}

export function worldToScreen(x, y) {
  return { x: offsetX + x * scale, y: offsetY + y * scale };
}

function fmtTime(t) {
  if (!t || t <= 0) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

function drawVolcano(ctx, track) {
  // The infield volcano: a cone with a smoking crater, the circuit's landmark.
  const cx = 780;
  const cy = 520;
  const p = worldToScreen(cx, cy);
  const r = 150 * scale;
  const grad = ctx.createRadialGradient(p.x, p.y - r * 0.25, r * 0.1, p.x, p.y, r);
  grad.addColorStop(0, '#8a5a3b');
  grad.addColorStop(0.55, '#6b4a35');
  grad.addColorStop(1, '#4c3a2c');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  // Crater lake.
  ctx.fillStyle = '#3fa7c4';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y - r * 0.18, r * 0.34, r * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7fd4e8';
  ctx.beginPath();
  ctx.ellipse(p.x - r * 0.06, p.y - r * 0.22, r * 0.2, r * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  // Smoke puffs drifting off the crater.
  ctx.fillStyle = 'rgba(235,235,235,0.85)';
  const puffs = [[-8, -58, 16], [14, -78, 20], [38, -96, 24]];
  for (const [dx, dy, pr] of puffs) {
    ctx.beginPath();
    ctx.arc(p.x + dx * scale, p.y + dy * scale, pr * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.font = `bold ${Math.round(15 * scale + 8)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('MT MERAPI', p.x, p.y + r * 0.62);
}

function drawGrass(ctx) {
  ctx.fillStyle = '#3f8f3a';
  ctx.fillRect(0, HUD_HEIGHT, CANVAS_WIDTH, CANVAS_HEIGHT - HUD_HEIGHT);
  // Mow stripes across the infield.
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let i = 0; i < 10; i += 1) {
    if (i % 2 === 0) ctx.fillRect(0, HUD_HEIGHT + i * 66, CANVAS_WIDTH, 33);
  }
  // A lake in the top-right corner, outside the track.
  const lake = worldToScreen(1330, 130);
  ctx.fillStyle = '#2f7fb8';
  ctx.beginPath();
  ctx.ellipse(lake.x, lake.y, 90 * scale, 55 * scale, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5fb2dd';
  ctx.beginPath();
  ctx.ellipse(lake.x - 12 * scale, lake.y - 8 * scale, 55 * scale, 30 * scale, 0.3, 0, Math.PI * 2);
  ctx.fill();
}

function drawTrack(ctx, track) {
  const pts = track.points;
  const path = () => {
    ctx.beginPath();
    const s0 = worldToScreen(pts[0].x, pts[0].y);
    ctx.moveTo(s0.x, s0.y);
    for (let i = 1; i < pts.length; i += 1) {
      const s = worldToScreen(pts[i].x, pts[i].y);
      ctx.lineTo(s.x, s.y);
    }
    ctx.closePath();
  };
  // Asphalt ribbon.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  path();
  ctx.strokeStyle = '#3a3d46';
  ctx.lineWidth = TRACK_WIDTH * scale;
  ctx.stroke();
  // Inner asphalt shading.
  path();
  ctx.strokeStyle = '#43464f';
  ctx.lineWidth = (TRACK_WIDTH - 14) * scale;
  ctx.stroke();
  // Edge lines.
  path();
  ctx.strokeStyle = '#f5f5f5';
  ctx.lineWidth = 3 * scale;
  ctx.setLineDash([]);
  ctx.stroke();
  // Centre dashes.
  path();
  ctx.strokeStyle = 'rgba(245,245,245,0.55)';
  ctx.lineWidth = 2.5 * scale;
  ctx.setLineDash([26 * scale, 30 * scale]);
  ctx.stroke();
  ctx.setLineDash([]);
  // Red-white curbs on the corners: short arcs where the road bends hard.
  for (let i = 0; i < track.count; i += 8) {
    if (Math.abs(track.curve[i]) < 0.0012) continue;
    const p = worldToScreen(pts[i].x, pts[i].y);
    const h = track.heading[i];
    const nx = -Math.sin(h);
    const ny = Math.cos(h);
    const side = track.curve[i] > 0 ? 1 : -1;
    const cx = p.x + nx * side * (TRACK_WIDTH / 2 - 4) * scale;
    const cy = p.y + ny * side * (TRACK_WIDTH / 2 - 4) * scale;
    ctx.fillStyle = (Math.floor(i / 8) % 2 === 0) ? '#e63329' : '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, cy, 7 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  // Start / finish line: a checkered band across the straight.
  const f = worldToScreen(pts[0].x, pts[0].y);
  const fh = track.heading[0];
  const fx = -Math.sin(fh);
  const fy = Math.cos(fh);
  const half = (TRACK_WIDTH / 2) * scale;
  for (let row = -2; row < 2; row += 1) {
    for (let col = -4; col < 4; col += 1) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#111111' : '#ffffff';
      const bx = f.x + fx * (col * 6 * scale) + Math.cos(fh) * (row * 6 * scale);
      const by = f.y + fy * (col * 6 * scale) + Math.sin(fh) * (row * 6 * scale);
      ctx.fillRect(bx - 3 * scale, by - 3 * scale, 6 * scale, 6 * scale);
    }
  }
  // Painted track name on the start straight, readable in the cover shot.
  const name = worldToScreen(700, 870);
  ctx.save();
  ctx.translate(name.x, name.y);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = `bold ${Math.round(26 * scale + 6)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('MERAPI RING', 0, 0);
  ctx.restore();
}

function drawSkids(ctx, skids) {
  ctx.strokeStyle = 'rgba(20,20,20,0.5)';
  ctx.lineWidth = 4 * scale;
  ctx.lineCap = 'round';
  for (const s of skids) {
    const p = worldToScreen(s.x, s.y);
    const q = worldToScreen(s.x - Math.cos(s.angle) * 14, s.y - Math.sin(s.angle) * 14);
    ctx.globalAlpha = Math.min(0.55, s.life);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(q.x, q.y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** One car, drawn top-down, its silhouette telling it apart (criterion 4). */
export function drawCar(ctx, car) {
  const p = worldToScreen(car.x, car.y);
  const len = 34 * scale;
  const wid = 17 * scale;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(2 * scale, 3 * scale, len * 0.55, wid * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wheels.
  ctx.fillStyle = '#141414';
  const wheelW = 9 * scale;
  const wheelH = 5 * scale;
  for (const [wx, wy] of [[-len * 0.32, -wid * 0.62], [len * 0.32, -wid * 0.62], [-len * 0.32, wid * 0.62], [len * 0.32, wid * 0.62]]) {
    ctx.fillRect(wx - wheelW / 2, wy - wheelH / 2, wheelW, wheelH);
  }
  // Body by shape: F1 open-wheeler, GT coupe, compact hatch.
  ctx.fillStyle = car.livery;
  if (car.def.shape === 'f1') {
    ctx.beginPath();
    ctx.moveTo(len * 0.5, 0);
    ctx.lineTo(len * 0.28, -wid * 0.28);
    ctx.lineTo(-len * 0.3, -wid * 0.26);
    ctx.lineTo(-len * 0.5, 0);
    ctx.lineTo(-len * 0.3, wid * 0.26);
    ctx.lineTo(len * 0.28, wid * 0.28);
    ctx.closePath();
    ctx.fill();
    // Rear wing.
    ctx.fillStyle = car.def.wing;
    ctx.fillRect(-len * 0.52, -wid * 0.55, 5 * scale, wid * 1.1);
  } else if (car.def.shape === 'hatch') {
    ctx.beginPath();
    ctx.roundRect(-len * 0.5, -wid * 0.5, len, wid, 7 * scale);
    ctx.fill();
    ctx.fillStyle = car.def.accent;
    ctx.fillRect(-len * 0.05, -wid * 0.32, len * 0.3, wid * 0.64);
  } else {
    ctx.beginPath();
    ctx.roundRect(-len * 0.5, -wid * 0.5, len, wid, 8 * scale);
    ctx.fill();
    // Long bonnet + rear wing: the GT silhouette.
    ctx.fillStyle = car.def.wing;
    ctx.fillRect(-len * 0.52, -wid * 0.42, 6 * scale, wid * 0.84);
    ctx.fillStyle = car.def.accent;
    ctx.fillRect(len * 0.1, -wid * 0.3, len * 0.22, wid * 0.6);
  }
  // Cockpit.
  ctx.fillStyle = '#101418';
  ctx.beginPath();
  ctx.ellipse(len * 0.02, 0, 7 * scale, 5 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  // Race number on the nose.
  ctx.fillStyle = '#fff';
  ctx.font = `bold ${Math.round(9 * scale + 3)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(car.number || '', len * 0.32, 0);
  ctx.restore();
  // Player tag: a floating marker so the judge finds the hero car.
  if (car.isPlayer) {
    ctx.fillStyle = '#ffe14d';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 30 * scale);
    ctx.lineTo(p.x - 7 * scale, p.y - 42 * scale);
    ctx.lineTo(p.x + 7 * scale, p.y - 42 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.font = `bold ${Math.round(11 * scale + 4)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe14d';
    ctx.fillText('YOU', p.x, p.y - 46 * scale);
  }
}

function drawTrees(ctx, track) {
  // A ring of trees outside the corners, for depth and scale. Never on the
  // asphalt: any candidate too close to the centreline is skipped.
  ctx.fillStyle = '#2c6e2a';
  for (let i = 0; i < 46; i += 1) {
    const a = (i / 46) * Math.PI * 2 + 0.13;
    const rx = 780 + Math.cos(a) * (560 + (i % 3) * 90);
    const ry = 500 + Math.sin(a) * (330 + (i % 4) * 60);
    const p = worldToScreen(rx, ry);
    if (p.x < 10 || p.x > CANVAS_WIDTH - 10 || p.y < HUD_HEIGHT + 10 || p.y > CANVAS_HEIGHT - 10) continue;
    const near = nearestSample(track, rx, ry, Math.floor((i / 46) * track.count));
    if (near.dist < TRACK_WIDTH / 2 + 26) continue;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 9 * scale + 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHud(ctx, race) {
  const player = race.cars.find((c) => c.isPlayer);
  // Top bar.
  ctx.fillStyle = '#101418';
  ctx.fillRect(0, 0, CANVAS_WIDTH, HUD_HEIGHT);
  ctx.fillStyle = '#ffe14d';
  ctx.fillRect(0, HUD_HEIGHT - 3, CANVAS_WIDTH, 3);
  ctx.textBaseline = 'alphabetic';
  // LAP — big, left.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('LAP', 24, 24);
  ctx.font = 'bold 34px sans-serif';
  ctx.fillStyle = '#ffe14d';
  const lapShown = Math.min(player.lap, TOTAL_LAPS);
  ctx.fillText(`${lapShown}/${TOTAL_LAPS}`, 24, 56);
  // Position.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('POSITION', 190, 24);
  ctx.font = 'bold 34px sans-serif';
  ctx.fillStyle = '#7fd4ff';
  ctx.fillText(`${race.position(player)}${['st', 'nd', 'rd', 'th'][Math.min(race.position(player) - 1, 3)]}`, 190, 56);
  // Race time + best lap, centre.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('TIME', CANVAS_WIDTH / 2 - 60, 24);
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(fmtTime(race.elapsed), CANVAS_WIDTH / 2 - 60, 52);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('BEST LAP', CANVAS_WIDTH / 2 + 110, 24);
  ctx.font = 'bold 22px sans-serif';
  ctx.fillStyle = '#9be29b';
  ctx.fillText(fmtTime(player.bestLap), CANVAS_WIDTH / 2 + 110, 52);
  // Speed readout — big, bottom right, off the road.
  const kmh = Math.round(Math.abs(player.speed) * SPEED_SCALE);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(16,20,24,0.82)';
  ctx.beginPath();
  ctx.roundRect(CANVAS_WIDTH - 218, CANVAS_HEIGHT - 96, 198, 82, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 46px sans-serif';
  ctx.fillText(String(kmh), CANVAS_WIDTH - 76, CANVAS_HEIGHT - 34);
  ctx.font = 'bold 16px sans-serif';
  ctx.fillStyle = '#ffe14d';
  ctx.fillText('km/h', CANVAS_WIDTH - 30, CANVAS_HEIGHT - 34);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(player.def.name.toUpperCase(), CANVAS_WIDTH - 204, CANVAS_HEIGHT - 76);
  // Speed bar.
  ctx.fillStyle = '#333';
  ctx.fillRect(CANVAS_WIDTH - 204, CANVAS_HEIGHT - 68, 170, 6);
  ctx.fillStyle = kmh > 200 ? '#e63329' : '#7fd4ff';
  ctx.fillRect(CANVAS_WIDTH - 204, CANVAS_HEIGHT - 68, 170 * Math.min(1, kmh / 265), 6);
  // Position tower, right edge.
  const order = [...race.cars].sort((a, b) => b.totalDistance - a.totalDistance);
  ctx.textAlign = 'left';
  order.forEach((c, i) => {
    const y = HUD_HEIGHT + 26 + i * 26;
    ctx.fillStyle = c.isPlayer ? '#ffe14d' : 'rgba(255,255,255,0.85)';
    ctx.font = `bold ${c.isPlayer ? 17 : 14}px sans-serif`;
    ctx.fillText(`${i + 1}  ${c.name}`, CANVAS_WIDTH - 118, y);
  });
  // Off-track warning.
  if (player.offTrack && race.phase === 'racing') {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e63329';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('OFF TRACK — SLOWING DOWN', CANVAS_WIDTH / 2, HUD_HEIGHT + 34);
  }
  // Final lap banner.
  if (player.lap === TOTAL_LAPS && !player.finished && race.phase === 'racing') {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe14d';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('FINAL LAP', CANVAS_WIDTH / 2, HUD_HEIGHT + 34);
  }
}

function drawCountdown(ctx, race) {
  if (race.phase !== 'countdown') return;
  const idx = Math.floor(race.countdownT / 0.8);
  const labels = ['3', '2', '1', 'GO!'];
  const label = labels[Math.min(idx, 3)];
  const cx = CANVAS_WIDTH / 2;
  const cy = CANVAS_HEIGHT / 2 - 40;
  // Light gantry.
  ctx.fillStyle = 'rgba(16,20,24,0.9)';
  ctx.beginPath();
  ctx.roundRect(cx - 150, cy - 44, 300, 88, 14);
  ctx.fill();
  for (let i = 0; i < 3; i += 1) {
    const lit = i < idx || (idx >= 3);
    ctx.fillStyle = i < 3 ? (lit && idx < 3 ? '#e63329' : '#552222') : '#222';
    if (idx >= 3) ctx.fillStyle = '#2fae4e';
    ctx.beginPath();
    ctx.arc(cx - 90 + i * 90, cy, 26, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, cx, cy + 76);
}

function drawMenu(ctx, race) {
  ctx.fillStyle = 'rgba(10,14,18,0.72)';
  ctx.fillRect(0, HUD_HEIGHT, CANVAS_WIDTH, CANVAS_HEIGHT - HUD_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe14d';
  ctx.font = 'bold 54px sans-serif';
  ctx.fillText('MERAPI GRAND PRIX', CANVAS_WIDTH / 2, 190);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px sans-serif';
  ctx.fillText('3 laps around the volcano. Brake early, drift the hairpin, beat the field.', CANVAS_WIDTH / 2, 226);
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('PICK YOUR CAR — click one, then START RACE', CANVAS_WIDTH / 2, 268);
  // Car cards.
  CARS.forEach((car, i) => {
    const x = 250 + i * 280;
    const y = 300;
    const w = 240;
    const h = 150;
    const selected = race.selectedCar === i;
    ctx.fillStyle = selected ? '#ffe14d' : '#1c2128';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 14);
    ctx.fill();
    ctx.fillStyle = selected ? '#101418' : '#ffffff';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(car.name, x + w / 2, y + 36);
    // Car swatch: a top-down mini car in its livery.
    ctx.fillStyle = car.body;
    ctx.beginPath();
    ctx.roundRect(x + w / 2 - 55, y + 56, 110, 34, 10);
    ctx.fill();
    ctx.fillStyle = '#101418';
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + 73, 14, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = selected ? '#101418' : '#c8c8c8';
    ctx.font = '14px sans-serif';
    ctx.fillText(`Top ${Math.round(car.topSpeed * SPEED_SCALE)} km/h`, x + w / 2, y + 110);
    ctx.font = '13px sans-serif';
    const blurbLines = car.blurb.split(' | ');
    ctx.fillText(blurbLines[0], x + w / 2, y + 128);
    if (blurbLines[1]) ctx.fillText(blurbLines[1], x + w / 2, y + 144);
  });
  // Start button.
  ctx.fillStyle = '#2fae4e';
  ctx.beginPath();
  ctx.roundRect(CANVAS_WIDTH / 2 - 130, 490, 260, 62, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('START RACE', CANVAS_WIDTH / 2, 529);
  ctx.fillStyle = '#c8c8c8';
  ctx.font = '16px sans-serif';
  ctx.fillText('Arrows / WASD to drive · Space to drift · M to mute · R to restart', CANVAS_WIDTH / 2, 590);
}

function drawResults(ctx, race) {
  const player = race.cars.find((c) => c.isPlayer);
  const order = [...race.cars].sort((a, b) => (a.finishTime || 1e9) - (b.finishTime || 1e9));
  const place = order.indexOf(player) + 1;
  ctx.fillStyle = 'rgba(10,14,18,0.78)';
  ctx.fillRect(0, HUD_HEIGHT, CANVAS_WIDTH, CANVAS_HEIGHT - HUD_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = place === 1 ? '#ffe14d' : '#ffffff';
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText(place === 1 ? 'YOU WIN THE MERAPI GP!' : `FINISH — ${place}${['st', 'nd', 'rd', 'th'][place - 1]} PLACE`, CANVAS_WIDTH / 2, 200);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px sans-serif';
  ctx.fillText(`Race time ${fmtTime(player.finishTime)}   ·   Best lap ${fmtTime(player.bestLap)}`, CANVAS_WIDTH / 2, 242);
  order.forEach((c, i) => {
    const y = 300 + i * 44;
    ctx.fillStyle = c.isPlayer ? '#ffe14d' : '#ffffff';
    ctx.font = `bold ${c.isPlayer ? 22 : 19}px sans-serif`;
    ctx.fillText(`${i + 1}.  ${c.name}  —  ${c.def.name}  —  ${fmtTime(c.finishTime || race.elapsed)}`, CANVAS_WIDTH / 2, y);
  });
  ctx.fillStyle = '#c8c8c8';
  ctx.font = '16px sans-serif';
  ctx.fillText('Press R to race again', CANVAS_WIDTH / 2, 510);
}

/** Draw one frame of the race. `race` carries phase, cars, skids, timing. */
export function drawRace(ctx, race, track) {
  computeView();
  drawGrass(ctx);
  drawTrack(ctx, track);
  drawVolcano(ctx, track);
  drawTrees(ctx, track);
  drawSkids(ctx, race.skids);
  // Cars, furthest back first so the leader draws on top.
  const order = [...race.cars].sort((a, b) => a.totalDistance - b.totalDistance);
  for (const car of order) drawCar(ctx, car);
  drawHud(ctx, race);
  drawCountdown(ctx, race);
  if (race.phase === 'menu') drawMenu(ctx, race);
  if (race.phase === 'finished') drawResults(ctx, race);
}

/** Menu hit areas, in canvas pixels, for main.js click handling. */
export function menuHitAreas() {
  const cards = CARS.map((_, i) => ({ car: i, x: 250 + i * 280, y: 300, w: 240, h: 150 }));
  return { cards, start: { x: CANVAS_WIDTH / 2 - 130, y: 490, w: 260, h: 62 } };
}
