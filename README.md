# Sunset Circuit — Top-Down Racer

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/PromptLabStudio/racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/PromptLabStudio/racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
<sub>Entered on [make.fun](https://make.fun/?ref=fv5fdg4h&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>

An original top-down 2D racing game, built for the make.fun
`best-racing-game-20261202-2000` bounty. One closed circuit, three laps, a red
car, and a clock that does not forgive the grass.

## How to play

Serve it locally and open http://localhost:8080:

```
node serve.ts
```

- **Drive:** Arrow keys or WASD — up to accelerate, down to brake/reverse,
  left/right to steer.
- **Start:** click START RACE, or press Space.
- **Pause:** P or Esc; click Resume or Restart.
- **Race again:** click RACE AGAIN, or press Space on the results screen.

The race starts when the third red light goes out. Cross the checkered line to
complete a lap; three laps finish the race. The grass off the asphalt is slow,
so staying on the road is the whole strategy. The HUD shows the lap counter,
race time, last and best laps, a live speedometer, and a track map with your
car on it. Best lap and best race times are kept in the browser.

## What is in here

- `game/index.html` — the page, a full-window canvas.
- `game/src/track.js` — the circuit: a closed Catmull-Rom spline sampled into a
  centreline the physics, minimap and autopilot all share.
- `game/src/race.js` — the car, the start lights, lap timing, off-track
  slowdown, and the autopilot that stages screenshots.
- `game/src/render.js` — grass, kerbs, asphalt, the car, the HUD, the minimap,
  and the title, pause and results screens.
- `game/src/input.js` — keyboard and mouse.
- `game/src/shots.js` — the `?shot=start|play|end` scenes (see `shots.json`).
- `main.ts` — copies `game/` and `screenshots/` to the output and writes the
  dossier the judge reads.
- `serve.ts` — the local static server for development.

No libraries, no network requests: every script is a file inside `game/`.
