// Every tuning number and colour in one place. The world is a fixed 2800x1800
// circuit; the renderer shows a 1280x720 window that follows the car, so no
// rule below depends on the screen size.

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The logical window the renderer paints (scaled to the real canvas). */
export const VIEW = { width: 1280, height: 720 };

/** The world the circuit lives in. */
export const WORLD = { width: 2800, height: 1800 };

/** How many laps make a race. */
export const LAPS = 3;

/** Half the drivable asphalt width, in world pixels. */
export const TRACK_HALF_WIDTH = 78;

export const CAR = {
  length: 38,
  width: 20,
  /** Acceleration on asphalt, px/s^2. */
  accel: 440,
  /** Braking, px/s^2. */
  brake: 780,
  /** Fastest reverse, px/s. */
  reverseMax: 130,
  /** Top speed on asphalt, px/s. */
  maxSpeed: 545,
  /** Top speed when the car is off the asphalt, px/s. */
  offTrackMax: 205,
  /** Steering rate at full lock, rad/s. */
  turnRate: 3.0,
};

/** Seconds of red lights before the green (one light per second). */
export const LIGHTS_SECONDS = 3;

/** Pixels per second shown as one km/h on the speedometer. */
export const KMH_PER_PX = 0.42;

export const PALETTE = {
  grass: '#3f8f43',
  grassDark: '#377e3b',
  sand: '#c9b078',
  asphalt: '#3b4048',
  asphaltEdge: '#e8e8e8',
  kerbRed: '#d43a2f',
  kerbWhite: '#f4f4f4',
  car: '#e5322d',
  carDark: '#8f1d1a',
  carAccent: '#ffffff',
  panel: 'rgba(12, 16, 22, 0.78)',
  panelEdge: 'rgba(255, 255, 255, 0.25)',
  text: '#f2f4f6',
  muted: '#aab3bd',
  gold: '#f2c94c',
  green: '#37b24d',
  red: '#e03131',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best lap and best total are kept between visits (this browser only). */
export const BEST_LAP_KEY = 'sunset-circuit.best-lap';
export const BEST_TOTAL_KEY = 'sunset-circuit.best-total';
