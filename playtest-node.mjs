// Gobble Dash — headless logic play-test (Node, no browser).
// Stubs localStorage, then plays the real rules with the in-game autopilot:
// full 1000 m escape, 3-hit caught end, difficulty switch, score reconciliation.
globalThis.localStorage = {
  _m: {},
  getItem(k) { return this._m[k] ?? null; },
  setItem(k, v) { this._m[k] = String(v); },
};

import { World, EVENT_DONE } from './game/src/world.js';
import { STEP } from './game/src/config.js';

function run(seed, diff, maxSeconds) {
  const w = new World(seed);
  w.startWithDifficulty(diff);
  let events = 0;
  let steps = 0;
  const limit = Math.round(maxSeconds / STEP);
  while (!(events & EVENT_DONE) && steps < limit) {
    events |= w.step(STEP, w.autopilot());
    steps += 1;
  }
  const s = w.summary();
  const recon = s.score === s.expectedScore ? 'OK' : `MISMATCH score=${s.score} expected=${s.expectedScore}`;
  return { ...s, simSeconds: +(steps * STEP).toFixed(1), recon };
}

console.log('--- full run, normal, seed 1 (autopilot, same inputs as a player) ---');
console.log(JSON.stringify(run(1, 'normal', 120), null, 2));
console.log('--- full run, santai, seed 1 ---');
console.log(JSON.stringify(run(1, 'santai', 120), null, 2));
console.log('--- full run, gila, seed 1 ---');
console.log(JSON.stringify(run(1, 'gila', 120), null, 2));
console.log('--- full run, normal, seed 7 ---');
console.log(JSON.stringify(run(7, 'normal', 120), null, 2));

console.log('--- 3-hit caught end ---');
{
  const w = new World(1);
  w.start();
  const auto = (seconds) => {
    const n = Math.round(seconds / STEP);
    for (let i = 0; i < n; i += 1) w.step(STEP, w.autopilot());
  };
  auto(5);
  console.log('before hits:', JSON.stringify(w.summary()));
  w.forceHit();
  console.log('after 1 hit:', JSON.stringify(w.summary()));
  w.forceHit();
  w.forceHit();
  console.log('after 3 hits:', JSON.stringify(w.summary()));
  console.log('phase caught?', w.phase === 'caught');
}

console.log('--- difficulty actually changes speed ---');
{
  const a = new World(1); a.startWithDifficulty('santai');
  const b = new World(1); b.startWithDifficulty('gila');
  console.log('santai speed0:', a.diff.speed0, 'gila speed0:', b.diff.speed0, 'diff keys:', a.diffKey, b.diffKey);
}
