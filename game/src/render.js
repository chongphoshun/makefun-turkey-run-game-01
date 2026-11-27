// Gobble Dash renderer: every pixel is canvas vector art, no images.
// Screens: title / play / paused / caught / escaped. Buttons are drawn here
// and their hit rects are published in `render.buttons` for the click router.
import { W, H, GROUND_Y, WIN_DISTANCE, PALETTE } from './config.js';
import { PHASE_TITLE, PHASE_PLAY, PHASE_PAUSED, PHASE_CAUGHT, PHASE_ESCAPED } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

export class Render {
  constructor(canvas) {
    this.ctx = canvas.getContext('2d');
    this.buttons = [];
    this.clouds = [
      { x: 120, y: 90, s: 1.0, v: 12 }, { x: 480, y: 60, s: 0.7, v: 9 },
      { x: 820, y: 110, s: 1.2, v: 14 }, { x: 1080, y: 70, s: 0.8, v: 10 },
    ];
  }

  draw(world, screen, summary) {
    const ctx = this.ctx;
    this.buttons = [];
    ctx.save();
    if (world.shake > 0) {
      const s = world.shake * 7;
      ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    }
    this._sky(world);
    this._scenery(world);
    this._ground(world);
    this._pickups(world);
    this._powers(world);
    this._obstacles(world);
    this._particles(world);
    this._farmer(world);
    this._turkey(world);
    ctx.restore();
    if (screen === SCREEN_TITLE) this._title(world, summary);
    else if (screen === SCREEN_PLAY) this._hud(world, summary);
    else if (screen === SCREEN_OVER) this._over(world, summary);
    if (world.phase === PHASE_PAUSED) this._pause(world);
    if (world.flash > 0) {
      ctx.fillStyle = `rgba(217,56,43,${world.flash * 0.28})`;
      ctx.fillRect(0, 0, W, H);
    }
    return this.buttons;
  }

