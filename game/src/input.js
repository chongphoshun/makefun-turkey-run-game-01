// Keyboard + mouse input. Keys are edge-triggered through `pressed`,
// held state lives in `down`; clicks are routed to named screen buttons.
export class Input {
  constructor(canvas, onButton) {
    this.down = new Set();
    this.pressed = new Set();
    this.onButton = onButton; // (name, x, y) => void
    this.mouse = { x: 0, y: 0 };
    this._keys = new Map([
      ['ArrowLeft', 'left'], ['KeyA', 'left'],
      ['ArrowRight', 'right'], ['KeyD', 'right'],
      ['ArrowUp', 'jump'], ['KeyW', 'jump'], ['Space', 'jump'],
      ['ArrowDown', 'down'], ['KeyS', 'down'],
      ['ShiftLeft', 'dash'], ['ShiftRight', 'dash'], ['KeyX', 'dash'],
      ['KeyP', 'pause'], ['KeyM', 'mute'], ['KeyR', 'restart'],
      ['Enter', 'confirm'],
      ['Digit1', 'diff1'], ['Digit2', 'diff2'], ['Digit3', 'diff3'],
    ]);
    this._onKeyDown = (e) => {
      const name = this._keys.get(e.code);
      if (!name) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(name);
      this.down.add(name);
    };
    this._onKeyUp = (e) => {
      const name = this._keys.get(e.code);
      if (name) this.down.delete(name);
    };
    this._onMouse = (e) => {
      const r = canvas.getBoundingClientRect();
      const x = (e.clientX - r.left) * (canvas.width / r.width);
      const y = (e.clientY - r.top) * (canvas.height / r.height);
      this.mouse = { x, y };
      if (e.type === 'click' && this.onButton) this.onButton(null, x, y);
    };
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    canvas.addEventListener('click', this._onMouse);
    canvas.addEventListener('mousemove', this._onMouse);
  }

  // Consume the edge-triggered set once per frame.
  takePressed() {
    const p = this.pressed;
    this.pressed = new Set();
    return p;
  }

  destroy() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
  }
}
