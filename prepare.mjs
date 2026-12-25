// Turns the recordings in bodies/, and the violins in study-violins.json, into bodies.json for the page: resampled to 48 kHz,
// trimmed, tail faded into silence, and with a gain that matches loudness to the original body.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
const here = new URL(".", import.meta.url);
const BowedString = new Function(readFileSync(new URL("string.js", here), "utf8") + "\nreturn BowedString;")();
const NAMES = { klotz: "Klotz", calcani: "Calcani", langhof: "Langhof", viola: "Viola" };

function readWav(name) {
  const b = readFileSync(new URL(`bodies/${name.toUpperCase()}.WAV`, here));
  let rate, data;
  for (let at = 12; at + 8 <= b.length;) {
    const tag = b.toString("latin1", at, at + 4), size = b.readUInt32LE(at + 4);
    if (tag === "fmt ") {
      if (b.readUInt16LE(at + 8) !== 1 || b.readUInt16LE(at + 10) !== 1 || b.readUInt16LE(at + 22) !== 16) throw new Error(name + ": expected 16-bit mono");
      rate = b.readUInt32LE(at + 12);
    }
    if (tag === "data") data = Float64Array.from({ length: Math.min(size, b.length - at - 8) >> 1 }, (_, i) => b.readInt16LE(at + 8 + 2 * i) / 32768);
    at += 8 + size + (size & 1);
  }
  return { rate, data };
}
function resample({ rate, data }) {         // windowed sinc, 32 samples either side
  const step = rate / 48000, out = new Float64Array(Math.floor(data.length / step));
  for (let i = 0; i < out.length; i++) {
    const x = i * step, from = Math.floor(x) - 31;
    let sum = 0;
    for (let k = from; k < from + 64; k++) {
      const t = x - k;
      if (k >= 0 && k < data.length && Math.abs(t) < 32) sum += data[k] * (t ? Math.sin(Math.PI * t) / (Math.PI * t) : 1) * (0.5 + 0.5 * Math.cos(Math.PI * t / 32));
    }
    out[i] = sum;
  }
  return out;
}
// A cello made from a violin: the body stretched to 2.6 times the size, which puts the air
// resonance near 100 Hz. Above 1 kHz it is stretched less, 1.6 times, or the top would be missing.
function cello({ rate, data }) {
  const low = resample({ rate: rate / 2.6, data }), high = resample({ rate: rate / 1.6, data }), half = 256, cut = 1000 / 48000;
  const lowpass = Float64Array.from({ length: 2 * half + 1 }, (_, i) => {
    const t = i - half; return (t ? Math.sin(2 * Math.PI * cut * t) / (Math.PI * t) : 2 * cut) * (0.5 + 0.5 * Math.cos(Math.PI * t / half)); });
  const size = 24000, at = (x, i) => i >= 0 && i < x.length ? x[i] : 0;
  const filter = x => Float64Array.from({ length: size }, (_, i) => { let s = 0; for (let k = 0; k <= 2 * half; k++) s += lowpass[k] * at(x, i - k); return s; });
  // Stretching strengthens a response in proportion, so undo the difference; 0.7 softens the top a little.
  const match = 2.6 / 1.6 * 0.7;
  const bottom = filter(low), below = filter(high);
  return bottom.map((v, i) => v + match * (at(high, i - half) - below[i]));
}
function trim(x, ms = 180) {
  const peak = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  const start = Math.max(0, x.findIndex(v => Math.abs(v) > 0.03 * peak) - 16);
  const length = ms * 48, fade = length / 2, y = x.slice(start, start + length);      // the second half fades out
  const mean = y.reduce((s, v) => s + v, 0) / y.length;
  return y.map((v, i) => (v - mean) / peak * Math.min(1, i / 16) * (i < length - fade ? 1 : 0.5 + 0.5 * Math.cos(Math.PI * (i - length + fade) / fade)));
}

// Loudness: average A-weighted level of the bowed string over the range of the keys.
const PITCHES = [55, 60, 64, 67, 71, 74, 79, 84], N = 4096;
const play = pitches => pitches.map(pitch => {
  const s = new BowedString(); Object.assign(s, { pitch, speed: 0.2, touching: true, vibrato: 0 });
  const raw = [], now = [];
  for (let i = 0; i < 24000 + 19200 + N; i++) { const y = s.step(); raw.push(s.raw); now.push(y); }
  return { raw, now };
});
const weight = f => { const g = f * f; return 12194 ** 2 * g * g / ((g + 20.6 ** 2) * Math.sqrt((g + 107.7 ** 2) * (g + 737.9 ** 2)) * (g + 12194 ** 2)); };
function power(x) {                          // A-weighted power of N samples
  let total = 0;
  for (let k = 4; k < N / 2; k += 1) {
    const w = 2 * Math.PI * k / N, c = 2 * Math.cos(w); let a = 0, b = 0;
    for (let i = 0; i < N; i++) { const t = x[i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)) + c * a - b; b = a; a = t; }
    total += (a * a + b * b - c * a * b) * weight(k * 48000 / N) ** 2;
  }
  return total;
}
const level = (strings, fn) => strings.reduce((s, x) => s + 10 * Math.log10(power(fn(x))), 0) / strings.length;
const matched = (strings, fn) => 10 ** ((level(strings, s => s.now.slice(-N)) - level(strings, fn)) / 20);
const through = ir => s => Array.from({ length: N }, (_, i) => { let sum = 0; const at = s.raw.length - N + i; for (let k = 0; k < ir.length; k++) sum += ir[k] * s.raw[at - k]; return sum; });
const violin = play(PITCHES);
const none = matched(violin, s => s.raw.slice(-N));
function pack(id, name, ir, strings) {
  const gain = matched(strings, through(ir));
  console.log(name, ir.length, "samples, gain", gain.toFixed(3));
  const pcm = Buffer.alloc(ir.length * 2); ir.forEach((v, i) => pcm.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(v * 32767))), 2 * i));
  return { id, name, gain, data: pcm.toString("base64") };
}
const found = Object.entries(NAMES).filter(([id]) => existsSync(new URL(`bodies/${id.toUpperCase()}.WAV`, here)));
if (!found.length) console.log("no recordings in bodies/: only the violins in study-violins.json");
const low = play([36, 40, 43, 48, 52, 55, 60, 67]);
const bodies = found.map(([id, name]) => pack(id, name, trim(resample(readWav(id))), violin));
if (found.some(([id]) => id === "langhof")) bodies.push({ ...pack("cello", "Langhof", trim(cello(readWav("langhof")), 400), low), low: 36 });
// Three violins worked out from the CNSM Dataset (see README.md), and a cello from each.
const study = JSON.parse(readFileSync(new URL("study-violins.json", here), "utf8"));
for (const [name, text] of Object.entries(study.violins)) {
  const bytes = Buffer.from(text, "base64"), id = name.toLowerCase();
  const data = Float64Array.from({ length: bytes.length / 2 }, (_, i) => bytes.readInt16LE(2 * i) / 32767);
  bodies.push(pack(id, name, trim(data), violin), { ...pack(id + "-cello", name, trim(cello({ rate: study.rate, data }), 400), low), low: 36 });
}
console.log("none, gain", none.toFixed(3));
writeFileSync(new URL("bodies.json", here), JSON.stringify({ none, bodies }));
