// Turns the recordings in bodies/, and the violins in study-violins.json, into bodies.json for the page: resampled to 48 kHz,
// trimmed, tail faded into silence, and with a gain that matches loudness to the original body.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
const here = new URL(".", import.meta.url);
const BowedString = new Function(readFileSync(new URL("string.js", here), "utf8") + "\nreturn BowedString;")();
const NAMES = { klotz: "Klotz", calcani: "Calcani", viola: "Viola" };
// Recordings by pe_mace on freesound.org, and from Conner's IR Library (github.com/itsmusician/IR-Library), for the
// private page only, apart from the Cardon, which is made from Violin Sweep.wav. Put the files in bodies/ as they are: each is found by a part of its file name. Those that are
// bright at the top are softened above a frequency in Hz. scaled adds a cello made from the violin.
const FREE = [
  { id: "free-violin1", name: "Violin 1", file: /violin1ir/i, soften: 8000 },
  { id: "free-violin3", name: "Violin 3", file: /violin3ir/i, soften: 8000 },
  { id: "free-cello1", name: "Cello 1", file: /cello1_?ir/i, soften: 4000, cello: true },
  { id: "free-cello2", name: "Cello 2", file: /cello2_ir/i, soften: 4000, cello: true },
  { id: "free-cello-v3", name: "Final v3", file: /cello-final-v3/i, soften: 4000, cello: true },
  { id: "free-reponse", name: "Réponse", file: /reponse-violoncelle/i, soften: 4000, cello: true },
  { id: "conner-sweep", name: "Conner sweep", file: /^violin sweep/i, scaled: true },
  { id: "conner-body", name: "Conner body", file: /^violin body resonant/i, soften: 8000 },
  { id: "conner-erhu", name: "Toy erhu", file: /^toy erhu/i, soften: 8000 },
  { id: "conner-rawap", name: "Rawap", file: /^rawap/i, soften: 8000 },
  { id: "conner-dramyin", name: "Dramyin", file: /^dramyin/i, soften: 8000 },
  { id: "conner-ukulele", name: "Ukulele", file: /^concert ukulele close mono/i, soften: 8000 },
];

