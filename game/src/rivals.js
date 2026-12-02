// rivals.js — the three AI cars. Each has its own colour, silhouette and
// pace, and a soft rubber band: a rival far ahead eases off, one far behind
// finds a little extra speed, so the field stays close for a whole race
// instead of spreading into a lonely procession.
import { RACE, RIVALS } from './config.js';
import { curveAhead, segmentAt } from './track.js';

export function createRivals(seed) {
  return RIVALS.map((spec, i) => ({
    name: spec.name,
    color: spec.color,
    roof: spec.roof,
    pace: spec.pace,
    aggression: spec.aggression,
    // Staggered starts ahead of the player, so the chase begins at once.
    // Each rival holds its own lane across the road, so the three cars
    // read as three distinct silhouettes instead of one pile.
    z: 9000 + i * 1500,
    x: [-0.7, 0.05, 0.65][i],
    lane: [-0.7, 0.05, 0.65][i],
    speed: RACE.maxSpeed * 0.55,
    width: [1, 1, 1][i],
  }));
}

/** One fixed step for one rival. `playerZ` is the rubber-band anchor. */
export function stepRival(rival, track, dt, playerZ, playerSpeed) {
  const segment = segmentAt(track, rival.z);
  const gap = rival.z - playerZ;
  // Rubber band: ±12% pace by gap, capped so it never looks like cheating.
  const band = Math.max(-0.12, Math.min(0.12, -gap / 20000));
  const target = RACE.maxSpeed * rival.pace * (1 + band);
  const ahead = curveAhead(track, rival.z + rival.speed * 0.8, 14);
  // Rivals brake for corners like the player does; the band applies here
  // too, so a rival left behind corners harder and one ahead lifts off.
  const cornerCap = Math.abs(ahead) > 1.2 ? RACE.maxSpeed * 0.72 * (1 + band) : RACE.maxSpeed;
  const want = Math.min(target, cornerCap);
  if (rival.speed < want) rival.speed += RACE.accel * dt;
  else rival.speed += RACE.braking * 0.7 * dt;
  rival.speed = Math.max(RACE.maxSpeed * 0.4, Math.min(RACE.maxSpeed, rival.speed));

  // Rivals hold a line through bends: their own lane, eased toward the
  // inside of the bend, gently.
  const targetX = rival.lane - segment.curve * 0.22 * rival.aggression;
  rival.x += (targetX - rival.x) * dt * 0.9;
  rival.x = Math.max(-0.85, Math.min(0.85, rival.x));
  rival.z += rival.speed * dt;
  return rival;
}

/** Race position of the player among the four cars, 1 = leading. Raw z is
 * compared: it grows monotonically through the race, so no wrap applies. */
export function playerPosition(player, rivals) {
  let ahead = 0;
  for (const rival of rivals) {
    if (rival.z > player.z) ahead += 1;
  }
  return ahead + 1;
}
