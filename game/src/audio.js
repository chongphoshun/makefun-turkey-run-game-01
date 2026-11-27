// WebAudio sounds, synthesised in code — no audio files, no network.
// Every effect is a short oscillator/noise burst; mute persists in localStorage.
export class Sfx {
  constructor() {
    this.muted = localStorage.getItem('gobble-muted') === '1';
    this.ctx = null;
  }

  _ac() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    localStorage.setItem('gobble-muted', this.muted ? '1' : '0');
    return this.muted;
  }

  _tone(freq0, freq1, dur, type = 'sine', vol = 0.16) {
    if (this.muted) return;
    const ac = this._ac();
    if (!ac) return;
    const t = ac.currentTime;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, freq1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(ac.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  _noise(dur, vol = 0.12, low = 800) {
    if (this.muted) return;
    const ac = this._ac();
    if (!ac) return;
    const t = ac.currentTime;
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const f = ac.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = low;
    const g = ac.createGain();
    g.gain.value = vol;
    src.connect(f).connect(g).connect(ac.destination);
    src.start(t);
  }

  jump() { this._tone(280, 560, 0.14, 'square', 0.08); }
  dash() { this._noise(0.18, 0.10, 2400); }
  coin() { this._tone(880, 880, 0.07, 'sine', 0.12); this._tone(1320, 1320, 0.10, 'sine', 0.10); }
  power() { this._tone(523, 1046, 0.22, 'triangle', 0.14); }
  hit() { this._tone(180, 60, 0.28, 'sawtooth', 0.18); this._noise(0.2, 0.14, 500); }
  caught() { this._tone(392, 370, 0.22, 'triangle', 0.14); this._tone(370, 349, 0.22, 'triangle', 0.14); this._tone(349, 311, 0.4, 'triangle', 0.14); }
  gobble() {
    // Three quick low gobbles: the turkey's war cry.
    [0, 0.14, 0.28].forEach((d, i) => {
      setTimeout(() => this._tone(220 - i * 20, 130, 0.12, 'square', 0.12), d * 1000);
    });
  }
  win() {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this._tone(f, f, 0.18, 'triangle', 0.13), i * 130));
  }
}
