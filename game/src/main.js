// main.js — boot and the one loop: input is read every frame, the world
// advances in fixed 1/60 s steps, and the renderer paints what is there.
// The game moves between five screens: title, countdown, play, paused and
// over. ?seed=N fixes the track; ?shot=start|play|end|go (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, RACE, STEP } from './config.js';
import { buildTrack } from './track.js';
import { createPlayerCar, lapProgress, stepPlayer } from './car.js';
import { createRivals, playerPosition, stepRival } from './rivals.js';
import { createRenderer } from './render.js';
import { createHud } from './hud.js';
import { createAudio } from './audio.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const COUNTDOWN_MS = 3000;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 1;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const track = buildTrack(seed);
const renderer = createRenderer(canvas);
const hud = createHud(canvas);
const audio = createAudio();

function createWorld() {
  const player = createPlayerCar();
  const rivals = createRivals(seed);
  return {
    track,
    player,
    rivals,
    raceMs: 0,
    reset() {
      const fresh = createPlayerCar();
      Object.assign(player, fresh);
      const freshRivals = createRivals(seed);
      for (let i = 0; i < rivals.length; i += 1) Object.assign(rivals[i], freshRivals[i]);
      this.raceMs = 0;
    },
  };
}

const world = createWorld();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best time then lasts this visit only.
  }
}

function viewState(screen, countdownMs) {
  return {
    track: world.track,
    player: world.player,
    rivals: world.rivals,
    position: playerPosition(world.player, world.rivals),
    raceMs: world.raceMs,
    progress: lapProgress(world.player, track),
    bestMs: readBest(),
    screen,
    countdownMs,
  };
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    const state = viewState(scene.screen, scene.countdownMs ?? 0);
    state.raceMs = scene.raceMs;
    renderer.draw(state, 1200);
    hud.draw(state, scene.screen, scene.countdownMs ?? 0);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = 'title';
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let countdownMs = COUNTDOWN_MS;

  function announce(message) {
    status.textContent = message;
  }

  function startRace() {
    world.reset();
    countdownMs = COUNTDOWN_MS;
    screen = 'countdown';
    audio.unlock();
    announce('Ready. Three, two, one, go.');
  }

  function finishRace() {
    screen = 'over';
    audio.chime();
    if (world.raceMs < best || best === 0) {
      best = Math.round(world.raceMs);
      saveBest(best);
    }
    announce(`Finished. Position ${playerPosition(world.player, world.rivals)} of 4.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === 'title' || screen === 'over')) startRace();
    else if (actions & ACTION_PAUSE && screen === 'play') {
      screen = 'paused';
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === 'paused') {
      screen = 'play';
      announce('Racing.');
    }
  }

  function step() {
    if (screen === 'title') return;
    if (screen === 'countdown') {
      countdownMs -= STEP * 1000;
      if (countdownMs <= 0) {
        screen = 'play';
        countdownMs = 0;
      }
      return;
    }
    // Holding nothing still rolls: the car always wants the sun.
    stepPlayer(world.player, track, STEP, input.steer(), true, input.brake());
    for (const rival of world.rivals) stepRival(rival, track, STEP, world.player.z, world.player.speed);
    world.raceMs += STEP * 1000;
    audio.update(world.player.speed / RACE.maxSpeed, world.player.drifting);
    if (world.player.finished) finishRace();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen !== 'paused' && screen !== 'over') {
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
        if (screen === 'paused' || screen === 'over') break;
      }
    } else {
      accumulator = 0;
    }
    const state = viewState(screen, countdownMs);
    state.bestMs = best;
    renderer.draw(state, now);
    hud.draw(state, screen, countdownMs);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === 'play') {
      screen = 'paused';
      announce('Paused.');
    }
  });

  announce('Sunset Chase. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
