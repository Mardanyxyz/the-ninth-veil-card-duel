// The Ninth Veil — synthesized sound. No audio files: every cue is a short
// WebAudio envelope (card flip, stance chime, shield hum, torn veil).

let ctx = null;
let muted = false;

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, { type = 'sine', dur = 0.16, gain = 0.08, delay = 0, slide = 0 } = {}) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst({ dur = 0.09, gain = 0.05, delay = 0, freq = 1800 } = {}) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, { type: 'triangle', dur: 0.07, gain: 0.04 }); },
  flip() { noiseBurst({ dur: 0.11, freq: 2400, gain: 0.06 }); tone(392, { type: 'triangle', dur: 0.12, gain: 0.05, delay: 0.03 }); },
  advantage() { tone(784, { dur: 0.14, gain: 0.06 }); tone(1175, { dur: 0.2, gain: 0.06, delay: 0.09 }); },
  hit() { noiseBurst({ dur: 0.14, freq: 500, gain: 0.1 }); tone(140, { type: 'sawtooth', dur: 0.18, gain: 0.05, slide: -70 }); },
  shield() { tone(523, { type: 'sine', dur: 0.22, gain: 0.06 }); tone(1046, { dur: 0.26, gain: 0.035, delay: 0.05 }); },
  heal() { tone(587, { dur: 0.18, gain: 0.05 }); tone(880, { dur: 0.24, gain: 0.05, delay: 0.1 }); },
  hex() { tone(311, { type: 'triangle', dur: 0.2, gain: 0.06, slide: -120 }); tone(466, { dur: 0.16, gain: 0.04, delay: 0.08, slide: -160 }); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, { dur: 0.3, gain: 0.07, delay: i * 0.13 })); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.34, gain: 0.07, delay: i * 0.16 })); },
  toggleMute() { muted = !muted; return muted; },
  get muted() { return muted; },
};
