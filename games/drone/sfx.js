// All sounds are synthesized with WebAudio, so there are no audio files to load.

let ctx = null;
let master = null;
let noiseBuffer = null;

export function audioReady() {
  return ctx !== null && ctx.state === 'running';
}

// Browsers only allow sound after a key press or click, so call this from those.
export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.6;
    master.connect(ctx.destination);

    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
}

function tone({ type = 'square', from, to, time = 0.2, volume = 0.15, delay = 0 }) {
  if (!audioReady()) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + time);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + time);
  osc.connect(gain).connect(master);
  osc.start(t);
  osc.stop(t + time + 0.02);
}

function noise({ time = 0.15, volume = 0.3, cutoff = 800 }) {
  if (!audioReady()) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  src.buffer = noiseBuffer;
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + time);
  src.connect(filter).connect(gain).connect(master);
  src.start(t);
  src.stop(t + time + 0.02);
}

export const sfx = {
  powerOn() {
    tone({ from: 330, to: 660, time: 0.12 });
    tone({ from: 660, to: 1320, time: 0.15, delay: 0.1 });
  },
  powerOff() {
    tone({ from: 660, to: 330, time: 0.12 });
    tone({ from: 330, to: 110, time: 0.25, delay: 0.1 });
  },
  land(strength = 1) {
    noise({ time: 0.18, volume: 0.15 + 0.3 * strength, cutoff: 500 });
    tone({ type: 'sine', from: 120, to: 50, time: 0.15, volume: 0.3 * strength });
  },
  bump() {
    tone({ type: 'triangle', from: 220, to: 140, time: 0.08, volume: 0.25 });
  },
  point() {
    tone({ from: 988, time: 0.08, volume: 0.2 });
    tone({ from: 1319, time: 0.25, volume: 0.2, delay: 0.08 });
  },
  targetAppear() {
    tone({ type: 'sine', from: 500, to: 900, time: 0.12, volume: 0.08 });
  },
  targetGone() {
    tone({ type: 'sine', from: 500, to: 250, time: 0.15, volume: 0.08 });
  },
  moonLanding() {
    [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone({ from: f, time: 0.16, volume: 0.18, delay: i * 0.11 }));
  },
  join() {
    [523, 659, 784, 1047].forEach((f, i) => tone({ from: f, time: 0.1, delay: i * 0.07 }));
  },
  leave() {
    [784, 523, 392].forEach((f, i) => tone({ from: f, time: 0.1, delay: i * 0.08 }));
  },
};

// Continuous buzzing motor, one per drone. Pitch follows how hard it is working.
export class Motor {
  constructor(basePitch) {
    this.basePitch = basePitch;
    this.nodes = null;
  }

  build() {
    const a = ctx.createOscillator();
    const b = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    a.type = 'sawtooth';
    b.type = 'square';
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    gain.gain.value = 0;
    a.connect(filter);
    b.connect(filter);
    filter.connect(gain).connect(master);
    a.start();
    b.start();
    this.nodes = { a, b, gain };
  }

  // power: 0 = off, 1 = hovering. effort: 0..1 extra pitch from moving.
  update(power, effort) {
    if (!audioReady()) return;
    if (!this.nodes) this.build();
    const t = ctx.currentTime;
    const freq = this.basePitch * (0.5 + 0.5 * power) * (1 + 0.5 * effort);
    this.nodes.a.frequency.setTargetAtTime(freq, t, 0.05);
    this.nodes.b.frequency.setTargetAtTime(freq * 2.02, t, 0.05);
    this.nodes.gain.gain.setTargetAtTime(0.05 * power, t, 0.05);
  }

  destroy() {
    if (!this.nodes) return;
    this.nodes.a.stop();
    this.nodes.b.stop();
    this.nodes.gain.disconnect();
    this.nodes = null;
  }
}
