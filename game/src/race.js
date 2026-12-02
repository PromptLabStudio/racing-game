// The race itself: one car on the circuit, its speed and heading, the start-light
// countdown, lap timing, and the events the loop reacts to (a lap done, the race
// finished). Nothing here draws anything; render.js owns the picture.

import { CAR, LAPS, LIGHTS_SECONDS, STEP } from './config.js';
import { nearestIndex, pointAhead } from './track.js';

/** Returned in the step result when the car completes a lap. */
export const EVENT_LAP = 1;
/** Returned in the step result when the car completes the final lap. */
export const EVENT_FINISH = 2;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/** A fresh race: the car sits on the grid at the start line, lights about to run. */
export function createRace(track) {
  const start = track.points[0];
  return {
    track,
    car: { x: start.x, y: start.y, angle: start.angle, speed: 0 },
    nearest: 0,
    lights: LIGHTS_SECONDS,
    green: false,
    raceTime: 0,
    lap: 1,
    lapStart: 0,
    lapTimes: [],
    lastLap: null,
    bestLap: null,
    finished: false,
    totalTime: null,
    offTrack: false,
    halfway: false,
    prevIndex: 0,
  };
}

/** Put the car back on the grid and clear every time, for a restart. */
export function resetRace(race) {
  const fresh = createRace(race.track);
  for (const key of Object.keys(fresh)) race[key] = fresh[key];
}

/**
 * Advance the race one fixed step. `drive` is {throttle, brake, steer} with steer in
 * [-1, 1]. Returns EVENT_LAP and/or EVENT_FINISH when a lap or the race ends.
 */
export function stepRace(race, drive, dt = STEP) {
  if (race.finished) return 0;
  const car = race.car;

  // The lights run down first; the car cannot move and the clock cannot run until green.
  if (!race.green) {
    race.lights -= dt;
    if (race.lights <= 0) {
      race.green = true;
      race.lights = 0;
    }
    car.speed = 0;
    return 0;
  }
  race.raceTime += dt;

  // How far the car is from the centreline decides the speed limit: full speed on
  // asphalt, a crawl on the grass.
  const near = nearestIndex(race.track, car.x, car.y, race.nearest);
  race.nearest = near.index;
  race.offTrack = near.distance > race.track.halfWidth;
  const topSpeed = race.offTrack ? CAR.offTrackMax : CAR.maxSpeed;

  if (drive.throttle) car.speed += CAR.accel * dt;
  if (drive.brake) car.speed -= CAR.brake * dt;
  if (!drive.throttle && !drive.brake) car.speed -= car.speed * 0.4 * dt;
  if (car.speed > topSpeed) car.speed = Math.max(topSpeed, car.speed - CAR.brake * 1.5 * dt);
  if (car.speed < -CAR.reverseMax) car.speed = -CAR.reverseMax;
  if (Math.abs(car.speed) < 2 && !drive.throttle && !drive.brake) car.speed = 0;

  // Steering bites harder the faster the car goes, and flips when reversing.
  const grip = clamp(car.speed / 220, -1, 1);
  car.angle += drive.steer * CAR.turnRate * grip * dt;
  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;

  // The world has a fence: the car can leave the asphalt but never the world, so
  // the camera (which stays inside the world) can never lose it.
  const margin = 30;
  if (car.x < margin || car.x > 2800 - margin || car.y < margin || car.y > 1800 - margin) {
    car.x = clamp(car.x, margin, 2800 - margin);
    car.y = clamp(car.y, margin, 1800 - margin);
    car.speed *= 0.4;
  }

  // A lap counts only after the car has passed halfway round, so weaving across the
  // line on the grid cannot fake one. Crossing the line forward, from the last
  // stretch of the loop back to its start, closes the lap.
  const n = race.track.count;
  if (!race.halfway && near.index > n / 2) race.halfway = true;
  let events = 0;
  if (race.halfway && race.prevIndex > n * 0.85 && near.index < n * 0.15) {
    const lapTime = race.raceTime - race.lapStart;
    race.lapTimes.push(lapTime);
    race.lastLap = lapTime;
    if (race.bestLap === null || lapTime < race.bestLap) race.bestLap = lapTime;
    race.lapStart = race.raceTime;
    race.halfway = false;
    race.lap += 1;
    events |= EVENT_LAP;
    if (race.lap > LAPS) {
      race.finished = true;
      race.totalTime = race.raceTime;
      events |= EVENT_FINISH;
    }
  }
  race.prevIndex = near.index;
  return events;
}

/**
 * The autopilot that stages screenshots: aim at a point a little way up the road,
 * full throttle unless the bend ahead is sharp, brake for that.
 */
export function autopilotDrive(race) {
  const car = race.car;
  const look = pointAhead(race.track, race.nearest, 26);
  const want = Math.atan2(look.y - car.y, look.x - car.x);
  let diff = want - car.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const steer = clamp(diff * 2.4, -1, 1);
  const sharp = Math.abs(diff) > 0.85;
  return { throttle: !sharp, brake: sharp && car.speed > 140, steer };
}

/** "1:23.45" — minutes, seconds, hundredths. */
export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '--:--.--';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}
