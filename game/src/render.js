// Everything on screen: the grass and the circuit, the car, the HUD (lap, times,
// speed, minimap), the start lights, and the title, pause and results screens.
// The camera follows the car and never leaves the world.

import { FONT, KMH_PER_PX, LAPS, PALETTE, VIEW } from './config.js';
import { formatTime } from './race.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_RESULTS = 'results';

/** The clickable buttons, in logical coordinates; main.js hit-tests against these. */
export const BUTTONS = {
  titleStart: { x: 490, y: 428, w: 300, h: 64 },
  pauseResume: { x: 490, y: 296, w: 300, h: 56 },
  pauseRestart: { x: 490, y: 368, w: 300, h: 56 },
  resultsAgain: { x: 490, y: 508, w: 300, h: 56 },
};

function inside(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

export function hitButton(screen, x, y) {
  if (screen === SCREEN_TITLE) return inside(BUTTONS.titleStart, x, y) ? 'start' : null;
  if (screen === SCREEN_PAUSED) {
    if (inside(BUTTONS.pauseResume, x, y)) return 'resume';
    if (inside(BUTTONS.pauseRestart, x, y)) return 'restart';
    return null;
  }
  if (screen === SCREEN_RESULTS) return inside(BUTTONS.resultsAgain, x, y) ? 'again' : null;
  return null;
}

/** The renderer: created once for a canvas, draws one frame per call. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
    offsetX = (canvas.width - VIEW.width * scale) / 2;
    offsetY = (canvas.height - VIEW.height * scale) / 2;
  }
  resize();
  window.addEventListener('resize', resize);

  /** Convert a CSS pixel on the canvas to logical coordinates. */
  function toLogical(cssX, cssY, cssW, cssH) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const s = Math.min((cssW * dpr) / VIEW.width, (cssH * dpr) / VIEW.height);
    const ox = (cssW * dpr - VIEW.width * s) / 2;
    const oy = (cssH * dpr - VIEW.height * s) / 2;
    return { x: (cssX * dpr - ox) / s, y: (cssY * dpr - oy) / s };
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    roundRect(x, y, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawButton(rect, label, fill) {
    ctx.fillStyle = fill;
    roundRect(rect.x, rect.y, rect.w, rect.h, 12);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 26px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
  }

  function drawTrack(race) {
    const track = race.track;
    const pts = track.points;
    // Mown stripes across the grass, in world coordinates.
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = PALETTE.grassDark;
    const stripe = 180;
    const cam = camera(race);
    const first = Math.floor(cam.x / stripe) * stripe;
    for (let x = first; x < cam.x + VIEW.width + stripe; x += stripe * 2) {
      ctx.fillRect(x - cam.x, 0, stripe, VIEW.height);
    }
    // The kerb ring: a wide red dashed stroke with a white dashed stroke offset by
    // half a dash, so the ring reads red-white-red-white all the way round.
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
    };
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.setLineDash([30, 30]);
    ctx.strokeStyle = PALETTE.kerbRed;
    ctx.lineWidth = track.halfWidth * 2 + 46;
    path();
    ctx.stroke();
    ctx.lineDashOffset = 30;
    ctx.strokeStyle = PALETTE.kerbWhite;
    path();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
    // White edge, then the asphalt, then the dashed centre line.
    ctx.strokeStyle = PALETTE.asphaltEdge;
    ctx.lineWidth = track.halfWidth * 2 + 4;
    path();
    ctx.stroke();
    ctx.strokeStyle = PALETTE.asphalt;
    ctx.lineWidth = track.halfWidth * 2;
    path();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 4;
    ctx.setLineDash([26, 34]);
    path();
    ctx.stroke();
    ctx.setLineDash([]);
    drawStartLine(race);
    drawCar(race);
    ctx.restore();
  }

  function drawStartLine(race) {
    const p = race.track.points[0];
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    const rows = 2;
    const cols = 8;
    const cell = (race.track.halfWidth * 2) / cols;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#ffffff';
        ctx.fillRect(-14 + r * 14, -race.track.halfWidth + c * cell, 14, cell);
      }
    }
    ctx.restore();
  }

  function drawCar(race) {
    const car = race.car;
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(2, 4, 22, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.carDark;
    roundRect(-20, -11, 40, 22, 6);
    ctx.fill();
    ctx.fillStyle = PALETTE.car;
    roundRect(-19, -10, 38, 20, 5);
    ctx.fill();
    ctx.fillStyle = PALETTE.carAccent;
    ctx.fillRect(-4, -10, 8, 20);
    ctx.fillStyle = '#1c2733';
    roundRect(-2, -7, 12, 14, 3);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('7', -12, 0);
    ctx.restore();
  }

  /** Top-left camera corner for this frame, clamped inside the world. */
  function camera(race) {
    const car = race.car;
    return {
      x: Math.min(Math.max(car.x - VIEW.width / 2, 0), 2800 - VIEW.width),
      y: Math.min(Math.max(car.y - VIEW.height / 2, 0), 1800 - VIEW.height),
    };
  }

  function drawMinimap(race) {
    const x = 1010;
    const y = 108;
    const w = 254;
    const h = 162;
    panel(x, y, w, h);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('TRACK MAP', x + 12, y + 20);
    const s = Math.min((w - 24) / 2800, (h - 34) / 1800);
    const ox = x + 12 + ((w - 24) - 2800 * s) / 2;
    const oy = y + 30 + ((h - 34) - 1800 * s) / 2;
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(s, s);
    ctx.beginPath();
    const pts = race.track.points;
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.strokeStyle = '#9aa5b1';
    ctx.lineWidth = 26;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.strokeStyle = PALETTE.asphalt;
    ctx.lineWidth = 20;
    ctx.stroke();
    const car = race.car;
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(car.x, car.y, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.restore();
  }

  function drawHud(race, bestLap, bestTotal) {
    panel(16, 14, 300, 124);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `700 30px ${FONT}`;
    ctx.fillText(race.finished ? `LAP ${LAPS}/${LAPS}` : `LAP ${race.lap}/${LAPS}`, 32, 50);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 19px ${FONT}`;
    ctx.fillText(`TIME  ${formatTime(race.raceTime)}`, 32, 80);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 16px ${FONT}`;
    ctx.fillText(`LAST  ${formatTime(race.lastLap)}`, 32, 106);
    ctx.fillText(`BEST  ${formatTime(race.bestLap ?? bestLap)}`, 32, 128);

    panel(1000, 14, 264, 82);
    const kmh = Math.round(Math.abs(race.car.speed) * KMH_PER_PX);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 44px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(String(kmh), 1196, 62);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 17px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('km/h', 1206, 62);
    ctx.fillStyle = race.offTrack ? PALETTE.red : PALETTE.muted;
    ctx.font = `600 14px ${FONT}`;
    ctx.fillText(race.offTrack ? 'OFF TRACK — SLOW' : 'SUNSET CIRCUIT', 1016, 86);

    drawMinimap(race);

    if (!race.green && race.lights > 0) {
      const lit = 3 - Math.ceil(race.lights);
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.arc(596 + i * 46, 52, 19, 0, Math.PI * 2);
        ctx.fillStyle = i < lit ? '#ff2d2d' : 'rgba(20,20,20,0.85)';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      ctx.fillStyle = PALETTE.text;
      ctx.font = `700 22px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('GET READY', 640, 100);
    } else if (race.green && race.raceTime < 0.9) {
      ctx.fillStyle = PALETTE.green;
      ctx.font = `700 52px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('GO!', 640, 96);
    }

    if (race.offTrack && race.green && !race.finished) {
      ctx.fillStyle = 'rgba(224,49,49,0.9)';
      ctx.font = `700 20px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('OFF TRACK', 640, 690);
    }
    if (bestTotal !== null && !race.finished) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `600 14px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(`Best race ${formatTime(bestTotal)}`, 640, 690);
    }
  }

  function dim(alpha) {
    ctx.fillStyle = `rgba(8, 12, 18, ${alpha})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  function drawTitle(race, bestLap, bestTotal) {
    drawTrack(race);
    dim(0.62);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `700 76px ${FONT}`;
    ctx.fillText('SUNSET CIRCUIT', 640, 168);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 28px ${FONT}`;
    ctx.fillText('Top-down racing  ·  3 laps  ·  one circuit, no shortcuts', 640, 216);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 20px ${FONT}`;
    ctx.fillText('Arrow keys or WASD to drive  ·  P or Esc to pause  ·  click or press Space to start', 640, 262);
    ctx.fillText('Stay on the asphalt — the grass is slow. Beat your best lap.', 640, 294);
    if (bestLap !== null) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `700 22px ${FONT}`;
      ctx.fillText(`Best lap ${formatTime(bestLap)}${bestTotal !== null ? `   ·   Best race ${formatTime(bestTotal)}` : ''}`, 640, 340);
    }
    drawButton(BUTTONS.titleStart, 'START RACE', '#1f9d4d');
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 16px ${FONT}`;
    ctx.fillText('An original game — built for the make.fun racing bounty', 640, 530);
  }

  function drawPaused() {
    dim(0.55);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 56px ${FONT}`;
    ctx.fillText('PAUSED', 640, 220);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 20px ${FONT}`;
    ctx.fillText('Take a breath. The lights are still green when you come back.', 640, 258);
    drawButton(BUTTONS.pauseResume, 'RESUME', '#1f9d4d');
    drawButton(BUTTONS.pauseRestart, 'RESTART RACE', '#5b6470');
  }

  function drawResults(race) {
    dim(0.45);
    panel(390, 96, 500, 396);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `700 44px ${FONT}`;
    ctx.fillText('RACE COMPLETE', 640, 168);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 30px ${FONT}`;
    ctx.fillText(`Total  ${formatTime(race.totalTime)}`, 640, 222);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 20px ${FONT}`;
    ctx.fillText(`Best lap  ${formatTime(race.bestLap)}`, 640, 258);
    race.lapTimes.forEach((t, i) => {
      ctx.fillStyle = PALETTE.text;
      ctx.font = `600 20px ${FONT}`;
      ctx.fillText(`Lap ${i + 1}   ${formatTime(t)}${t === race.bestLap ? '   ★ fastest' : ''}`, 640, 300 + i * 32);
    });
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 17px ${FONT}`;
    ctx.fillText('Press Space or click below to race again', 640, 428);
    drawButton(BUTTONS.resultsAgain, 'RACE AGAIN', '#1f9d4d');
  }

  function draw(race, screen, bestLap, bestTotal) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0c1016';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    if (screen === SCREEN_TITLE) {
      drawTitle(race, bestLap, bestTotal);
    } else {
      drawTrack(race);
      drawHud(race, bestLap, bestTotal);
      if (screen === SCREEN_PAUSED) drawPaused();
      else if (screen === SCREEN_RESULTS) drawResults(race);
    }
  }

  return { draw, toLogical };
}
