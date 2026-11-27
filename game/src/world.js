// Gobble Dash world: fixed-step physics, spawning, scoring, farmer chase.
// The turkey runs right; the world scrolls left. Distance (m), score and
// lives always reconcile: score = 10*distance + pickups + zone bonuses.
import { GROUND_Y, STEP, WIN_DISTANCE, PX_PER_M, DASH_TIME, DASH_COOLDOWN, DIFFS, OBSTACLES, PICKUPS, POWERUPS, ZONES } from './config.js';
import { mulberry32, pick, range, chance } from './random.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_PAUSED = 'paused';
export const PHASE_CAUGHT = 'caught';
export const PHASE_ESCAPED = 'escaped';

export const EVENT_HIT = 1;
export const EVENT_PICKUP = 2;
export const EVENT_POWER = 4;
export const EVENT_ZONE = 8;
export const EVENT_DONE = 16;

const GRAVITY = 2000;
const JUMP_V = 1150;
const TURKEY_W = 74;
const TURKEY_H = 92;

export function zoneAt(distance) {
  let z = ZONES[0];
  for (const cand of ZONES) if (distance >= cand.from) z = cand;
  return z;
}

export class World {
  constructor(seed = 1) {
    this.seed = seed;
    this.reset();
  }

  reset() {
    this.rng = mulberry32(this.seed);
    this.phase = PHASE_TITLE;
    // Difficulty survives a reset: startWithDifficulty sets it, then start()
    // calls reset() — wiping it here used to force Normal every run.
    this.diff = DIFFS[this.diffKey] || DIFFS.normal;
    this.diffKey = this.diffKey || 'normal';
    this.t = 0;
    this.px = 0;               // world scrolled, px
    this.distance = 0;         // metres
    this.score = 0;
    this.lives = 3;
    this.gap = 100;            // farmer gap %: 0 = caught
    this.corn = 0; this.acorn = 0; this.pumpkin = 0;
    this.zone = ZONES[0];
    this.zoneBonusPaid = 0;
    this.speed = this.diff.speed0;
    this.turkey = { x: 220, y: GROUND_Y - TURKEY_H, vy: 0, jumps: 0, dash: 0, dashCd: 0, invuln: 0, shield: 0, boost: 0, runPhase: 0 };
    this.obstacles = [];
    this.pickups = [];
    this.powers = [];
    this.particles = [];
    this.nextSpawn = 500;      // px ahead before first obstacle
    this.sinceHit = 99;
    this.message = null;       // transient toast {text, until}
    this.best = Number(localStorage.getItem('gobble-best') || 0);
    this.flash = 0;
    this.shake = 0;
  }

  setDifficulty(key) {
    if (!DIFFS[key]) return;
    this.diffKey = key;
    this.diff = DIFFS[key];
    this.speed = this.diff.speed0;
  }

  start() {
    this.reset();
    this.phase = PHASE_PLAY;
    this.toast('LARI! Jangan jadi makan malam!');
    return this.phase;
  }

  startWithDifficulty(key) {
    this.setDifficulty(key);
    return this.start();
  }

  togglePause() {
    if (this.phase === PHASE_PLAY) this.phase = PHASE_PAUSED;
    else if (this.phase === PHASE_PAUSED) this.phase = PHASE_PLAY;
    return this.phase;
  }

  toast(text, secs = 2.2) {
    this.message = { text, until: this.t + secs };
  }

  // Test hook: one hit, exactly as a real collision deals it.
  forceHit() {
    this.lives -= 1;
    this.gap -= this.diff.gapHit;
    this.sinceHit = 0;
    if (this.lives <= 0 || this.gap <= 0) {
      this.phase = PHASE_CAUGHT;
      this.saveBest();
    }
    return this.summary();
  }

  saveBest() {
    if (this.distance > this.best) {
      this.best = Math.floor(this.distance);
      localStorage.setItem('gobble-best', String(this.best));
    }
  }