function readWav(name, file = name.toUpperCase() + ".WAV") {      // of a stereo file, the left side
  const b = readFileSync(new URL("bodies/" + encodeURIComponent(file), here));
  let rate, data, bytes, frame;
  for (let at = 12; at + 8 <= b.length;) {
    const tag = b.toString("latin1", at, at + 4), size = b.readUInt32LE(at + 4);
    if (tag === "fmt ") {
      bytes = b.readUInt16LE(at + 22) / 8; frame = bytes * b.readUInt16LE(at + 10);
      if (b.readUInt16LE(at + 8) !== 1 || ![2, 3].includes(bytes)) throw new Error(name + ": expected 16-bit or 24-bit PCM");
      rate = b.readUInt32LE(at + 12);
    }
    if (tag === "data") data = Float64Array.from({ length: Math.floor(Math.min(size, b.length - at - 8) / frame) }, (_, i) => b.readIntLE(at + 8 + frame * i, bytes) / 2 ** (8 * bytes - 1));
    at += 8 + size + (size & 1);
  }
  return { rate, data };
}
// Changes the overall tone by a smooth curve, a list of [Hz, dB], and leaves the resonances themselves alone.
// The filter is minimum phase, so nothing sounds before the start.
function tone(x, curve) {
  const size = 2048, taps = 1024;
  const at = f => {
    let i = curve.findIndex(([hz]) => hz >= f);
    if (i === 0) return curve[0][1]; if (i < 0) return curve.at(-1)[1];
    const [f0, d0] = curve[i - 1], [f1, d1] = curve[i]; return d0 + (d1 - d0) * Math.log(f / f0) / Math.log(f1 / f0); };
  const logs = Float64Array.from({ length: size }, (_, k) => at(Math.max(1, Math.min(k, size - k)) * 48000 / size) * Math.LN10 / 20);
  const cep = Float64Array.from({ length: size / 2 + 1 }, (_, n) => {
    let s = 0; for (let k = 0; k < size; k++) s += logs[k] * Math.cos(2 * Math.PI * (k * n % size) / size); return s / size * (n && n < size / 2 ? 2 : 1); });
  const h = new Float64Array(taps); h[0] = Math.exp(cep[0]);      // the exponential of the folded cepstrum
  for (let n = 1; n < taps; n++) { let s = 0; for (let k = 1; k <= n; k++) s += k * cep[k] * h[n - k]; h[n] = s / n; }
  return x.map((_, i) => { let s = 0; for (let k = 0; k < taps && k <= i; k++) s += h[k] * x[i - k]; return s; });
}
// Strengthens or calms single resonances, a list of [Hz, dB, narrowness]. A narrow lift also rings longer.
function resonances(x, list) {
  for (const [f, db, q] of list) {
    const w = 2 * Math.PI * f / 48000, A = 10 ** (db / 40), a = Math.sin(w) / (2 * q), c = -2 * Math.cos(w), n = 1 + a / A; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    x = x.map(v => { const y = ((1 + a * A) * v + c * x1 + (1 - a * A) * x2 - c * y1 - (1 - a / A) * y2) / n; x2 = x1; x1 = v; y2 = y1; y1 = y; return y; });
  }
  return x;
}
function halve(x) {                         // half the sample rate, without what would fold back down
  const half = 64, tap = Float64Array.from({ length: 2 * half + 1 }, (_, i) => {
    const t = i - half; return (t ? Math.sin(Math.PI * t * 0.44) / (Math.PI * t) : 0.44) * (0.5 + 0.5 * Math.cos(Math.PI * t / half)); });
  return Float64Array.from({ length: x.length >> 1 }, (_, i) => { let s = 0; for (let k = 0; k <= 2 * half; k++) s += tap[k] * (x[2 * i + k - half] ?? 0); return s; });
}
function resample({ rate, data }) {         // windowed sinc, 32 samples either side
  while (rate >= 96000) { data = halve(data); rate /= 2; }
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
function soften(x, f) {                     // fourth-order low-pass at 48 kHz
  for (const q of [0.5412, 1.3066]) {
    const w = 2 * Math.PI * f / 48000, a = Math.sin(w) / (2 * q), c = Math.cos(w), n = 1 + a; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    x = x.map(v => { const y = ((1 - c) / 2 * (v + 2 * x1 + x2) + 2 * c * y1 - (1 - a) * y2) / n; x2 = x1; x1 = v; y2 = y1; y1 = y; return y; });
  }
  return x;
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
// Violins worked out from the CNSM Dataset (see README.md), and a cello from each. The file also has Klimke and
// Stoppani: add a name here, and its ids to STUDY in build.py, to bring one back.
const KEEP = ["Levaggi"];
const study = JSON.parse(readFileSync(new URL("study-violins.json", here), "utf8"));
for (const [name, text] of Object.entries(study.violins)) {
  if (!KEEP.includes(name)) continue;
  const bytes = Buffer.from(text, "base64"), id = name.toLowerCase();
  const data = Float64Array.from({ length: bytes.length / 2 }, (_, i) => bytes.readInt16LE(2 * i) / 32767);
  bodies.push(pack(id, name, trim(data), violin), { ...pack(id + "-cello", name, trim(cello({ rate: study.rate, data }), 400), low), low: 36 });
}
const files = existsSync(new URL("bodies/", here)) ? readdirSync(new URL("bodies/", here)) : [];
for (const free of FREE) {
  const file = files.find(f => free.file.test(f) && /\.wav$/i.test(f));
  if (!file) continue;
  const wav = readWav(free.name, file); let x = resample(wav);
  if (free.soften) x = soften(x, free.soften);
  bodies.push(free.cello ? { ...pack(free.id, free.name, trim(x, 400), low), low: 36 } : pack(free.id, free.name, trim(x), violin));
  if (free.scaled) bodies.push({ ...pack(free.id + "-cello", free.name, trim(cello(wav), 400), low), low: 36 });
}
const TUNED = [[452, -9, 18], [860, -6, 30], [897, -5, 50], [470, -3, 40],
  [196, 3, 25], [293.7, 3, 30], [440, 4, 45], [587.3, 5, 45], [659.3, 9, 45], [784, 8, 50], [880, 11, 55], [1174.7, 5, 70], [1318.5, 5, 75]];
// More bite from the bow: a broad lift from 2 to 5 kHz, with narrow ones on high A, D, E and G to roughen it.
const GRIT = [[2700, 1.5, 1.2], [4200, 4, 1.4], [1760, 2, 50], [2349.3, 2, 50], [2637, 3, 50], [3136, 4, 50], [3520, 4, 50], [4698.6, 4, 50]];
// The Cardone, a cello: the Cardon scaled up, made warmer, and tuned again, since scaling moves its resonances between notes.
const CELLO_TONE = [[80, 7], [250, 4], [500, 1], [1500, 2], [2500, 9], [5000, 10]];
const CELLO_TUNED = [[169, -4, 18], [230, -5, 16], [301, -9, 20], [339, -8, 18], [750, -5, 14], [825, -5, 22], [897, -7, 30],
  [65.4, 5, 8], [98, 7, 10], [146.8, 6, 18], [196, 6, 28], [220, 8, 30], [293.7, 9, 42], [440, 8, 40], [587.3, 5, 45], [880, 6, 55]];
// Two violins given about the overall tone of the Langhof, a violin in Angelo Farina's collection. The first is the start of the Cardon, which is on the public
// page. Those whose id starts with bright- are only on the private one.
const BRIGHT = [
  ["conner-sweep", "Sweep bright", [[177, 0], [250, 8], [500, 5], [707, 1], [1000, -3], [1414, 4], [2000, 11], [2828, 15], [4000, 22], [5657, 24], [8000, 14], [11314, 8]]],
  ["levaggi", "Levaggi bright", [[177, -8], [250, -6], [354, -3], [500, -3], [707, 3], [1000, 0], [1414, 1], [2000, 9], [2828, 8], [4000, 6], [5657, 6], [8000, -2]]],
];
for (const [id, name, curve] of BRIGHT) {
  const from = bodies.find(b => b.id === id); if (!from) continue;
  const b = Buffer.from(from.data, "base64"), x = Float64Array.from({ length: b.length / 2 }, (_, i) => b.readInt16LE(2 * i) / 32767);
  const bright = tone(x, curve);
  bodies.push(pack("bright-" + id, name, trim(bright), violin));
  // The same violin, tuned: its resonances between notes calmed, and those on the open strings and their overtones raised.
  if (id === "conner-sweep") {
    const tuned = resonances(bright, TUNED);
    const cardon = pack("cardon", "Cardon", trim(resonances(tuned, GRIT)), violin), pcm = Buffer.from(cardon.data, "base64");
    const data = Float64Array.from({ length: pcm.length / 2 }, (_, i) => pcm.readInt16LE(2 * i) / 32767);
    const big = resonances(tone(cello({ rate: 48000, data }), CELLO_TONE), CELLO_TUNED);
    bodies.push(pack("bright-tuned", "Sweep tuned", trim(tuned), violin), cardon, { ...pack("cardone", "Cardone", trim(big, 400), low), low: 36 });
  }
}
console.log("none, gain", none.toFixed(3));
const own = b => b.id.startsWith("cardon");                      // these two come first
writeFileSync(new URL("bodies.json", here), JSON.stringify({ none, bodies: [...bodies.filter(own), ...bodies.filter(b => !own(b))] }));
