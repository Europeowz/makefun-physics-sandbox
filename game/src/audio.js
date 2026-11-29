// Tumbleyard sounds: tiny WebAudio synth blips, no audio files.
// Everything is generated, so the game needs no network and no assets.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  /** A short oscillator blip with a falling pitch and a quick fade. */
  blip(freq, endFreq, seconds, type, gain) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + seconds);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  /** A thud whose pitch and loudness follow the impact's power. */
  thud(power) {
    this.blip(160 + power * 60, 55, 0.12 + power * 0.08, 'sine', 0.12 + power * 0.25);
  }

  /** A dry crack for a snapping beam. */
  snap() {
    this.blip(900, 220, 0.09, 'square', 0.1);
  }

  /** A bright two-note chime for the bell. */
  bell() {
    this.blip(1180, 1150, 0.5, 'sine', 0.16);
    this.blip(1760, 1740, 0.4, 'sine', 0.08);
  }

  /** A rising arpeggio when a goal is scored. */
  fanfare() {
    [523, 659, 784].forEach((f, i) => {
      setTimeout(() => this.blip(f, f, 0.18, 'triangle', 0.14), i * 90);
    });
  }

  /** A low boom for the boom ball. */
  boom() {
    this.blip(220, 35, 0.5, 'sawtooth', 0.3);
    this.blip(90, 30, 0.4, 'sine', 0.3);
  }

  /** A soft click when a part is placed. */
  place() {
    this.blip(660, 520, 0.06, 'triangle', 0.08);
  }
}