  // ---- backdrop -------------------------------------------------------
  _sky(world) {
    const ctx = this.ctx;
    const z = world.zone;
    const g = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    g.addColorStop(0, z.sky[0]);
    g.addColorStop(1, z.sky[1]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, GROUND_Y + 2);
    // Sun with rays.
    ctx.fillStyle = '#fff3b0';
    ellipse(ctx, 1120, 96, 46, 46);
    ctx.strokeStyle = 'rgba(255,243,176,0.8)';
    ctx.lineWidth = 5;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 + world.t * 0.05;
      ctx.beginPath();
      ctx.moveTo(1120 + Math.cos(a) * 56, 96 + Math.sin(a) * 56);
      ctx.lineTo(1120 + Math.cos(a) * 72, 96 + Math.sin(a) * 72);
      ctx.stroke();
    }
    // Drifting clouds.
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    for (const c of this.clouds) {
      const x = ((c.x + world.t * c.v) % (W + 240)) - 120;
      ellipse(ctx, x, c.y, 52 * c.s, 20 * c.s);
      ellipse(ctx, x + 34 * c.s, c.y + 6, 40 * c.s, 16 * c.s);
      ellipse(ctx, x - 36 * c.s, c.y + 7, 36 * c.s, 14 * c.s);
    }
  }

  _scenery(world) {
    const ctx = this.ctx;
    const z = world.zone;
    const off = world.px;
    // Far hills.
    ctx.fillStyle = z.name === 'HUTAN & SUNGAI' ? '#6fae7d' : '#a8c686';
    for (let i = 0; i < 5; i += 1) {
      const x = ((i * 340 - off * 0.25) % (W + 340) + W + 340) % (W + 340) - 170;
      ctx.beginPath();
      ctx.moveTo(x - 190, GROUND_Y);
      ctx.quadraticCurveTo(x, GROUND_Y - 150, x + 190, GROUND_Y);
      ctx.closePath();
      ctx.fill();
    }
    if (z.name === 'HALAMAN KANDANG') {
      // Red barn + fence posts scrolling by.
      const bx = ((900 - off * 0.5) % (W + 500) + W + 500) % (W + 500) - 250;
      ctx.fillStyle = '#b03a2e';
      ctx.fillRect(bx, GROUND_Y - 150, 170, 150);
      ctx.fillStyle = '#7e2a20';
      ctx.beginPath();
      ctx.moveTo(bx - 14, GROUND_Y - 150);
      ctx.lineTo(bx + 85, GROUND_Y - 210);
      ctx.lineTo(bx + 184, GROUND_Y - 150);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f5e6c8';
      ctx.fillRect(bx + 62, GROUND_Y - 84, 46, 84);
      ctx.strokeStyle = '#7e2a20';
      ctx.lineWidth = 4;
      ctx.strokeRect(bx + 62, GROUND_Y - 84, 46, 84);
    } else if (z.name === 'LADANG JAGUNG') {
      // Corn stalks in rows.
      ctx.strokeStyle = '#c98f1f';
      ctx.lineWidth = 5;
      for (let i = 0; i < 14; i += 1) {
        const x = ((i * 110 - off * 0.6) % (W + 220) + W + 220) % (W + 220) - 110;
        const hgt = 120 + (i % 3) * 26;
        ctx.beginPath();
        ctx.moveTo(x, GROUND_Y);
        ctx.lineTo(x + 8, GROUND_Y - hgt);
        ctx.stroke();
        ctx.fillStyle = '#f2c230';
        ellipse(ctx, x + 12, GROUND_Y - hgt + 26, 10, 20);
      }
    } else {
      // Forest pines + a river band.
      for (let i = 0; i < 8; i += 1) {
        const x = ((i * 190 - off * 0.55) % (W + 380) + W + 380) % (W + 380) - 190;
        ctx.fillStyle = '#2f6b3a';
        ctx.beginPath();
        ctx.moveTo(x, GROUND_Y - 190);
        ctx.lineTo(x - 42, GROUND_Y - 90);
        ctx.lineTo(x + 42, GROUND_Y - 90);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#6b421e';
        ctx.fillRect(x - 8, GROUND_Y - 92, 16, 92);
      }
      ctx.fillStyle = '#7ec8e8';
      ctx.fillRect(0, GROUND_Y + 62, W, 26);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      for (let i = 0; i < 6; i += 1) {
        const x = ((i * 260 - off * 0.8) % (W + 260) + W + 260) % (W + 260) - 130;
        ctx.fillRect(x, GROUND_Y + 70, 70, 4);
      }
    }
  }

  _ground(world) {
    const ctx = this.ctx;
    const z = world.zone;
    ctx.fillStyle = z.ground;
    ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
    ctx.fillStyle = z.grass;
    ctx.fillRect(0, GROUND_Y, W, 14);
    // Dirt dashes scrolling with the world.
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    for (let i = 0; i < 22; i += 1) {
      const x = ((i * 97 - world.px) % (W + 100) + W + 100) % (W + 100) - 50;
      ctx.fillRect(x, GROUND_Y + 34 + (i % 4) * 16, 46, 6);
    }
    // Autumn leaves drifting.
    ctx.fillStyle = '#d97b2b';
    for (let i = 0; i < 7; i += 1) {
      const x = ((i * 211 - world.px * 0.7 + world.t * 30) % (W + 60) + W + 60) % (W + 60) - 30;
      const y = 120 + ((i * 83) % 380) + Math.sin(world.t * 2 + i) * 12;
      ellipse(ctx, x, y, 7, 4);
    }
  }

  // ---- entities -------------------------------------------------------
  _pickups(world) {
    const ctx = this.ctx;
    for (const p of world.pickups) {
      const bob = Math.sin(world.t * 4 + p.x * 0.01) * 4;
      if (p.kind === 'corn') {
        ctx.fillStyle = '#f2c230';
        ellipse(ctx, p.x, p.y + bob, 13, 19);
        ctx.fillStyle = '#7fae4c';
        ctx.beginPath();
        ctx.moveTo(p.x - 13, p.y + bob + 6);
        ctx.lineTo(p.x, p.y + bob + 26);
        ctx.lineTo(p.x + 13, p.y + bob + 6);
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === 'acorn') {
        ctx.fillStyle = '#8a5a2b';
        ellipse(ctx, p.x, p.y + bob + 6, 11, 12);
        ctx.fillStyle = '#5d3a17';
        ctx.beginPath();
        ctx.arc(p.x, p.y + bob - 2, 11, Math.PI, 0);
        ctx.fill();
      } else {
        ctx.fillStyle = '#e8722a';
        ellipse(ctx, p.x, p.y + bob, 17, 14);
        ctx.fillStyle = '#4e8f5a';
        ctx.fillRect(p.x - 2, p.y + bob - 18, 4, 8);
      }
    }
  }

  _powers(world) {
    const ctx = this.ctx;
    for (const p of world.powers) {
      const pulse = 1 + Math.sin(world.t * 6) * 0.12;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = p.kind === 'shield' ? '#7fd4ff' : '#ffb347';
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#12303f';
      ctx.font = 'bold 22px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.kind === 'shield' ? 'S' : 'B', 0, 1);
      ctx.restore();
    }
  }

  _obstacles(world) {
    const ctx = this.ctx;
    for (const o of world.obstacles) {
      if (o.kind === 'oven') {
        ctx.fillStyle = '#22242a';
        rr(ctx, o.x, o.y, o.w, o.h, 8);
        ctx.fill();
        ctx.fillStyle = '#ff7a1a';
        rr(ctx, o.x + 12, o.y + 34, o.w - 24, o.h - 48, 6);
        ctx.fill();
        ctx.fillStyle = '#ffd23e';
        const fl = 8 + Math.sin(world.t * 9 + o.seed * 20) * 5;
        ctx.beginPath();
        ctx.moveTo(o.x + 22, o.y + o.h - 16);
        ctx.quadraticCurveTo(o.x + o.w / 2, o.y + o.h - 16 - fl * 2, o.x + o.w - 22, o.y + o.h - 16);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#3a3d46';
        ctx.fillRect(o.x + o.w - 26, o.y - 26, 18, 30);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 15px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('HOT!', o.x + o.w / 2, o.y + 26);
      } else if (o.kind === 'knife') {
        const bob = Math.sin(world.t * 3 + o.seed * 9) * 8;
        ctx.save();
        ctx.translate(o.x + o.w / 2, o.y + bob + o.h / 2);
        ctx.rotate(-0.22 + Math.sin(world.t * 2 + o.seed * 7) * 0.06);
        ctx.fillStyle = '#dfe6ee';
        ctx.beginPath();
        ctx.moveTo(-52, -8);
        ctx.lineTo(28, -14);
        ctx.lineTo(52, 0);
        ctx.lineTo(28, 12);
        ctx.lineTo(-52, 8);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#9aa7b5';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#6b421e';
        rr(ctx, -78, -9, 30, 18, 6);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-40, -6);
        ctx.lineTo(10, -10);
        ctx.stroke();
        ctx.restore();
      } else if (o.kind === 'fence') {
        ctx.fillStyle = '#8a6b45';
        for (let i = 0; i < 3; i += 1) ctx.fillRect(o.x + 8 + i * 22, o.y, 12, o.h);
        ctx.fillStyle = '#a8845c';
        ctx.fillRect(o.x, o.y + 12, o.w, 10);
        ctx.fillRect(o.x, o.y + o.h - 24, o.w, 10);
      } else if (o.kind === 'hay') {
        ctx.fillStyle = '#e0a92e';
        ellipse(ctx, o.x + o.w / 2, o.y + o.h - 16, o.w / 2, o.h - 16);
        ctx.strokeStyle = '#b57e35';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(o.x + o.w / 2, o.y + o.h - 16, o.w / 2 - 12, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      } else if (o.kind === 'net') {
        ctx.strokeStyle = '#2f7d4f';
        ctx.lineWidth = 4;
        ctx.strokeRect(o.x, o.y, o.w, o.h);
        ctx.lineWidth = 2;
        for (let i = -2; i < 6; i += 1) {
          ctx.beginPath();
          ctx.moveTo(o.x + i * 22, o.y);
          ctx.lineTo(o.x + i * 22 + o.h, o.y + o.h);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(o.x + i * 22 + o.h, o.y);
          ctx.lineTo(o.x + i * 22, o.y + o.h);
          ctx.stroke();
        }
      } else if (o.kind === 'dog') {
        const wag = Math.sin(world.t * 10 + o.seed * 5) * 0.5;
        ctx.fillStyle = '#7a4a21';
        ellipse(ctx, o.x + 46, o.y + 34, 42, 24);
        ellipse(ctx, o.x + 82, o.y + 16, 18, 16);
        ctx.fillStyle = '#5d3a17';
        ctx.beginPath();
        ctx.moveTo(o.x + 72, o.y + 4);
        ctx.lineTo(o.x + 66, o.y - 12);
        ctx.lineTo(o.x + 80, o.y - 2);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#7a4a21';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(o.x + 6, o.y + 26);
        ctx.quadraticCurveTo(o.x - 12, o.y + 6 + wag * 10, o.x - 4, o.y - 2);
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ellipse(ctx, o.x + 88, o.y + 12, 4, 4);
        ctx.fillStyle = '#111';
        ellipse(ctx, o.x + 89, o.y + 12, 2, 2);
      }
    }
  }

  _particles(world) {
    const ctx = this.ctx;
    for (const p of world.particles) {
      ctx.globalAlpha = Math.max(0, p.life * 2);
      ctx.fillStyle = p.color;
      ellipse(ctx, p.x, p.y, p.r, p.r);
    }
    ctx.globalAlpha = 1;
  }

  _farmer(world) {
    const ctx = this.ctx;
    const tk = world.turkey;
    // Farmer closes in as the gap shrinks: gap 100 = far left, 0 = on the turkey.
    // Clamped on-screen so the farmer and his label are never half cut off.
    const fx = Math.max(58, tk.x - 46 - world.gap * 1.55);
    const fy = GROUND_Y - 108;
    const leg = Math.sin(world.t * 11) * 14;
    ctx.save();
    ctx.translate(fx, fy);
    // Legs.
    ctx.strokeStyle = PALETTE.farmerPants;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(0, 62);
    ctx.lineTo(-12 + leg, 106);
    ctx.moveTo(0, 62);
    ctx.lineTo(12 - leg, 106);
    ctx.stroke();
    // Body.
    ctx.fillStyle = PALETTE.farmerShirt;
    rr(ctx, -24, 8, 48, 58, 10);
    ctx.fill();
    // Arm + pitchfork reaching forward.
    ctx.strokeStyle = '#8a6b45';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(18, 22);
    ctx.lineTo(58, -18);
    ctx.stroke();
    ctx.strokeStyle = '#c8ccd4';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(58, -18);
    ctx.lineTo(70, -34);
    ctx.moveTo(58, -18);
    ctx.lineTo(64, -36);
    ctx.moveTo(58, -18);
    ctx.lineTo(74, -30);
    ctx.stroke();
    // Head + straw hat.
    ctx.fillStyle = PALETTE.farmerSkin;
    ellipse(ctx, 0, -6, 17, 17);
    ctx.fillStyle = PALETTE.farmerHat;
    ellipse(ctx, 0, -18, 26, 7);
    rr(ctx, -13, -34, 26, 16, 4);
    ctx.fill();
    ctx.fillStyle = '#111';
    ellipse(ctx, 8, -8, 2.5, 2.5);
    ctx.restore();
    // Gap label above the farmer.
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(ctx, fx - 44, fy - 62, 92, 22, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PETANI!', fx + 2, fy - 46);
  }

  _turkey(world) {
    const ctx = this.ctx;
    const tk = world.turkey;
    const blink = tk.invuln > 0 && Math.floor(world.t * 12) % 2 === 0;
    if (blink) ctx.globalAlpha = 0.35;
    const legSwing = Math.sin(tk.runPhase) * 16;
    const air = tk.y < GROUND_Y - 92 - 2;
    ctx.save();
    ctx.translate(tk.x + 37, tk.y + 46);
    // Legs.
    ctx.strokeStyle = '#e07b39';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-8, 34);
    ctx.lineTo(-8 + (air ? 10 : legSwing), 48);
    ctx.moveTo(8, 34);
    ctx.lineTo(8 + (air ? -6 : -legSwing), 48);
    ctx.stroke();
    // Tail fan.
    ctx.fillStyle = PALETTE.feather;
    for (let i = -2; i <= 2; i += 1) {
      ctx.save();
      ctx.rotate(i * 0.42);
      ellipse(ctx, -34, -6, 9, 30);
      ctx.restore();
    }
    // Body.
    ctx.fillStyle = PALETTE.turkeyBody;
    ellipse(ctx, 0, 0, 36, 34);
    ctx.fillStyle = PALETTE.turkeyBelly;
    ellipse(ctx, 12, 12, 20, 18);
    // Wing.
    ctx.fillStyle = PALETTE.turkeyDark;
    ctx.save();
    ctx.rotate(air ? -0.9 : -0.25 + Math.sin(tk.runPhase) * 0.12);
    ellipse(ctx, -6, 2, 22, 13);
    ctx.restore();
    // Head.
    ctx.fillStyle = PALETTE.turkeyBody;
    ellipse(ctx, 26, -34, 15, 15);
    ctx.fillStyle = PALETTE.beak;
    ctx.beginPath();
    ctx.moveTo(38, -38);
    ctx.lineTo(54, -32);
    ctx.lineTo(38, -28);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.wattle;
    ellipse(ctx, 36, -24, 5, 8);
    ctx.fillStyle = '#fff';
    ellipse(ctx, 30, -38, 4, 4);
    ctx.fillStyle = '#111';
    ellipse(ctx, 31, -38, 2, 2);
    // Shield ring.
    if (tk.shield > 0) {
      ctx.strokeStyle = 'rgba(127,212,255,0.9)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 56, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Dash streak.
    if (tk.dash > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.moveTo(-40 - i * 12, -20 + i * 16);
        ctx.lineTo(-70 - i * 12, -20 + i * 16);
        ctx.stroke();
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  // ---- HUD + screens --------------------------------------------------
  _button(x, y, w, h, label, opts = {}) {
    const ctx = this.ctx;
    const hover = opts.hover;
    ctx.fillStyle = opts.color || '#c0392b';
    if (hover) ctx.fillStyle = opts.hoverColor || '#e74c3c';
    rr(ctx, x, y, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${opts.font || 22}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2 + 1);
    this.buttons.push({ name: opts.name || label, x, y, w, h });
  }

  _hud(world, s) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(20,16,10,0.72)';
    rr(ctx, 14, 12, 1252, 64, 12);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(`SKOR ${s.score}`, 30, 34);
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(`JARAK ${s.distance} m / ${WIN_DISTANCE} m`, 30, 60);
    // Progress bar to freedom.
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    rr(ctx, 330, 30, 300, 16, 8);
    ctx.fill();
    ctx.fillStyle = '#7fd4ff';
    rr(ctx, 330, 30, 300 * Math.min(1, s.distance / WIN_DISTANCE), 16, 8);
    ctx.fill();
    // Hearts.
    ctx.fillStyle = '#ff6b81';
    for (let i = 0; i < 3; i += 1) {
      ctx.font = '30px sans-serif';
      ctx.fillText(i < s.lives ? '♥' : '♡', 660 + i * 36, 44);
    }
    ctx.fillStyle = i0(s.lives);
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(`${s.zone}`, 780, 34);
    ctx.fillStyle = '#ffd23e';
    ctx.fillText(`JAGUNG ${s.corn}  ·  EK ${s.acorn}  ·  LABU ${s.pumpkin}`, 780, 60);
    // Farmer gap bar.
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('PETANI', 1010, 26);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    rr(ctx, 1010, 36, 130, 14, 7);
    ctx.fill();
    ctx.fillStyle = s.gap > 50 ? '#58d68d' : s.gap > 25 ? '#f2c230' : '#e74c3c';
    rr(ctx, 1010, 36, 130 * (s.gap / 100), 14, 7);
    ctx.fill();
    // Pause + mute buttons.
    this._button(1160, 22, 44, 44, 'II', { name: 'pause', font: 20, color: '#3a5a8c' });
    this._button(1210, 22, 44, 44, s.muted ? '✕' : '♪', { name: 'mute', font: 20, color: '#3a5a8c' });
    // Toast.
    if (world.message && world.t < world.message.until) {
      ctx.fillStyle = 'rgba(20,16,10,0.78)';
      const tw = ctx.measureText(world.message.text).width + 36;
      rr(ctx, (W - tw) / 2, 92, tw, 40, 12);
      ctx.fill();
      ctx.fillStyle = '#ffe9a8';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(world.message.text, W / 2, 113);
    }
    // Controls hint, bottom.
    ctx.fillStyle = 'rgba(20,16,10,0.55)';
    rr(ctx, 14, H - 40, 560, 28, 10);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '16px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('↑ / Spasi lompat (2x) · ↓ banting ke bawah · Shift dash · P jeda · M suara', 26, H - 25);
    ctx.textAlign = 'right';
    ctx.fillText(`TERBAIK ${s.best} m`, W - 20, H - 25);
  }

  _title(world, s) {
    const ctx = this.ctx;
    // Dim the live scene a touch, keep the turkey visible.
    ctx.fillStyle = 'rgba(30,18,8,0.45)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff3b0';
    ctx.font = 'bold 84px sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 12;
    ctx.fillText('GOBBLE DASH', W / 2, 150);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('Thanksgiving Escape — kabur dari meja makan!', W / 2, 196);
    ctx.font = '20px sans-serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText('Petani mengejarmu. Lompat oven & pagar, tunduk di bawah pisau ukir,', W / 2, 232);
    ctx.fillText('kumpulkan jagung — dan lolos 1000 m sebelum tertangkap.', W / 2, 258);
    // Difficulty pills.
    const diffs = [['santai', 'SANTAI'], ['normal', 'NORMAL'], ['gila', 'GILA']];
    diffs.forEach(([key, label], i) => {
      const x = W / 2 - 300 + i * 210;
      const active = world.diffKey === key;
      this._button(x, 300, 190, 52, label, {
        name: `diff-${key}`, color: active ? '#e67e22' : '#5a5148',
        hoverColor: '#e67e22', font: 22,
      });
    });
    this._button(W / 2 - 140, 380, 280, 72, '▶  MULAI LARI', { name: 'start', color: '#27ae60', hoverColor: '#2ecc71', font: 28 });
    ctx.fillStyle = '#fff';
    ctx.font = '20px sans-serif';
    ctx.fillText(`Jarak terbaikmu: ${s.best} m   ·   Lolos = 1000 m   ·   3 nyawa`, W / 2, 490);
    ctx.font = '18px sans-serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText('Keyboard: ↑ / W / Spasi lompat · Shift dash · P jeda · M suara · R ulang      Mouse: klik semua tombol', W / 2, 524);
    ctx.fillText('Perisai bulu menahan 1 hit · Boost lari +35% · Jagung menjauhkan petani', W / 2, 550);
    this._button(W - 120, H - 64, 100, 44, s.muted ? 'SUARA ✕' : 'SUARA ♪', { name: 'mute', font: 16, color: '#3a5a8c' });
  }

  _pause(world) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(20,16,10,0.6)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 56px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('JEDA', W / 2, 260);
    ctx.font = '22px sans-serif';
    ctx.fillText('Istirahat sebentar — petani juga capek.', W / 2, 300);
    this._button(W / 2 - 220, 340, 200, 60, 'LANJUTKAN', { name: 'resume', color: '#27ae60', font: 22 });
    this._button(W / 2 + 20, 340, 200, 60, 'ULANG', { name: 'restart', color: '#c0392b', font: 22 });
  }

  _over(world, s) {
    const ctx = this.ctx;
    const caught = world.phase === PHASE_CAUGHT;
    ctx.fillStyle = caught ? 'rgba(60,8,4,0.72)' : 'rgba(8,48,20,0.72)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = caught ? '#ffb3a7' : '#b8f5c8';
    ctx.font = 'bold 72px sans-serif';
    ctx.fillText(caught ? 'TERTANGKAP!' : 'LOLOS!', W / 2, 190);
    ctx.fillStyle = '#fff';
    ctx.font = '26px sans-serif';
    ctx.fillText(
      caught ? 'Petani berhasil menangkapmu... tahun depan coba lagi.' : 'Kamu kabur dari meja Thanksgiving! Merdeka!',
      W / 2, 238,
    );
    // Stats box.
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    rr(ctx, W / 2 - 260, 270, 520, 150, 14);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(`SKOR ${s.score}    ·    JARAK ${s.distance} m`, W / 2, 310);
    ctx.font = '22px sans-serif';
    ctx.fillText(`Jagung ${s.corn}  ·  Biji ek ${s.acorn}  ·  Labu ${s.pumpkin}  ·  Zona ${s.zone}`, W / 2, 350);
    ctx.fillText(`Jarak terbaik: ${s.best} m`, W / 2, 388);
    this._button(W / 2 - 230, 450, 220, 64, '↻  MAIN LAGI', { name: 'again', color: '#27ae60', hoverColor: '#2ecc71', font: 24 });
    this._button(W / 2 + 10, 450, 220, 64, 'MENU', { name: 'menu', color: '#3a5a8c', font: 24 });
  }
}

function i0(lives) {
  return lives > 1 ? '#fff' : '#ff9d9d';
}
