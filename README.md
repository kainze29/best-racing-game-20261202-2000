# Merapi Grand Prix

A top-down arcade racer for make.fun's "Make the best racing game" bounty
(best-racing-game-20261202-2000). Three laps around the Merapi Ring, a
volcano circuit you can read in one screenshot, against three rivals.

## Play

Open `game/index.html` in desktop Chrome (or `node serve.ts`, then
http://localhost:8080). Pick a car, hit START RACE, drive with arrows or
WASD, Space to drift, M to mute, R to restart. Mouse works on the menu.

## The cars

- **Garuda GT** (balanced) — forgiving in the hairpin, quick everywhere.
- **Komodo S** (top speed) — fastest on the straight, slides wide if you
  brake late.
- **Elang R** (grip) — earliest back on the power, lowest top speed.

## The race

3 laps, 4 cars, live lap counter, position, race time, best lap and a
km/h speedometer. Corners reward braking early: the hairpin and the
S-curves cannot be taken flat out. Rivals rubber-band so the field stays
close for the whole race. Off the asphalt you slow down; the handbrake
breaks the rear loose and leaves skid marks. Engine, skid, lap chime and
finish fanfare are synthesised with WebAudio — no audio files.

## Layout

- `main.ts` — hands the game in (copies `game/` + `screenshots/`, writes
  the dossier with `vendor/makefun-game.ts`).
- `game/index.html` — the page; `game/src/` holds one job per file:
  `config.js` (track shape, cars), `track.js` (spline + lap geometry),
  `physics.js` (car movement), `ai.js` (rival drivers), `audio.js`
  (synthesised sound), `input.js` (keyboard + mouse), `render.js`
  (everything drawn), `shots.js` (screenshot staging), `main.js`
  (race state machine).
- `screenshots/` — 4 real renders of the game's own code: the cover
  (final lap, pack at the line), the start lights, the mid-pack battle,
  and the finish.
