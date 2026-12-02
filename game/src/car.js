// car.js — the player's car: speed, steering, braking, and the rule the
// whole game is built on: corners reward braking early. Enter a sweeper too
// fast and centrifugal force shoves the car onto the sand, where it bleeds
// speed; brake before the bend and the racing line holds.
import { RACE, ROAD } from './config.js';
import { curveAhead, segmentAt } from './track.js';

/** km/h shown on the HUD for a raw speed value. */
export function speedKmh(speed) {
  return Math.round((speed / RACE.maxSpeed) * 312);
}

export function createPlayerCar() {
  return {
    x: 0, // lateral position: -1 left edge, 0 centre, 1 right edge
    z: 0, // distance along the track
    speed: 0,
    lap: 1,
    finished: false,
    finishMs: 0,
    offRoad: false,
    drifting: false,
    steer: 0,
  };
}

/**
 * Advance the player one fixed step. `steer` is -1..1, `throttle` true while
 * the key is held, `brake` true while braking. Returns nothing; the state
 * object is mutated in place.
 */
export function stepPlayer(car, track, dt, steer, throttle, brake) {
  const segment = segmentAt(track, car.z);
  const speedRatio = car.speed / RACE.maxSpeed;
  const startZ = car.z;

  car.steer = steer;
  // Steering: faster car, sharper response, but the road pushes back.
  const dx = dt * RACE.steerRate * speedRatio * steer;
  car.x += dx;
  // Centrifugal push on a bend: the price of entering too fast.
  car.x -= dx * speedRatio * segment.curve * 0.3;
  car.x -= dt * RACE.steerRate * speedRatio * segment.curve * RACE.centrifugal * 0.32;

  if (throttle) car.speed += RACE.accel * dt;
  else car.speed += RACE.decel * dt;
  if (brake) car.speed += RACE.braking * dt;

  car.offRoad = Math.abs(car.x) > 1;
  if (car.offRoad) {
    if (car.speed > RACE.offRoadLimit) car.speed += RACE.offRoadDecel * dt;
    // Sand drags the car sideways back toward the road, slowly.
    car.x -= Math.sign(car.x) * dt * 0.25;
  }
  car.drifting = car.offRoad || (brake && Math.abs(steer) > 0.4 && speedRatio > 0.55);
  car.speed = Math.max(0, Math.min(RACE.maxSpeed, car.speed));

  // Keep the car on the desert, not in the void.
  car.x = Math.max(-2.4, Math.min(2.4, car.x));
  car.z += car.speed * dt;

  if (!car.finished) {
    const lapsDone = Math.floor(car.z / track.length);
    car.lap = Math.min(3, lapsDone + 1);
    if (lapsDone >= 3) {
      car.finished = true;
    }
  }
  return { startZ, segment };
}

/** How far along the current lap the car is, 0..1 — drives the sun. */
export function lapProgress(car, track) {
  const lapsDone = Math.min(2, Math.floor(car.z / track.length));
  const inLap = (car.z % track.length) / track.length;
  return (lapsDone + inLap) / 3;
}

/**
 * The autopilot used by the screenshot scenes: steer toward the road centre,
 * brake before a sharp bend, full throttle on the straight. A decent driver,
 * not a perfect one — it still scrubs speed on the S-bend.
 */
export function autopilotDrive(car, track, dt) {
  const ahead = curveAhead(track, car.z + car.speed * 0.45, 18);
  const wantBrake = Math.abs(ahead) > 1.8 && car.speed > RACE.maxSpeed * 0.72;
  const targetX = -ahead * 0.12;
  const steer = Math.max(-1, Math.min(1, (targetX - car.x) * 1.6));
  return { steer, throttle: !wantBrake, brake: wantBrake };
}
