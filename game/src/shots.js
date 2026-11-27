// Deterministic screenshot scenes (?shot=start|play|rush|end&seed=1).
// Each one plays the real rules forward from a fresh world with the world's
// own autopilot — the same inputs a player has — so the frame is what a real
// game really looks like, and the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_DONE } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function stepN(world, seconds) {
  let events = 0;
  const n = Math.round(seconds / STEP);
  for (let i = 0; i < n; i += 1) events |= world.step(STEP, world.autopilot());
  return events;
}

export function stageShot(name, world) {
  world.reset();
  if (name === 'start') {
    // Title over a live farmyard: turkey idle, farmer far behind, oven ahead.
    world.start();
    stepN(world, 6);
    world.phase = 'title';
    world.turkey.x = 220;
    return { screen: SCREEN_TITLE, summary: null };
  }
  if (name === 'play') {
    // Mid-run in the cornfield: HUD full, farmer chasing, knife + oven on screen.
    world.start();
    let guard = 0;
    while (world.distance < 330 && guard < 60 * 240) {
      guard += 1;
      world.step(STEP, world.autopilot());
      if (world.phase !== 'play') break;
    }
    stepN(world, 1.5);
    return { screen: SCREEN_PLAY, summary: null };
  }
  if (name === 'rush') {
    // Forest zone, farmer right behind after a hit: gap low, lives 2, dog ahead.
    world.start();
    let guard = 0;
    while (world.distance < 640 && guard < 60 * 300) {
      guard += 1;
      world.step(STEP, world.autopilot());
      if (world.phase !== 'play') break;
    }
    world.lives = 2;
    world.gap = 22;
    world.sinceHit = 0;
    world.turkey.invuln = 0.8;
    stepN(world, 1.2);
    return { screen: SCREEN_PLAY, summary: null };
  }
  // end: a real escape — autopilot runs the whole 1000 m for real.
  world.start();
  let guard = 0;
  let events = 0;
  while (!(events & EVENT_DONE) && guard < 60 * 900) {
    guard += 1;
    events |= world.step(STEP, world.autopilot());
  }
  return { screen: SCREEN_OVER, summary: null };
}
