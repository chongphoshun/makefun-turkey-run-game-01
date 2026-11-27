// Gobble Dash — game loop, input routing, sound hooks, screenshot mode.
// Wiring only: the rules live in world.js, the pixels in render.js.
import { W, H, STEP } from './config.js';
import { World, PHASE_TITLE, PHASE_PLAY, PHASE_PAUSED, PHASE_CAUGHT, PHASE_ESCAPED, EVENT_HIT, EVENT_PICKUP, EVENT_POWER, EVENT_ZONE, EVENT_DONE } from './world.js';
import { Render, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './render.js';
import { Input } from './input.js';
import { Sfx } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = W;
canvas.height = H;
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 1) || 1;

const world = new World(seed);
const render = new Render(canvas);
const sfx = new Sfx();
let screen = SCREEN_TITLE;
let acc = 0;
let last = performance.now();
let shotDone = false;

function summary() {
  const s = world.summary();
  s.muted = sfx.muted;
  return s;
}

function playEventSounds(events) {
  if (events & EVENT_PICKUP) sfx.coin();
  if (events & EVENT_POWER) sfx.power();
  if (events & EVENT_ZONE) sfx.power();
  if (events & EVENT_HIT) sfx.hit();
  if (events & EVENT_DONE) {
    if (world.phase === PHASE_ESCAPED) sfx.win();
    else sfx.caught();
  }
}

function doButton(name) {
  if (!name) return;
  if (name === 'start') {
    world.startWithDifficulty(world.diffKey);
    screen = SCREEN_PLAY;
    sfx.gobble();
  } else if (name.startsWith('diff-')) {
    world.setDifficulty(name.slice(5));
  } else if (name === 'pause') {
    if (world.phase === PHASE_PLAY || world.phase === PHASE_PAUSED) world.togglePause();
  } else if (name === 'mute') {
    sfx.toggleMute();
  } else if (name === 'resume') {
    world.togglePause();
  } else if (name === 'restart' || name === 'again') {
    world.startWithDifficulty(world.diffKey);
    screen = SCREEN_PLAY;
    sfx.gobble();
  } else if (name === 'menu') {
    world.reset();
    world.phase = PHASE_TITLE;
    screen = SCREEN_TITLE;
  }
}

const input = new Input(canvas, (_n, x, y) => {
  for (const b of render.buttons) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      doButton(b.name);
      return;
    }
  }
});

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const pressed = input.takePressed();
  if (pressed.has('mute')) sfx.toggleMute();
  if (world.phase === PHASE_TITLE) {
    if (pressed.has('confirm')) doButton('start');
    if (pressed.has('jump')) doButton('start');
    if (pressed.has('diff1')) world.setDifficulty('santai');
    if (pressed.has('diff2')) world.setDifficulty('normal');
    if (pressed.has('diff3')) world.setDifficulty('gila');
  } else if (world.phase === PHASE_PLAY) {
    if (pressed.has('pause')) world.togglePause();
    if (pressed.has('restart')) doButton('restart');
    const inp = {
      left: input.down.has('left'),
      right: input.down.has('right'),
      jump: pressed.has('jump'),
      dash: pressed.has('dash'),
      down: input.down.has('down'),
    };
    acc += dt;
    let guard = 0;
    while (acc >= STEP && guard < 8) {
      acc -= STEP;
      guard += 1;
      playEventSounds(world.step(STEP, inp));
      inp.jump = false;
      inp.dash = false;
    }
    if (world.phase === PHASE_CAUGHT || world.phase === PHASE_ESCAPED) screen = SCREEN_OVER;
  } else if (world.phase === PHASE_PAUSED) {
    if (pressed.has('pause')) world.togglePause();
    if (pressed.has('restart')) doButton('restart');
  } else if (world.phase === PHASE_CAUGHT || world.phase === PHASE_ESCAPED) {
    if (pressed.has('confirm') || pressed.has('jump')) doButton('again');
    if (pressed.has('restart')) doButton('again');
  }
  if (screen === SCREEN_PLAY && (world.phase === PHASE_CAUGHT || world.phase === PHASE_ESCAPED)) screen = SCREEN_OVER;
  if (screen === SCREEN_TITLE && world.phase !== PHASE_TITLE) screen = SCREEN_PLAY;
  render.draw(world, screen, summary());
  requestAnimationFrame(frame);
}

// Screenshot mode: stage the scene once, render one frame, flag ready.
const shot = params.get('shot');
if (shot) {
  // Hide the page note under the canvas so the frame is exactly the game.
  document.getElementById('note').style.display = 'none';
  const staged = stageShot(shot, world);
  screen = staged.screen;
  if (screen === SCREEN_OVER && world.phase !== PHASE_CAUGHT && world.phase !== PHASE_ESCAPED) {
    // A failed autopilot run still needs an end screen: force a caught end.
    world.phase = PHASE_CAUGHT;
    world.lives = 0;
    world.gap = 0;
  }
  render.draw(world, screen, summary());
  window.__shotReady = true;
  window.__shot = { name: shot, summary: world.summary() };
} else {
  requestAnimationFrame(frame);
}

// Test + play-test hooks (same inputs a player has, nothing hidden).
window.GD = {
  world,
  summary: () => summary(),
  start: (diff) => { if (diff) world.setDifficulty(diff); doButton('start'); return world.phase; },
  press: (name) => { doButton(name); return world.phase; },
  key: (name) => {
    if (name === 'jump') return world.step(STEP, { left: false, right: false, jump: true, dash: false });
    if (name === 'dash') return world.step(STEP, { left: false, right: false, jump: false, dash: true });
    return 0;
  },
  auto: (seconds) => {
    let events = 0;
    const n = Math.round(seconds / STEP);
    for (let i = 0; i < n; i += 1) events |= world.step(STEP, world.autopilot());
    return { events, ...world.summary() };
  },
  forceHit: () => world.forceHit(),
};
