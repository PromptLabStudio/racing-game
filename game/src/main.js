// Boot and the one loop: input is read every frame, the race advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play, paused
// and results.
//
// ?seed=N is accepted for the shot URLs. ?shot=start|play|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_LAP_KEY, BEST_TOTAL_KEY, LAPS, STEP } from './config.js';
import { buildTrack } from './track.js';
import { createRace, EVENT_FINISH, EVENT_LAP, formatTime, resetRace, stepRace } from './race.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, hitButton, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_RESULTS, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const track = buildTrack();
const race = createRace(track);
const renderer = createRenderer(canvas);

function readBest(key) {
  try {
    const value = Number.parseFloat(window.localStorage.getItem(key) ?? '');
    return Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}

function saveBest(key, value) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

/** A tiny two-note beep: a low one for each red light, a high one for green and laps. */
let audio = null;
function beep(high) {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.value = high ? 880 : 440;
    gain.gain.value = 0.06;
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + 0.12);
  } catch {
    // No audio, no problem: the game is silent rather than broken.
  }
}

function runShot(name) {
  const scene = stageShot(name, race);
  let painted = 0;
  function paint() {
    renderer.draw(race, scene.screen, readBest(BEST_LAP_KEY), readBest(BEST_TOTAL_KEY));
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (x, y, w, h) => renderer.toLogical(x, y, w, h));
  let screen = SCREEN_TITLE;
  let bestLap = readBest(BEST_LAP_KEY);
  let bestTotal = readBest(BEST_TOTAL_KEY);
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each lap.
  function announce(message) {
    status.textContent = message;
  }

  function startRace() {
    resetRace(race);
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Racing. Three laps. Lights out soon.');
  }

  function finishRace() {
    screen = SCREEN_RESULTS;
    if (bestLap === null || race.bestLap < bestLap) {
      bestLap = race.bestLap;
      saveBest(BEST_LAP_KEY, bestLap);
    }
    if (bestTotal === null || race.totalTime < bestTotal) {
      bestTotal = race.totalTime;
      saveBest(BEST_TOTAL_KEY, bestTotal);
    }
    announce(`Race complete. Total ${formatTime(race.totalTime)}. Best lap ${formatTime(race.bestLap)}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    for (const click of input.takeClicks()) {
      const hit = hitButton(screen, click.x, click.y);
      if (hit === 'start' || hit === 'again') startRace();
      else if (hit === 'resume') {
        screen = SCREEN_PLAY;
        announce('Racing.');
      } else if (hit === 'restart') startRace();
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_RESULTS)) startRace();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Racing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) return;
    const wasGreen = race.green;
    const litBefore = 3 - Math.ceil(race.lights);
    const events = stepRace(race, input.drive());
    if (!wasGreen && race.green) beep(true);
    else if (race.green === false) {
      const litNow = 3 - Math.ceil(race.lights);
      if (litNow > litBefore) beep(false);
    }
    if (events & EVENT_LAP) {
      beep(true);
      announce(race.finished ? 'Final lap done.' : `Lap ${race.lap} of ${LAPS}. Last lap ${formatTime(race.lastLap)}.`);
    }
    if (events & EVENT_FINISH) finishRace();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(race, screen, bestLap, bestTotal);
  }

  // Leaving the tab pauses a running race rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Sunset Circuit. Press Space or click Start Race.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