  // ---- spawning -------------------------------------------------------
  _spawnAhead() {
    const z = this.zone;
    let kind = pick(this.rng, z.mix);
    // Fairness rule: a knife (run under it, never jump) never spawns right
    // after a ground obstacle (jump over it) — the two demands contradict
    // when they arrive together. Re-roll a knife into a ground obstacle.
    const lastDef = this.lastKind ? OBSTACLES[this.lastKind] : null;
    if (OBSTACLES[kind].air && lastDef && !lastDef.air) {
      const groundKinds = z.mix.filter((k) => !OBSTACLES[k].air);
      kind = pick(this.rng, groundKinds);
    }
    this.lastKind = kind;
    const def = OBSTACLES[kind];
    const x = W_SPAWN_X(this);
    const y = def.air ? GROUND_Y - 150 - range(this.rng, 0, 40) : GROUND_Y - def.h;
    this.obstacles.push({ kind, x, y, w: def.w, h: def.h, passed: false, chaser: !!def.chaser, seed: this.rng() });
    // A pickup line often trails an obstacle: jump for it, land past it.
    const n = Math.floor(range(this.rng, 2, 5));
    const pk = pick(this.rng, ['corn', 'corn', 'acorn', 'pumpkin']);
    for (let i = 0; i < n; i += 1) {
      const arc = kind === 'knife' ? 0 : 1;
      this.pickups.push({
        kind: pk, x: x + 40 + i * 46,
        y: arc ? GROUND_Y - 190 - Math.sin((i / Math.max(1, n - 1)) * Math.PI) * 70 : GROUND_Y - 46,
        taken: false,
      });
    }
    if (chance(this.rng, 0.16)) {
      const pw = chance(this.rng, 0.5) ? 'shield' : 'boost';
      this.powers.push({ kind: pw, x: x + 260, y: GROUND_Y - 150, taken: false });
    }
    this.nextSpawn = range(this.rng, this.diff.spawnGap[0], this.diff.spawnGap[1]);
  }

  // ---- autopilot: same inputs a player has, for shots + play-tests ---
  autopilot() {
    const tk = this.turkey;
    const inp = { left: false, right: false, jump: false, dash: false, down: false };
    const ground = tk.y >= GROUND_Y - TURKEY_H - 1;
    // Jump is an EDGE, not a held key: while grounded the autopilot may
    // decide once per obstacle; re-deciding only after landing again.
    // (Holding jump=true every step used to double-jump on step 2 and land
    // on the next obstacle — the autopilot kept dying at 300-600 m.)
    if (ground) {
      this._apTarget = null;
      this._apSaveTarget = null;
    }
    // Nearest obstacle of each kind, separately: a knife overhead must not
    // veto the jump a fence right behind it needs — jump late instead.
    let nearGround = null;
    let nearGroundD = 1e9;
    let nearKnifeD = 1e9;
    for (const o of this.obstacles) {
      const d = o.x - (tk.x + TURKEY_W);
      if (d < -20) continue;
      const def = OBSTACLES[o.kind];
      if (def.air) { if (d < nearKnifeD) nearKnifeD = d; }
      else if (d < nearGroundD) { nearGroundD = d; nearGround = o; }
    }
    if (nearGround && ground) {
      // Knife close overhead: delay the jump until the blade has passed.
      // Otherwise the lead scales with speed so the short jump (0.73 s)
      // lands after the obstacle has passed, with margin at any speed.
      const lead = nearKnifeD < 200 ? 120 : Math.round(Math.min(240, Math.max(140, this.speed * 0.38)));
      if (nearGroundD < lead && this._apTarget !== nearGround) {
        inp.jump = true;
        this._apTarget = nearGround;
      }
    }
    // No apex chain: at the apex the next obstacle still passes underneath
    // during the fall — chaining only burned the double jump and landed the
    // turkey on the obstacle after that. The falling save below is the only
    // second jump the autopilot needs.
    // Last-resort save: double-jump when already falling (vy > 300) and a
    // ground obstacle is about to be landed on (within 130 px).
    if (!ground && tk.jumps === 1 && tk.vy > 300 && nearGroundD < 130 && nearKnifeD > 300 && this._apSaveTarget !== nearGround) {
      inp.jump = true;
      this._apSaveTarget = nearGround;
    }
    // Dash-save: falling onto an obstacle with no jump left — dash through it.
    if (!ground && tk.jumps === 2 && tk.vy > 300 && nearGroundD < 110 && tk.dashCd <= 0) inp.dash = true;
    // Airborne under a knife: slam down fast to get under the blade — but
    // only when the landing zone is clear of ground obstacles.
    if (!ground && nearKnifeD < 280 && nearGroundD > 300) inp.down = true;
    if (nearGround && nearGround.kind === 'dog' && nearGroundD < 320 && tk.dashCd <= 0) inp.dash = true;
    // No horizontal drift: chasing pickups sideways walks the turkey into
    // obstacles it would otherwise clear. The jump arc collects them.
    return inp;
  }

