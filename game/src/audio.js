// Procedural sound: every noise in the Sunken Court is synthesised with
// WebAudio — dripping water, stone footsteps, the brass key's chime, a
// warden's cold alert tone and the Dawn Gate's fanfare. No audio files.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ambientStarted = false;
  }

  /** Create the context on the first user gesture (browser autoplay rules). */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startAmbient();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  /** A low drowned-palace drone with slow random drips over it. */
  startAmbient() {
    if (this.ambientStarted || !this.ctx) return;
    this.ambientStarted = true;
    const ctx = this.ctx;
    const drone = ctx.createOscillator();
    drone.type = 'sine';
    drone.frequency.value = 55;
    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.045;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.02;
    lfo.connect(lfoGain);
    lfoGain.connect(droneGain.gain);
    drone.connect(droneGain);
    droneGain.connect(this.master);
    drone.start();
    lfo.start();
    const drip = () => {
      if (!this.muted) this.tone(900 + Math.random() * 700, 0.14, 'sine', 0.05, -500);
      this.dripTimer = setTimeout(drip, 1800 + Math.random() * 5200);
    };
    this.dripTimer = setTimeout(drip, 1200);
  }

  /** One enveloped oscillator note; `slide` bends the pitch by that many Hz. */
  tone(freq, seconds, type = 'sine', volume = 0.16, slide = 0, delay = 0) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + seconds);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  }

  /** Filtered noise burst — footsteps, bumps, crumbling stone. */
  noise(seconds, volume, filterFreq, delay = 0) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(t0);
  }

  /** Play the named game event. Names match the events state.js emits. */
  play(event) {
    if (!this.ctx || this.muted) return;
    switch (event) {
      case 'step':
        this.noise(0.07, 0.10, 700);
        break;
      case 'bump':
        this.noise(0.09, 0.16, 300);
        this.tone(90, 0.1, 'sine', 0.12, -30);
        break;
      case 'click':
        this.tone(660, 0.06, 'triangle', 0.08);
        break;
      case 'chalk':
        this.noise(0.16, 0.08, 3200);
        break;
      case 'compass':
        this.tone(1180, 0.35, 'sine', 0.10, 420);
        this.tone(1770, 0.3, 'sine', 0.05, 300, 0.06);
        break;
      case 'key':
        this.tone(1318, 0.22, 'triangle', 0.16);
        this.tone(1760, 0.34, 'triangle', 0.16, 0, 0.09);
        break;
      case 'door':
        this.noise(0.5, 0.14, 240);
        this.tone(196, 0.5, 'sawtooth', 0.05, -60);
        this.tone(784, 0.3, 'triangle', 0.10, 0, 0.28);
        break;
      case 'locked':
        this.tone(220, 0.14, 'square', 0.06, -40);
        this.tone(220, 0.14, 'square', 0.06, -40, 0.16);
        break;
      case 'oil':
        this.tone(523, 0.18, 'sine', 0.12, 180);
        this.tone(784, 0.24, 'sine', 0.10, 120, 0.1);
        break;
      case 'crumble':
        this.noise(0.45, 0.2, 420);
        this.noise(0.3, 0.12, 900, 0.08);
        break;
      case 'caught':
        this.tone(1108, 0.5, 'sawtooth', 0.10, -700);
        this.tone(554, 0.7, 'sawtooth', 0.08, -300, 0.08);
        break;
      case 'dark':
        this.tone(392, 0.9, 'sine', 0.12, -260);
        break;
      case 'gate': {
        const notes = [523, 659, 784, 1046, 1318];
        notes.forEach((freq, i) => this.tone(freq, 0.55, 'triangle', 0.15, 0, i * 0.11));
        this.noise(0.8, 0.05, 5000, 0.1);
        break;
      }
      default:
        break;
    }
  }
}
