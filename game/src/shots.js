// shots.js — the screenshot scenes behind ?shot=start|play|end|go. Each one
// plays the real rules forward from a fresh race for a fixed number of
// steps, driven by the autopilot, so the frame is what a real race looks
// like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { autopilotDrive, stepPlayer } from './car.js';
import { stepRival } from './rivals.js';

function driveSeconds(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const drive = autopilotDrive(world.player, world.track, STEP);
    stepPlayer(world.player, world.track, STEP, drive.steer, drive.throttle, drive.brake);
    for (const rival of world.rivals) stepRival(rival, world.track, STEP, world.player.z, world.player.speed);
    world.raceMs += STEP * 1000;
    if (world.player.finished) break;
  }
}

/**
 * Stage the named scene and return the screen to draw and the race clock.
 * start = the cover: mid-race, lap 2, sun low, rivals ahead.
 * play  = a sweeper at speed, full HUD.
 * end   = the finish: race complete, result on screen.
 * go    = the start lights, countdown frozen at 3.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'go') {
    return { screen: 'countdown', countdownMs: 3000, raceMs: 0 };
  }
  if (name === 'play') {
    driveSeconds(world, 24);
    return { screen: 'play', raceMs: world.raceMs };
  }
  if (name === 'end') {
    driveSeconds(world, 120);
    if (!world.player.finished) driveSeconds(world, 120);
    return { screen: 'over', raceMs: world.raceMs };
  }
  // start (the cover): 15 seconds of racing puts the car flat out at
  // 312 km/h with all three rivals just ahead, each in its own lane —
  // the chase, at its most dramatic, with the sun already sinking.
  driveSeconds(world, 15);
  return { screen: 'play', raceMs: world.raceMs };
}
