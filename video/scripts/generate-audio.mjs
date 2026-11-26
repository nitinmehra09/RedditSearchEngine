/**
 * Procedurally generates a clean 30.0s stereo WAV soundtrack + tactile UI SFX
 * synced directly to the 6-scene storyboard (60 fps):
 * - Warm dark-ambient fifth chord pad (D2 + A2 + F#3) with gentle volume breath
 * - Sub-bass transition swells at every scene boundary (4.5s, 9.0s, 15.0s, 22.5s, 26.5s)
 * - Crisp mechanical key ticks during Scene 4 typing & tactile click pops on cursor clicks
 */
import fs from 'node:fs';
import path from 'node:path';

const SAMPLE_RATE = 44100;
const DURATION_SEC = 30.0;
const TOTAL_SAMPLES = Math.floor(SAMPLE_RATE * DURATION_SEC);
const left = new Float32Array(TOTAL_SAMPLES);
const right = new Float32Array(TOTAL_SAMPLES);

function addSample(idx, l, r) {
  if (idx >= 0 && idx < TOTAL_SAMPLES) {
    left[idx] += l;
    right[idx] += r;
  }
}

// 1. Deep, warm dark-ambient chord pad (D2=73.42, A2=110.0, E3=164.81, A3=220.0)
const freqs = [73.42, 110.0, 146.83, 220.0];
for (let i = 0; i < TOTAL_SAMPLES; i++) {
  const t = i / SAMPLE_RATE;
  const fadeIn = Math.min(1, t / 1.4);
  const fadeOut = Math.min(1, (DURATION_SEC - t) / 1.6);
  const breath = 0.72 + 0.28 * Math.sin(t * 0.65);
  const env = fadeIn * fadeOut * breath * 0.14;

  let sigL = 0;
  let sigR = 0;
  for (let k = 0; k < freqs.length; k++) {
    const f = freqs[k];
    const detune = (k % 2 === 0 ? 1 : -1) * 0.22;
    const w = (k === 0 ? 0.42 : 0.2);
    sigL += Math.sin(2 * Math.PI * (f + detune) * t) * w;
    sigR += Math.sin(2 * Math.PI * (f - detune) * t) * w;
  }
  addSample(i, sigL * env, sigR * env);
}

// 2. Soft low-pass transition whoosh/swell at scene cuts
function addSwell(centerSec, amp = 0.22) {
  const halfLen = Math.floor(0.32 * SAMPLE_RATE);
  const center = Math.floor(centerSec * SAMPLE_RATE);
  let lp = 0;
  for (let d = -halfLen; d <= halfLen; d++) {
    const u = 1 - Math.abs(d) / halfLen;
    const env = u * u * amp;
    const noise = Math.random() * 2 - 1;
    lp = lp * 0.92 + noise * 0.08;
    const sub = Math.sin(2 * Math.PI * (55 + 45 * u) * ((center + d) / SAMPLE_RATE)) * 0.6;
    const val = (lp * 1.4 + sub) * env;
    addSample(center + d, val, val);
  }
}

[0.2, 4.5, 9.0, 15.0, 22.5, 26.5].forEach((sec) => addSwell(sec, 0.18));

// 3. Crisp tactile cursor click pops (Scene 4 frames 92, 214, 254, 286 -> +900 base = 15s+)
function addClick(timeSec, freq = 920, amp = 0.24) {
  const len = Math.floor(0.045 * SAMPLE_RATE);
  const start = Math.floor(timeSec * SAMPLE_RATE);
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.exp(-t * 95) * amp;
    const val = Math.sin(2 * Math.PI * (freq - t * 4000) * t) * env;
    addSample(start + i, val, val);
  }
}

// Scene 4 starts at frame 900 (15.0s)
[992, 1114, 1154, 1186].forEach((f) => addClick(f / 60, 980, 0.26));

// Soft mechanical keystrokes during typing (Scene 4 local frames 96..152 -> global 996..1052)
for (let k = 0; k < 11; k++) {
  const f = 996 + k * 5;
  addClick(f / 60, 1400 + (k % 3) * 140, 0.10);
}

// Soft checkmark chimes in Scene 5 (global frames 1432, 1438, 1444, 1450)
const chimeNotes = [523.25, 587.33, 659.25, 783.99];
chimeNotes.forEach((freq, idx) => {
  const start = Math.floor(((1350 + 82 + idx * 6) / 60) * SAMPLE_RATE);
  const len = Math.floor(0.28 * SAMPLE_RATE);
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.exp(-t * 12) * 0.12;
    const val = Math.sin(2 * Math.PI * freq * t) * env;
    addSample(start + i, val, val);
  }
});

// Write 16-bit PCM Stereo WAV
const outDir = path.resolve(process.cwd(), 'public');
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, 'soundtrack.wav');

const dataSize = TOTAL_SAMPLES * 4; // 2 channels * 2 bytes
const buf = Buffer.alloc(44 + dataSize);
buf.write('RIFF', 0);
buf.writeUInt32LE(36 + dataSize, 4);
buf.write('WAVE', 8);
buf.write('fmt ', 12);
buf.writeUInt32LE(16, 16);
buf.writeUInt16LE(1, 20); // PCM
buf.writeUInt16LE(2, 22); // Stereo
buf.writeUInt32LE(SAMPLE_RATE, 24);
buf.writeUInt32LE(SAMPLE_RATE * 4, 28);
buf.writeUInt16LE(4, 32);
buf.writeUInt16LE(16, 34);
buf.write('data', 36);
buf.writeUInt32LE(dataSize, 40);

for (let i = 0; i < TOTAL_SAMPLES; i++) {
  const l = Math.max(-0.98, Math.min(0.98, left[i]));
  const r = Math.max(-0.98, Math.min(0.98, right[i]));
  buf.writeInt16LE(Math.round(l * 32767), 44 + i * 4);
  buf.writeInt16LE(Math.round(r * 32767), 44 + i * 4 + 2);
}

fs.writeFileSync(outPath, buf);
console.log(`Generated ${outPath} (${(buf.length / 1024 / 1024).toFixed(2)} MB)`);
