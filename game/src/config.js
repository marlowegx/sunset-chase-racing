// Sunset Chase — every tuning number and colour in one place.
// Design tokens (frontend-design plan): the palette comes from the subject
// itself — a desert highway at dusk. One memorable element: the giant sun.
// Everything else stays quiet and disciplined around it.
export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;

/** Pseudo-3D road geometry. */
export const ROAD = {
  segmentLength: 200,
  rumbleLength: 3,
  drawDistance: 150,
  roadWidth: 2200,
  cameraHeight: 1080,
  cameraDepth: 0.84,
  lanes: 3,
};

/** Race shape: 3 laps against the setting sun. */
export const RACE = {
  laps: 3,
  maxSpeed: 12000,
  accel: 12000 / 5,
  braking: -12000 / 1.2,
  decel: -12000 / 6,
  offRoadDecel: -12000 / 1.6,
  offRoadLimit: 12000 / 4,
  centrifugal: 0.26,
  steerRate: 2.4,
};

export const PALETTE = {
  skyTop: '#241239',
  skyMid: '#5c2350',
  skyLow: '#c94b2a',
  sunCore: '#ffd166',
  sunRim: '#ff7a1a',
  sunGlow: '#ff9a3d',
  mountainFar: '#3a1c4d',
  mountainNear: '#2a1438',
  sandLight: '#c98a4b',
  sandDark: '#b57a3e',
  asphaltLight: '#4a2d63',
  asphaltDark: '#3b2350',
  roadEdgeLight: '#ffe9c4',
  roadEdgeDark: '#e8c890',
  laneLine: '#ffe9c4',
  hudCream: '#fff3dd',
  hudDim: '#e8b48a',
  danger: '#ff5a3c',
  good: '#9be15d',
  panel: '#2a1438',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'sunset-chase.best.ms';

/** Rivals: three silhouettes, three colours, three temperaments. */
export const RIVALS = [
  { name: 'Ember', color: '#ff5a3c', roof: '#c22e18', pace: 0.97, aggression: 0.9 },
  { name: 'Violet', color: '#b46bff', roof: '#7a2fd0', pace: 0.95, aggression: 0.7 },
  { name: 'Teal', color: '#2dd4bf', roof: '#0f766e', pace: 0.93, aggression: 0.55 },
];
