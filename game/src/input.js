// Keyboard and mouse. WASD / arrows walk (the most recent direction wins,
// so corners turn cleanly), Shift sprints, Space chalks, C pulses the
// compass, and clicking a corridor pathfinds Wren there. Menu clicks are
// reported as canvas coordinates for the HUD's buttons to claim.

import { DIRS } from './maze.js';

const KEY_DIRS = {
  ArrowUp: DIRS[0], KeyW: DIRS[0],
  ArrowRight: DIRS[1], KeyD: DIRS[1],
  ArrowDown: DIRS[2], KeyS: DIRS[2],
  ArrowLeft: DIRS[3], KeyA: DIRS[3],
};

export class Input {
  constructor(canvas, view) {
    this.canvas = canvas;
    this.view = view;
    this.held = []; // direction stack, latest last
    this.sprint = false;
    this.actions = []; // one-shot actions: chalk, compass, pause, ...
    this.clicks = []; // canvas-space click points
    this.mouse = { x: 0, y: 0 };

    window.addEventListener('keydown', (event) => {
      const dir = KEY_DIRS[event.code];
      if (dir) {
        event.preventDefault();
        if (!this.held.includes(dir)) this.held.push(dir);
        return;
      }
      if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') this.sprint = true;
      else if (event.code === 'Space') { event.preventDefault(); this.actions.push('chalk'); }
      else if (event.code === 'KeyC') this.actions.push('compass');
      else if (event.code === 'KeyP' || event.code === 'Escape') this.actions.push('pause');
      else if (event.code === 'KeyM') this.actions.push('mute');
      else if (event.code === 'KeyR') this.actions.push('restart');
      else if (event.code === 'Enter') this.actions.push('confirm');
    });
    window.addEventListener('keyup', (event) => {
      const dir = KEY_DIRS[event.code];
      if (dir) this.held = this.held.filter((d) => d !== dir);
      if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') this.sprint = false;
    });
    window.addEventListener('blur', () => {
      this.held = [];
      this.sprint = false;
    });
    canvas.addEventListener('pointermove', (event) => {
      this.mouse = this.toCanvas(event);
    });
    canvas.addEventListener('pointerdown', (event) => {
      this.clicks.push(this.toCanvas(event));
    });
  }

  /** Convert a pointer event to the canvas's fixed 1280x800 space. */
  toCanvas(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * this.view.width,
      y: ((event.clientY - rect.top) / rect.height) * this.view.height,
    };
  }

  /** The direction Wren should walk this frame, or null. */
  get dir() {
    return this.held.length > 0 ? this.held[this.held.length - 1] : null;
  }

  drainActions() {
    const out = this.actions;
    this.actions = [];
    return out;
  }

  drainClicks() {
    const out = this.clicks;
    this.clicks = [];
    return out;
  }
}
