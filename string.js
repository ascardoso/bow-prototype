// A bowed string whose bow can change at any moment. Prototype: it grew out of
// bowed-string v0.3 but does not follow a spec. Runs in an AudioWorklet or Node.
"use strict";
const FS = 48000, SIZE = 4096, MASK = SIZE - 1;
const near = seconds => 1 - Math.exp(-1 / (seconds * FS));      // smoothing coefficient
const flush = v => v < 1e-30 && v > -1e-30 ? 0 : v;

const BODY = [[280, 6, 0.55], [460, 8, 0.6], [560, 8, 0.5], [1100, 4, 0.35], [2500, 2.5, 0.5]].map(([f, q, m]) => {
  const w = 2 * Math.PI * f / FS, a = Math.sin(w) / (2 * q);
  return { b: a / (1 + a), g1: -2 * Math.cos(w) / (1 + a), g2: (1 - a) / (1 + a), m };
});

// Reads a delay line between samples, with a cubic through four neighbours. delay >= 2.
function read(line, n, delay) {
  const whole = Math.floor(delay), t = delay - whole;
  const a = line[(n - whole + 1) & MASK], b = line[(n - whole) & MASK], c = line[(n - whole - 1) & MASK], d = line[(n - whole - 2) & MASK];
  return -t * (t - 1) * (t - 2) / 6 * a + (t + 1) * (t - 1) * (t - 2) / 2 * b
    - (t + 1) * t * (t - 2) / 2 * c + (t + 1) * t * (t - 1) / 6 * d;
}

class BowedString {
  constructor() {
    // What the player controls. Set these at any time; they are smoothed below.
    this.pitch = 62;          // MIDI note number, fractions allowed
    this.follow = 0.008;      // seconds to reach a new pitch; a little longer smooths out a sliding finger
    this.speed = 0;           // bow speed; 0.2 is an ordinary stroke, and the sign is its direction
    this.pressure = 0.5;      // 0 barely touching, 1 pressing hard
    this.position = 0.13;     // distance from the bridge, as a share of the string
    this.touching = false;    // is the bow on the string?
    this.vibrato = 0.4;       // 0 to 1

    this.u = new Float64Array(SIZE); this.w = new Float64Array(SIZE); this.k = new Float64Array(SIZE);
    this.r1 = new Float64Array(5); this.r2 = new Float64Array(5);
    this.n = 0; this.random = 1; this.raw = 0;
    this.lp = this.kl = this.hiss = this.x1 = this.y = this.d1 = this.d2 = 0;
    this.contact = this.v1 = this.v = this.scrape = this.phase = this.shake = 0;
    this.period = 0; this.press = 0.5; this.place = 0.13; this.rho = 0.95; this.direction = 0; this.held = 0;
  }
  step() {
    const { u, w, k, n } = this;
    // 1. Follow the player's hand
    const target = FS / (440 * Math.pow(2, (this.pitch - 69) / 12)) * 1.0014;
    if (Math.abs(target / (this.period || target) - 1) > 0.01) { this.held = 0; }
    this.period = this.period ? this.period + (target - this.period) * near(this.follow) : target;
    this.v1 += (this.speed - this.v1) * HAND; this.v += (this.v1 - this.v) * HAND;
    this.press += (this.pressure - this.press) * HAND;
    this.place += (this.position - this.place) * HAND;
    this.contact += ((this.touching ? 1 : 0) - this.contact) * LAND;
    this.rho += ((this.touching ? 0.95 : 0.985) - this.rho) * LAND;
    const v = this.v, e = this.contact, fast = Math.abs(v);
    // A change of direction starts a new stroke, and the scrape comes in behind it.
    const direction = !this.touching || fast < 0.004 ? 0 : Math.sign(v);
    if (direction !== this.direction) { this.direction = direction; this.scrape = -0.6; }
    if (direction) this.scrape = Math.min(1, this.scrape + 1 / (0.1 * FS));
    this.held++;
    this.shake += (this.vibrato * 0.012 * (this.held > 0.12 * FS ? 1 : 0) - this.shake) * WOBBLE;
    this.phase += 5.5 / FS; if (this.phase >= 1) this.phase -= 1;
    const P = this.period * (1 + this.shake * Math.sin(2 * Math.PI * this.phase));

    // 2. Waves coming back from the bridge and the nut
    const omega = 2 * Math.PI / P, f0 = FS / P;
    if ((n & 15) === 0 || this.pole === undefined) {
      const p = this.pole = Math.exp(-Math.min(16, 8000 / f0) * omega);
      this.lag = Math.atan2(p * Math.sin(omega), 1 - p * Math.cos(omega)) / omega;
    }
    const bridge = Math.max(2, this.place * P), nut = Math.max(2, P - this.lag - bridge);
    this.lp = flush((1 - this.pole) * read(w, n, bridge) + this.pole * this.lp);
    const fromBridge = -this.rho * this.lp, fromNut = -read(u, n, nut);

    // 3. The bow. Grip is relative to speed, as a player adds weight without thinking
    // when bowing faster; pressure then decides the character, not whether it sounds.
    this.random = (Math.imul(this.random, 1664525) + 1013904223) >>> 0;
    this.hiss += 0.5 * (this.random / 2147483648 - 1 - this.hiss);
    const weight = this.press - 0.5 * Math.max(0, this.press - 0.7);      // the last part goes half as far: rough, but still a note
    const heavy = Math.max(0, weight - 0.6);              // the last part of the range is eased, or the note chokes
    const slope = Math.pow(8, 1 - 2 * (weight - 0.25 * heavy)) * Math.pow(0.2 / Math.max(fast, 0.008), GRIP_FOLLOWS);
    const dv = v * e - (fromBridge + fromNut);
    const s = slope * Math.abs(dv) + 0.75, grab = s <= 1 ? 1 : 1 / (s * s * s * s);
    const loud = fast / 0.2, dig = 1 + 3 * heavy;   // pressing hard adds scrape, never noise inside the string: that drowns the note
    const push = e * (grab * dv * (1 + 1.2 * (1 - grab) * this.hiss) + 0.02 * loud * this.hiss);
    const i = n & MASK;
    u[i] = fromBridge + push; w[i] = fromNut + push;

    // 4. Scrape, DC blocker and body, as in v0.3
    this.kl = flush(0.5 * this.kl + 0.5 * k[(n - Math.floor(P + 0.5) + 1) & MASK]);
    k[i] = 0.4 * dig * e * loud * Math.max(0, this.scrape) * (1 - grab) * this.hiss + 0.8 * this.kl;
    const x = w[i] + k[i], y = this.y = flush(x - this.x1 + 0.995 * this.y);
    this.x1 = x;
    let mix = 0.45 * y;
    for (let t = 0; t < 5; t++) {
      const f = BODY[t], q = flush(f.b * (y - this.d2) - f.g1 * this.r1[t] - f.g2 * this.r2[t]);
      this.r2[t] = this.r1[t]; this.r1[t] = q; mix += f.m * q;
    }
    this.d2 = this.d1; this.d1 = y;
    this.raw = y;             // the string alone, for playing through another body
    this.n = n + 1;
    return 0.55 * mix;
  }
}
const HAND = near(0.010), LAND = near(0.005), WOBBLE = near(0.08), GRIP_FOLLOWS = 0.85;
