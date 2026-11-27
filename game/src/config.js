// Gobble Dash — Thanksgiving Escape. Tuning knobs for the endless run.
// One screen, 1280x720, the turkey flees right while the farmer chases left.
export const W = 1280;
export const H = 720;
export const GROUND_Y = 612;          // top of the dirt track
export const STEP = 1 / 60;            // fixed physics step
export const WIN_DISTANCE = 1000;      // metres: reach it and the turkey escapes
export const PX_PER_M = 12;            // world px per metre of distance
export const DASH_TIME = 0.28;         // seconds of dash (invulnerable, fast)
export const DASH_COOLDOWN = 1.1;      // seconds before the next dash

export const DIFFS = {
  santai: { label: 'Santai', speed0: 300, speedMax: 520, spawnGap: [340, 520], gapHit: 26, recover: 3.0 },
  normal: { label: 'Normal', speed0: 340, speedMax: 560, spawnGap: [330, 480], gapHit: 34, recover: 2.0 },
  gila:   { label: 'Gila',   speed0: 390, speedMax: 680, spawnGap: [260, 400], gapHit: 40, recover: 1.2 },
};

// Obstacle kinds. `air` flies at head height: run under it, never jump into it.
export const OBSTACLES = {
  oven:   { w: 96,  h: 118, jump: true,  pts: 0,  label: 'OVEN PANAS' },
  fence:  { w: 74,  h: 84,  jump: true,  pts: 0,  label: 'PAGAR' },
  hay:    { w: 88,  h: 66,  jump: true,  pts: 0,  label: 'JERAMI' },
  net:    { w: 90,  h: 58,  jump: true,  pts: 0,  label: 'JARING' },
  knife:  { w: 110, h: 34,  jump: false, air: true, pts: 0, label: 'PISAU UKIR' },
  dog:    { w: 92,  h: 62,  jump: true,  pts: 0,  label: 'ANJING PENJAGA', chaser: true },
};

export const PICKUPS = {
  corn:    { r: 16, pts: 25, gap: 3, label: 'JAGUNG' },
  acorn:   { r: 12, pts: 15, gap: 2, label: 'BIJI EK' },
  pumpkin: { r: 18, pts: 50, gap: 5, label: 'LABU' },
};

export const POWERUPS = {
  shield: { label: 'PERISAI BULU', secs: 8 },
  boost:  { label: 'BOOST LARI', secs: 5 },
};

// Three zones, one every 300 m: the scenery, palette and obstacle mix change.
export const ZONES = [
  { name: 'HALAMAN KANDANG', from: 0,   sky: ['#ffd98a', '#ff9d5c'], ground: '#c98f4e', grass: '#7fae4c',
    mix: ['oven', 'fence', 'hay', 'oven', 'net'] },
  { name: 'LADANG JAGUNG',   from: 300, sky: ['#ffe9a8', '#ffb347'], ground: '#b57e35', grass: '#e0a92e',
    mix: ['knife', 'net', 'fence', 'hay', 'oven', 'net'] },
  { name: 'HUTAN & SUNGAI',  from: 600, sky: ['#cfeeff', '#8ec9ee'], ground: '#8a6b45', grass: '#4e8f5a',
    mix: ['dog', 'fence', 'dog', 'hay', 'net', 'knife'] },
];

export const PALETTE = {
  turkeyBody: '#8a5a2b', turkeyDark: '#6b421e', turkeyBelly: '#d9a066',
  feather: '#5d3a17', wattle: '#d9382b', beak: '#f2a007', farmerShirt: '#c0392b',
  farmerHat: '#e8c96a', farmerSkin: '#f0c08a', farmerPants: '#3a5a8c',
};