  // ---- main step ------------------------------------------------------
  step(dt, input) {
    if (this.phase !== PHASE_PLAY) return 0;
    let events = 0;
    this.t += dt;
    this.sinceHit += dt;
    const tk = this.turkey;

    // Speed ramps with distance; boost adds 35%.
    const ramp = Math.min(1, this.distance / WIN_DISTANCE);
    this.speed = this.diff.speed0 + (this.diff.speedMax - this.diff.speed0) * ramp;
    const boostMul = tk.boost > 0 ? 1.35 : 1;
    const vx = this.speed * boostMul;
    this.px += vx * dt;
    this.distance = this.px / PX_PER_M;
    this.score = Math.floor(this.distance * 10) + this.corn * 25 + this.acorn * 15 + this.pumpkin * 50 + this.zoneBonusPaid;

    // Zone changes every 300 m, with a bonus and a toast.
    const z = zoneAt(this.distance);
    if (z !== this.zone) {
      this.zone = z;
      this.zoneBonusPaid += 150;
      events |= EVENT_ZONE;
      this.toast(`ZONA BARU: ${z.name}!  +150`);
    }

    // Horizontal drift, kept on screen.
    if (input.left) tk.x -= 260 * dt;
    if (input.right) tk.x += 260 * dt;
    tk.x = Math.max(90, Math.min(430, tk.x));

    // Jump / double jump, dash.
    const ground = tk.y >= GROUND_Y - TURKEY_H - 1;
    if (ground) tk.jumps = 0;
    if (input.jump && (ground || tk.jumps < 2)) {
      tk.vy = -JUMP_V;
      tk.jumps += 1;
      tk.y -= 1;
    }
    if (input.dash && tk.dashCd <= 0 && tk.dash <= 0) {
      tk.dash = DASH_TIME;
      tk.dashCd = DASH_COOLDOWN;
    }
    tk.vy += GRAVITY * dt;
    // Slam down: holding Down/S in the air drops the turkey fast — the escape
    // from a carving knife arriving mid-jump.
    if (input.down && !ground) tk.vy += 4200 * dt;
    tk.y += tk.vy * dt;
    if (tk.y >= GROUND_Y - TURKEY_H) { tk.y = GROUND_Y - TURKEY_H; tk.vy = 0; }
    tk.runPhase += dt * (ground ? 11 : 4);
    tk.dash = Math.max(0, tk.dash - dt);
    tk.dashCd = Math.max(0, tk.dashCd - dt);
    tk.invuln = Math.max(0, tk.invuln - dt);
    tk.shield = Math.max(0, tk.shield - dt);
    tk.boost = Math.max(0, tk.boost - dt);
    this.flash = Math.max(0, this.flash - dt * 3);
    this.shake = Math.max(0, this.shake - dt * 6);

    // Farmer gap: recovers slowly when safe, shrinks on every hit.
    if (this.sinceHit > 3) this.gap = Math.min(100, this.gap + this.diff.recover * dt);

    // Spawn + scroll obstacles / pickups / power-ups.
    this.nextSpawn -= vx * dt;
    if (this.nextSpawn <= 0) this._spawnAhead();
    const scroll = (e) => { e.x -= vx * dt; };
    for (const o of this.obstacles) {
      scroll(o);
      if (o.chaser) o.x -= 55 * dt; // the guard dog gains on you
    }
    for (const p of this.pickups) scroll(p);
    for (const p of this.powers) scroll(p);
    this.obstacles = this.obstacles.filter((o) => o.x > -220);
    this.pickups = this.pickups.filter((p) => p.x > -80);
    this.powers = this.powers.filter((p) => p.x > -80);

    // Pickups.
    const tBox = { x: tk.x, y: tk.y, w: TURKEY_W, h: TURKEY_H };
    for (const p of this.pickups) {
      if (p.taken) continue;
      const def = PICKUPS[p.kind];
      if (overlap(tBox, { x: p.x - def.r, y: p.y - def.r, w: def.r * 2, h: def.r * 2 })) {
        p.taken = true;
        if (p.kind === 'corn') this.corn += 1;
        else if (p.kind === 'acorn') this.acorn += 1;
        else this.pumpkin += 1;
        this.gap = Math.min(100, this.gap + def.gap);
        events |= EVENT_PICKUP;
        this._burst(p.x, p.y, '#f2c230');
      }
    }
    this.pickups = this.pickups.filter((p) => !p.taken);
    for (const p of this.powers) {
      if (p.taken) continue;
      if (overlap(tBox, { x: p.x - 22, y: p.y - 22, w: 44, h: 44 })) {
        p.taken = true;
        if (p.kind === 'shield') tk.shield = POWERUPS.shield.secs;
        else tk.boost = POWERUPS.boost.secs;
        this.toast(POWERUPS[p.kind].label + '!');
        events |= EVENT_POWER;
        this._burst(p.x, p.y, '#7fd4ff');
      }
    }
    this.powers = this.powers.filter((p) => !p.taken);

    // Obstacle hits.
    for (const o of this.obstacles) {
      if (o.passed) continue;
      // Forgiving hitbox: inset 14 px sideways; the top inset is per kind —
      // a jump that visually clears the obstacle must clear it in the rules.
      const iy = { oven: 24, fence: 14, hay: 12, net: 12, knife: 6, dog: 10 }[o.kind] ?? 10;
      const box = { x: o.x + 14, y: o.y + iy, w: o.w - 28, h: o.h - 2 * iy };
      if (overlap(tBox, box)) {
        o.passed = true;
        if (tk.invuln > 0 || tk.dash > 0) {
          this._burst(o.x + o.w / 2, o.y, '#ffffff');
          continue; // dashed / shielded through it
        }
        if (tk.shield > 0) {
          tk.shield = 0;
          tk.invuln = 1.2;
          this.toast('Perisai bulu pecah — lari!');
          this._burst(o.x + o.w / 2, o.y, '#7fd4ff');
          events |= EVENT_HIT;
          continue;
        }
        this.lives -= 1;
        this.gap -= this.diff.gapHit;
        this.sinceHit = 0;
        tk.invuln = 1.4;
        this.flash = 1;
        this.shake = 1;
        this._burst(tk.x + TURKEY_W / 2, tk.y + 30, '#d9382b');
        events |= EVENT_HIT;
        if (this.lives <= 0 || this.gap <= 0) {
          this.phase = PHASE_CAUGHT;
          this.saveBest();
          events |= EVENT_DONE;
          return events;
        }
      } else if (o.x + o.w < tk.x && !o.counted) {
        o.counted = true; // cleared cleanly, no points — distance pays
      }
    }

    // Win: 1000 m escaped.
    if (this.distance >= WIN_DISTANCE) {
      this.phase = PHASE_ESCAPED;
      this.saveBest();
      events |= EVENT_DONE;
      return events;
    }

    // Particles.
    for (const pt of this.particles) {
      pt.x -= vx * dt * 0.4;
      pt.y += pt.vy * dt;
      pt.vy += 300 * dt;
      pt.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    return events;
  }

  _burst(x, y, color) {
    for (let i = 0; i < 10; i += 1) {
      this.particles.push({
        x, y, color,
        vx: (this.rng() - 0.5) * 160, vy: -this.rng() * 160,
        life: 0.5 + this.rng() * 0.3, r: 2 + this.rng() * 3,
      });
    }
  }

  // Snapshot for the HUD / dossier self-check.
  summary() {
    return {
      phase: this.phase,
      distance: Math.floor(this.distance),
      score: this.score,
      lives: this.lives,
      gap: Math.round(this.gap),
      corn: this.corn, acorn: this.acorn, pumpkin: this.pumpkin,
      zone: this.zone.name, best: this.best,
      diff: this.diffKey,
      expectedScore: Math.floor(this.distance * 10) + this.corn * 25 + this.acorn * 15 + this.pumpkin * 50 + this.zoneBonusPaid,
    };
  }
}

function W_SPAWN_X() {
  return 1280 + 80;
}

export function overlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
