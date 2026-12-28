// The song scan on the phone: the same steps as the PC's (tower/measured.py, sections/own_grid.py, sections/labeller.py,
// analysis/analyze.py, analysis/tempo.py, Beat This! before and after its network), a few frames at a time so it needs little
// memory. The Python files decide; test_scan.py compares the two. It runs in a worker of its own, away from the page.
//   scan(y, model, tick, tag) -> { grid, rec, measured, ms } or { error, ms }
// y: mono samples at 22050 Hz. model(Float32Array of len x 128, len) -> { beat, downbeat }. tag: the file's own BPM, or null.
// rec: what analysis/lib holds for a song. measured: what the lists need. Unlike the PC, a song whose beat it can't hear is
// given up on, also when the file has a BPM tag.
const SR = 22050, NFFT = 2048, HOP = 256, BINS = 1025, TINY = 1.1754943508222875e-38;
const rint = (x) => { const r = Math.round(x); return Math.abs(x % 1) === 0.5 && r % 2 ? r - 1 : r; };
const mean = (a) => { let s = 0; for (const v of a) s += v; return s / a.length; };
const std = (a) => { const m = mean(a); let s = 0; for (const v of a) s += (v - m) ** 2; return Math.sqrt(s / a.length); };
const sorted = (a) => Float64Array.from(a).sort();
const pct = (a, p) => { const s = sorted(a), k = (s.length - 1) * p / 100, i = Math.floor(k); return i + 1 < s.length ? s[i] + (s[i + 1] - s[i]) * (k - i) : s[i]; };
const median = (a) => pct(a, 50);
const argmax = (a) => { let b = 0; for (let i = 1; i < a.length; i++) if (a[i] > a[b]) b = i; return b; };
const range = (n) => Array.from({ length: n }, (_, i) => i);
const arange = (a, b, step) => range(Math.max(0, Math.ceil((b - a) / step))).map((i) => a + i * step);
const clip = (x, a, b) => Math.min(b, Math.max(a, x));
const sig = (x) => 1 / (1 + Math.exp(-x));
const hann = (n, periodic) => Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (periodic ? n : n - 1)));

// Two real frames per complex FFT.
class FFT2 {
  constructor(n) {
    this.n = n; this.re = new Float64Array(n); this.im = new Float64Array(n);
    this.cos = Float64Array.from({ length: n / 2 }, (_, i) => Math.cos(2 * Math.PI * i / n));
    this.sin = Float64Array.from({ length: n / 2 }, (_, i) => -Math.sin(2 * Math.PI * i / n));
    const bits = Math.log2(n); this.rev = Uint32Array.from({ length: n }, (_, i) => { let r = 0; for (let b = 0; b < bits; b++) if (i & (1 << b)) r |= 1 << (bits - 1 - b); return r; });
  }
  // get(which, i) already windowed into re/im by the caller; magnitudes into a and b
  run(a, b) {
    const { n, re, im, cos, sin, rev } = this;
    for (let i = 0; i < n; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let i = 0; i < n; i += 2) { const r = re[i + 1], m = im[i + 1]; re[i + 1] = re[i] - r; im[i + 1] = im[i] - m; re[i] += r; im[i] += m; }
    for (let size = 4; size <= n; size *= 2) {
      const h = size / 2, st = n / size;
      for (let k = 0, t = 0; k < h; k++, t += st) {
        const c = cos[t], s = sin[t];
        for (let i = k; i < n; i += size) {
          const j = i + h, xr = re[j] * c - im[j] * s, xi = re[j] * s + im[j] * c;
          re[j] = re[i] - xr; im[j] = im[i] - xi; re[i] += xr; im[i] += xi;
        }
      }
    }
    for (let k = 0; k <= n / 2; k++) {
      const q = (n - k) & (n - 1), ar = (re[k] + re[q]) / 2, ai = (im[k] - im[q]) / 2, br = (im[k] + im[q]) / 2, bi = (re[q] - re[k]) / 2;
      a[k] = Math.sqrt(ar * ar + ai * ai); if (b) b[k] = Math.sqrt(br * br + bi * bi);
    }
  }
}
// each(t, magnitudes) for every frame; frame t starts at sample t * hop - pad. reflect: mirror at the ends instead of zeros.
function frames(y, n, hop, pad, count, win, reflect, each) {
  const f = new FFT2(n), a = new Float32Array(n / 2 + 1), b = new Float32Array(n / 2 + 1), L = y.length;
  const fill = (o, s) => {
    if (s >= 0 && s + n <= L) for (let i = 0; i < n; i++) o[i] = y[s + i] * win[i];
    else for (let i = 0; i < n; i++) { let j = s + i; if (reflect) { if (j < 0) j = -j; else if (j >= L) j = 2 * L - 2 - j; } o[i] = j >= 0 && j < L ? y[j] * win[i] : 0; }
  };
  for (let t = 0; t < count; t += 2) {
    fill(f.re, t * hop - pad); if (t + 1 < count) fill(f.im, (t + 1) * hop - pad); else f.im.fill(0);
    f.run(a, b); each(t, a); if (t + 1 < count) each(t + 1, b);
  }
}

const hzMel = (f) => f < 1000 ? f / (200 / 3) : 15 + Math.log(f / 1000) / (Math.log(6.4) / 27);
const melHz = (m) => m < 15 ? m * 200 / 3 : 1000 * Math.exp((m - 15) * Math.log(6.4) / 27);
function melBank(bins, n, lo, hi, norm) {          // [first bin, weights] per band
  const a = hzMel(lo), b = hzMel(hi), p = range(n + 2).map((i) => melHz(a + (b - a) * i / (n + 1)));
  return range(n).map((i) => {
    const w = range(bins).map((k) => { const f = k * (SR / 2) / (bins - 1); return Math.max(0, Math.min((f - p[i]) / (p[i + 1] - p[i]), (p[i + 2] - f) / (p[i + 2] - p[i + 1]))) * (norm ? 2 / (p[i + 2] - p[i]) : 1); });
    const s = w.findIndex((v) => v > 0); if (s < 0) return [0, new Float64Array(0)];
    let e = bins; while (!w[e - 1]) e--;
    return [s, Float64Array.from(w.slice(s, e))];
  });
}
const applyBank = (bank, x, out, o) => bank.forEach(([s, w], i) => { let v = 0; for (let k = 0; k < w.length; k++) v += w[k] * x[s + k]; out[o + i] = v; });
function chromaBank(tuning) {                      // librosa.filters.chroma: 12 x 1025
  const n = 12, a440 = 440 * 2 ** (tuning / n), fb = [0, ...range(NFFT - 1).map((i) => n * Math.log2((i + 1) * SR / NFFT / (a440 / 16)))];
  fb[0] = fb[1] - 1.5 * n;
  const W = new Float64Array(n * BINS);
  for (let k = 0; k < BINS; k++) {
    const bw = Math.max(fb[k + 1] - fb[k], 1), col = range(n).map((c) => { let d = (fb[k] - c + 6 + 10 * n) % n; if (d < 0) d += n; d -= 6; return Math.exp(-0.5 * (2 * d / bw) ** 2); });
    const len = Math.sqrt(col.reduce((s, v) => s + v * v, 0)), oct = Math.exp(-0.5 * ((fb[k] / n - 5) / 2) ** 2);
    for (let c = 0; c < n; c++) W[((c - 3 + n) % n) * BINS + k] = col[c] / len * oct;
  }
  return W;
}
function dct(n, m) { const D = new Float64Array(m * n); for (let i = 0; i < m; i++) for (let k = 0; k < n; k++) D[i * n + k] = Math.sqrt((i ? 2 : 1) / n) * Math.cos(Math.PI * i * (2 * k + 1) / (2 * n)); return D; }

// Median of the last K values of each bin over time: a sorted window per bin.
class TimeMedian {
  constructor(bins, K) { this.K = K; this.bins = bins; this.s = new Float32Array(bins * K); this.n = 0; }
  swap(b, old, v) {
    const { s, K } = this, o = b * K, e = o + K; let i = o;
    if (old === v) return;
    { let lo = o, hi = e - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (s[m] < old) lo = m + 1; else hi = m; } i = lo; }
    if (v > old) { while (i + 1 < e && s[i + 1] < v) { s[i] = s[i + 1]; i++; } } else while (i > o && s[i - 1] > v) { s[i] = s[i - 1]; i--; }
    s[i] = v;
  }
}
// The harmonic/percussive split (librosa.decompose.hpss, margin 2), one frame at a time. push(frame) calls out(t, S, H, P).
class Hpss {
  constructor(bins, K, power, out) {
    Object.assign(this, { bins, K, power, out, h: K >> 1, t: 0, ring: range(K + 1).map(() => new Float32Array(bins)), med: new TimeMedian(bins, K), H: new Float32Array(bins), P: new Float32Array(bins), win: new Float32Array(K) });
    this.first = [];
  }
  at(t) { return this.ring[t % (this.K + 1)]; }
  push(S) {
    this.at(this.t).set(S); this.t++;
    if (this.t === this.h + 1) {                   // the first window: mirrored (frames h-1..0, 0..h)
      const { med, bins, K, h } = this, v = new Float32Array(K);
      for (let b = 0; b < bins; b++) { for (let k = 0; k < K; k++) { const j = k - h; v[k] = this.at(j < 0 ? -j - 1 : j)[b]; } v.sort(); med.s.set(v, b * K); }
      this.emit(0);
    } else if (this.t > this.h + 1) { const c = this.t - 1 - this.h; this.slide(c, this.at(this.t - 1)); }
  }
  slide(c, add) {                                  // window centre c - 1 -> c
    const o = c - 1 - this.h, old = this.at(o < 0 ? -o - 1 : o), { med, bins } = this;
    for (let b = 0; b < bins; b++) med.swap(b, old[b], add[b]);
    this.emit(c);
  }
  end() { const T = this.t; for (let c = T - this.h; c < T; c++) this.slide(c, this.at(2 * T - 1 - (c + this.h))); }
  emit(t) {
    const S = this.at(t), { bins, K, h, win, H, P, med, power } = this;
    const refl = (i) => i < 0 ? -i - 1 : i >= bins ? 2 * bins - 1 - i : i;
    for (let k = 0; k < K; k++) win[k] = S[refl(k - h)];
    win.sort();
    for (let b = 0; b < bins; b++) {
      if (b) {
        const old = S[refl(b - 1 - h)], v = S[refl(b + h)];
        if (old !== v) { let i = 0; while (win[i] < old) i++; if (v > old) { while (i + 1 < K && win[i + 1] < v) { win[i] = win[i + 1]; i++; } } else while (i > 0 && win[i - 1] > v) { win[i] = win[i - 1]; i--; } win[i] = v; }
      }
      const hm = med.s[b * K + h], pm = win[h];
      let x = hm, r = pm * 2, z = Math.max(x, r), m = 0;
      if (z >= TINY) { x /= z; r /= z; if (power === 2) { x *= x; r *= r; } m = x / (x + r); } H[b] = S[b] * m;
      x = pm; r = hm * 2; z = Math.max(x, r); m = 0;
      if (z >= TINY) { x /= z; r /= z; if (power === 2) { x *= x; r *= r; } m = x / (x + r); } P[b] = S[b] * m;
    }
    this.out(t, S, H, P);
  }
}
function findPeaks(x, height, distance) {          // scipy.signal.find_peaks
  let p = []; const n = x.length;
  for (let i = 1; i < n - 1; i++) if (x[i - 1] < x[i]) { let j = i + 1; while (j < n - 1 && x[j] === x[i]) j++; if (x[j] < x[i]) { p.push((i + j - 1) >> 1); i = j - 1; } }
  p = p.filter((i) => x[i] >= height);
  if (distance > 1) { const keep = p.map(() => true), o = range(p.length).sort((a, b) => x[p[a]] - x[p[b]] || a - b); for (let k = o.length - 1; k >= 0; k--) { const j = o[k]; if (!keep[j]) continue; for (let i = j - 1; i >= 0 && p[j] - p[i] < distance; i--) keep[i] = false; for (let i = j + 1; i < p.length && p[i] - p[j] < distance; i++) keep[i] = false; } p = p.filter((_, i) => keep[i]); }
  return p;
}

// ---- tempo (analysis/tempo.py on tower/waves.py's three bands)
function onsetTempo(y) {
  const n = Math.max(1, Math.floor(y.length / 220)), B = [[20, 200], [200, 2500], [2500, 11000]].map(([lo, hi]) => range(BINS).filter((k) => k * SR / NFFT >= lo && k * SR / NFFT < hi)), out = B.map(() => new Float32Array(n));
  frames(y, NFFT, 220, 1024, n, hann(NFFT, false), false, (t, m) => B.forEach((ks, b) => { let s = 0; for (let k = ks[0], e = ks[ks.length - 1]; k <= e; k++) s += m[k] * m[k]; out[b][t] = Math.sqrt(s / ks.length); }));
  for (const o of out) { const ref = pct(o, 99.5) || 1; for (let i = 0; i < n; i++) o[i] = rint(clip(o[i] / ref, 0, 1) ** 0.75 * 255); }
  const env = new Float64Array(n - 1), [a, b, c] = out;
  for (let i = 0; i < n - 1; i++) env[i] = Math.max(0, a[i + 1] - a[i]) + 0.5 * Math.max(0, b[i + 1] + c[i + 1] - b[i] - c[i]);
  const md = median(env), fps = SR / 220; for (let i = 0; i < env.length; i++) env[i] = Math.max(0, env[i] - md);
  const sum = new Float64Array(48), cnt = new Float64Array(48);
  const score = (bpm) => {
    const p = fps * 60 / bpm; sum.fill(0); cnt.fill(0);
    let ph = 0; for (let i = 0; i < env.length; i++) { const k = (ph / p * 48) | 0; sum[k] += env[i]; cnt[k]++; ph = (i + 1) - Math.floor((i + 1) / p) * p; }
    const h = range(48).map((i) => sum[i] / Math.max(1, cnt[i])), g = range(48).map((i) => (h[i] + h[(i + 47) % 48] + h[(i + 1) % 48]) / 3);
    return Math.max(...g) / (mean(g) + 1e-9);
  };
  const coarse = arange(80, 160 + 1e-9, 0.05), s = coarse.map(score), b0 = coarse[argmax(s)], fine = arange(b0 - 0.1, b0 + 0.1 + 1e-9, 0.005), sf = fine.map(score);
  let best = fine[argmax(sf)]; if (Math.abs(best - rint(best)) < 0.03) best = rint(best);
  return [Math.round(best * 100) / 100, Math.round(Math.max(...sf) / median(s) * 100) / 100, outline(out)];
}
// the small waveform kept with a scan: 320 heights of 0 to 63 as characters (tower/waves.py, outline), from the three bands above
function outline([a, b, c]) {
  const n = a.length, h = range(n < 320 ? 0 : 320).map((k) => { let t = 0, i = Math.floor(k * n / 320); const s = i, e = Math.floor((k + 1) * n / 320); for (; i < e; i++) t += a[i] + b[i] + c[i]; return t / (e - s); }), top = Math.max(0, ...h);
  return top ? h.map((v) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[Math.floor(v / top * 63 + 0.5)]).join('') : '';
}

// ---- the beats (Beat This! small: its spectrogram, 30 s pieces, its simple peak picking)
async function beatThis(y, model, tick) {
  const T = 1 + Math.floor(y.length / 441), bank = melBank(513, 128, 30, 11000, false), sp = new Float32Array(T * 128);
  frames(y, 1024, 441, 512, T, hann(1024, true), true, (t, m) => { applyBank(bank, m, sp, t * 128); for (let i = t * 128; i < t * 128 + 128; i++) sp[i] = Math.log1p(1000 * sp[i] / 32); });
  const C = 1500, E = 6, starts = arange(-E, T - E, C - 2 * E); if (T > C - 2 * E) starts[starts.length - 1] = T - (C - E);
  const beat = new Float32Array(T).fill(-1000), down = new Float32Array(T).fill(-1000);
  const got = [];
  for (const s of starts) {
    const len = Math.min(C, T + E - s), x = new Float32Array(len * 128); x.set(sp.subarray(Math.max(s, 0) * 128, Math.min(s + C, T) * 128), Math.max(0, -s) * 128);
    got.push(await model(x, len)); if (tick) tick(got.length / starts.length);
  }
  for (let k = starts.length - 1; k >= 0; k--) { const s = starts[k], len = Math.min(C, T + E - s); beat.set(got[k].beat.subarray(E, len - E), s + E); down.set(got[k].downbeat.subarray(E, len - E), s + E); }
  const peaks = (v) => { const o = []; for (let i = 0; i < T; i++) { if (!(v[i] > 0)) continue; let mx = v[i]; for (let j = Math.max(0, i - 3); j <= Math.min(T - 1, i + 3); j++) mx = Math.max(mx, v[j]); if (mx === v[i]) o.push(i); }
    const r = []; let p = null, c = 1; for (const q of o) { if (p === null) p = q; else if (q - p <= 1) { c++; p += (q - p) / c; } else { r.push(p); p = q; c = 1; } } if (p !== null) r.push(p); return r.map((i) => i / 50); };
  const b = peaks(beat); let d = peaks(down); if (b.length) d = [...new Set(d.map((t) => b[argmax(b.map((u) => -Math.abs(u - t)))]))].sort((p, q) => p - q);
  return [b, d];
}

// ---- one steady grid (sections/own_grid.py)
const COUNTS = [2, 0.5, 1.5, 2 / 3, 4 / 3, 0.75], countOf = (bpm, o) => COUNTS.find((k) => Math.abs(bpm * k / o - 1) < 0.01);
const pmod = (a, b) => ((a % b) + b) % b;
function phasor(b, p) { let r = 0, i = 0; for (const t of b) { r += Math.cos(2 * Math.PI * t / p); i += Math.sin(2 * Math.PI * t / p); } return [r / b.length, i / b.length]; }
function fitGrid(b, bpm) {
  let p0 = bpm ? 60 / bpm : median(b.slice(1).map((t, i) => t - b[i]));
  if (!bpm) { const n = 1 + Math.floor(2 * 0.03 * (b[b.length - 1] - b[0]) / p0 * 20), ps = range(n).map((i) => p0 * (1 - 0.03 + 0.06 * i / (n - 1))); p0 = ps[argmax(ps.map((p) => Math.hypot(...phasor(b, p))))]; }
  let p = p0, z = phasor(b, p0), ph = Math.atan2(z[1], z[0]) / (2 * Math.PI) * p0;
  const miss = () => b.map((t) => t - (ph + rint((t - ph) / p) * p));
  for (let it = 0; it < (bpm ? 0 : 3); it++) {
    const k = b.map((t) => rint((t - ph) / p)), ok = range(b.length).filter((i) => Math.abs(b[i] - (ph + k[i] * p)) < 0.06); if (ok.length < 8) break;
    const mk = mean(ok.map((i) => k[i])), mb = mean(ok.map((i) => b[i])); let u = 0, v = 0; for (const i of ok) { u += (k[i] - mk) * (b[i] - mb); v += (k[i] - mk) ** 2; } p = u / v; ph = mb - p * mk;
  }
  if (!bpm && Math.abs(60 / p - rint(60 / p)) < 0.03) { const mid = b[b.length >> 1], p1 = 60 / rint(60 / p); ph += rint((mid - ph) / p) * p; p = p1; }
  const near = miss().filter((r) => Math.abs(r) < 0.06); if (near.length) ph += median(near);
  return [60 / p, pmod(ph, p), mean(miss().map((r) => Math.abs(r) < 0.04 ? 1 : 0))];
}
function decide(beats, downs, onsetBpm, conf, tag) {
  const heard = beats.length >= 8 && downs.length >= 4, onset = conf >= 2 ? onsetBpm : null; if (!heard && !onset) return null;
  const unsure = new Set(); let from = 'audio', [bpm, first, steady] = heard ? fitGrid(beats) : [onset, 0, 0];
  if (onset && Math.abs(bpm / onset - 1) > 0.005) { const c = countOf(bpm, onset), lost = steady < (c ? 0.5 : 0.8); if (lost || bpm < 70 || bpm > 180) { bpm = onset; if (!c) unsure.add('tempo'); } else if (!c) unsure.add('tempo'); }
  else if (!onset && steady < 0.8) { unsure.add('tempo'); if (tag && steady < 0.5) { bpm = tag; from = 'tag'; } }
  if (tag && Math.abs(tag / bpm - 1) > 0.01 && countOf(bpm, tag)) { const o = bpm * countOf(bpm, tag); if (!heard || fitGrid(beats, o)[2] >= fitGrid(beats, bpm)[2] - 0.1) bpm = o; }
  if (!heard) return { bpm, bar1: 0, steady: 0, bars: 0, from, unsure: [...unsure.add('bar 1')].sort() };
  [bpm, first, steady] = fitGrid(beats, bpm);
  const p = 60 / bpm, votes = [0, 0, 0, 0]; for (const d of downs) votes[pmod(rint((d - first) / p), 4)]++;
  const t = first + argmax(votes) * p, bar1 = t > 4 * p - 0.05 ? t - 4 * p : t, bars = Math.max(...votes) / downs.length;
  if (steady < 0.5) unsure.add('tempo'); if (bars < 0.6 || unsure.has('tempo')) unsure.add('bar 1');
  return { bpm, bar1, steady, bars, from, unsure: [...unsure].sort() };
}

// ---- features of every bar, for both the analysis and the section finder, from one pass over the song
const BANDS = [[20, 60], [60, 250], [250, 800], [800, 3000], [3000, 6000], [6000, 11000]], HZ = SR / NFFT;
const slice = (lo, hi) => { const a = Math.ceil(lo / HZ), b = Math.min(BINS, Math.ceil(hi / HZ)); return [a, b]; };
const sumOf = (x, [a, b]) => { let s = 0; for (let k = a; k < b; k++) s += x[k]; return s; };
function features(y, tick) {
  const F = 1 + Math.floor(y.length / HOP), F2 = Math.ceil(F / 2), win = hann(NFFT, true), f32 = (n) => new Float32Array(n);
  let top = 0, top2 = 0; frames(y, NFFT, HOP, 1024, F, win, false, (t, m) => { let x = 0; for (let k = 0; k < BINS; k++) if (m[k] > x) x = m[k]; if (x > top) top = x; if (!(t & 1) && x > top2) top2 = x; });
  tick && tick(0.12);
  const A = { F, total: f32(F), bands: BANDS.map(() => f32(F)), above: f32(F), vox: f32(F), hall: f32(F), hi: f32(F), lo: f32(F), mfcc: f32(F * 20), chroma: null };
  const L = { F: F2, total: f32(F2), bands: BANDS.map(() => f32(F2)), M: f32(F2 * 96), chroma: f32(F2 * 12), cen: f32(F2), flat: f32(F2), onset: f32(F2) };
  const bs = BANDS.map(([a, b]) => slice(a, b)), ab = slice(250, 1e9), vx = slice(300, 3500), ph = slice(6000, 1e9), pl = slice(30, 150), ft = slice(4000, 1e9);
  const D = dct(BINS, 20), db = new Float64Array(BINS), pw = new Float64Array(BINS), floor = 10 * Math.log10(Math.max(1e-10, top * top)) - 80, floor2 = 10 * Math.log10(Math.max(1e-10, top2 * top2)) - 80;
  const H2 = new Uint16Array(F * BINS), pit = [], mag = [], h2 = new Float64Array(BINS), bank = melBank(BINS, 96, 0, SR / 2, true), C0 = chromaBank(0), prev = f32(BINS), cur = f32(BINS), pmn = Math.ceil(150 / HZ), pmx = Math.ceil(4000 / HZ);
  const chr = (W, x, out, o) => { let mx = 0; for (let c = 0; c < 12; c++) { let s = 0; const q = c * BINS; for (let k = 0; k < BINS; k++) s += W[q + k] * x[k]; out[o + c] = s; if (s > mx) mx = s; } if (mx >= TINY) for (let c = 0; c < 12; c++) out[o + c] /= mx; };
  const split = new Hpss(BINS, 31, 2, (t, S, H, P) => {
    let tot = 0; for (let k = 0; k < BINS; k++) { const v = S[k] * S[k]; pw[k] = v; tot += v; db[k] = Math.max(10 * Math.log10(Math.max(1e-10, v)), floor); }
    A.total[t] = tot + 1e-12; bs.forEach((b, i) => { A.bands[i][t] = sumOf(pw, b); });
    for (let c = 0; c < 20; c++) { let s = 0; const q = c * BINS; for (let k = 0; k < BINS; k++) s += D[q + k] * db[k]; A.mfcc[t * 20 + c] = s; }
    const above = sumOf(pw, ab) + 1e-12; let hs = 0, hm = 0, q = t * BINS;
    for (let k = 0; k < BINS; k++) { const v = H[k] * H[k]; h2[k] = v; hs += v; if (v > hm) hm = v; H2[q + k] = v > 1e-20 ? clip((Math.log2(v) + 67) * 600, 1, 65535) + 0.5 : 0; }
    A.hall[t] = hs; A.vox[t] = sumOf(h2, vx) / above;
    let s = 0; for (let k = ph[0]; k < ph[1]; k++) s += P[k] * P[k]; A.hi[t] = s; s = 0; for (let k = pl[0]; k < pl[1]; k++) s += P[k] * P[k]; A.lo[t] = s;
    for (let k = pmn; k < pmx; k++) { const v = h2[k]; if (v > h2[k - 1] && v >= h2[k + 1] && v > 0.1 * hm) { const a = h2[k + 1] + h2[k - 1] - 2 * v, b = (h2[k + 1] - h2[k - 1]) / 2, sh = Math.abs(b) < Math.abs(a) ? -b / a : 0; pit.push((k + sh) * HZ); mag.push(v + 0.5 * b * sh); } }
    if (!(t & 1)) {
      const u = t >> 1; L.total[u] = tot + 1e-12; bs.forEach((b, i) => { L.bands[i][u] = A.bands[i][t]; }); applyBank(bank, pw, L.M, u * 96); chr(C0, pw, L.chroma, u * 12);
      let a = 0, c = 0; for (let k = 0; k < BINS; k++) { a += S[k]; c += S[k] * k * HZ; } L.cen[u] = a >= TINY ? c / a : c;
      let g = 0, m = 0; for (let k = ft[0]; k < ft[1]; k++) { const v = Math.max(1e-10, pw[k]); g += Math.log(v); m += v; } const nn = ft[1] - ft[0]; L.flat[u] = Math.exp(g / nn) / (m / nn);
      let on = 0; for (let k = 0; k < BINS; k++) { cur[k] = Math.max(10 * Math.log10(Math.max(1e-10, pw[k])), floor2); if (u && cur[k] > prev[k]) on += cur[k] - prev[k]; } prev.set(cur);
      const at = u + 2; if (u && at < F2) L.onset[at] = on / BINS;      // librosa shifts by n_fft / (2 hop) = 2 frames
    }
    if (tick && !(t & 1023)) tick(0.12 + 0.78 * t / F);
  });
  frames(y, NFFT, HOP, 1024, F, win, false, (t, m) => split.push(m)); split.end();
  // chroma needs the song's tuning first, so it is done last, from the harmonic part kept in 16 bits
  let tun = 0; if (pit.length) { const th = median(mag), cnt = new Uint32Array(12), n = 12; for (let i = 0; i < pit.length; i++) if (mag[i] >= th) { let r = pmod(n * Math.log2(pit[i] / 27.5), 1); if (r >= 0.5) r -= 1; const e = Math.min(99, Math.floor((r + 0.5) * 100)); (A.hist = A.hist || new Uint32Array(100))[e]++; } tun = -0.5 + argmax(A.hist) / 100; }
  A.tuning = tun; A.chroma = f32(F * 12); const W = chromaBank(tun), lut = Float64Array.from({ length: 65536 }, (_, i) => i ? 2 ** (i / 600 - 67) : 0);
  for (let t = 0; t < F; t++) { const q = t * BINS; for (let k = 0; k < BINS; k++) h2[k] = lut[H2[q + k]]; chr(W, h2, A.chroma, t * 12); }
  // the section finder's split, on its 96 bands
  L.H = f32(F2 * 96); L.P = f32(F2 * 96); const s2 = new Hpss(96, 17, 1, (t, S, H, P) => { L.H.set(H, t * 96); L.P.set(P, t * 96); }); for (let t = 0; t < F2; t++) s2.push(L.M.subarray(t * 96, t * 96 + 96)); s2.end();
  let mt = 0; for (const v of L.M) if (v > mt) mt = v; const fl = 10 * Math.log10(Math.max(1e-10, mt)) - 80, D2 = dct(96, 20); L.mfcc = f32(F2 * 20);
  for (let t = 0; t < F2; t++) for (let c = 0; c < 20; c++) { let s = 0; for (let k = 0; k < 96; k++) s += D2[c * 96 + k] * Math.max(fl, 10 * Math.log10(Math.max(1e-10, L.M[t * 96 + k]))); L.mfcc[t * 20 + c] = s; }
  const mf = range(96).map((i) => melHz(hzMel(SR / 2) * i / 95)), ix = (f) => range(96).filter((i) => f(mf[i])), iA = ix((f) => f >= 250), iV = ix((f) => f >= 300 && f < 3500), iH = ix((f) => f >= 6000), iL = ix((f) => f >= 30 && f < 150), pick = (X, is) => Float32Array.from({ length: F2 }, (_, t) => { let s = 0; for (const i of is) s += X[t * 96 + i]; return s; });
  const all = range(96), aM = pick(L.M, iA), hv = pick(L.H, iV); L.vox = hv.map((v, t) => v / (aM[t] + 1e-12)); L.hi = pick(L.P, iH); L.lo = pick(L.P, iL); L.hall = pick(L.H, all); L.mtot = pick(L.M, all).map((v) => v + 1e-12);
  delete L.M; delete L.H; delete L.P; return { A, L };
}
function barsOf(X, downs, duration, fps) {
  const out = [], n = downs.length, e = [...downs, 2 * downs[n - 1] - downs[n - 2]], sum = (v, a, b) => { let s = 0; for (let i = a; i < Math.min(b, v.length); i++) s += v[i]; return s; };
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, e[i]), b = Math.min(duration, e[i + 1]); if (b - a < 0.25) continue;
    const fa = Math.trunc(a * fps), fb = Math.max(fa + 1, Math.trunc(b * fps)), m = Math.min(fb, X.F) - fa, st = sum(X.total, fa, fb), vec = (v, w) => range(w).map((c) => { let s = 0; for (let t = fa; t < fa + m; t++) s += v[t * w + c]; return s / m; });
    out.push({ start: e[i], rms_db: 10 * Math.log10(st / m + 1e-12), bands: X.bands.map((v) => sum(v, fa, fb) / st), vox: sum(X.vox, fa, fb) / m, harm: sum(X.hall, fa, fb) / (X.mtot ? sum(X.mtot, fa, fb) : st), kick: sum(X.lo, fa, fb) / m, hats: sum(X.hi, fa, fb) / m, chroma: vec(X.chroma, 12), mfcc: vec(X.mfcc, 20) });
  }
  return out;
}
function matrix(bars) { const X = bars.map((b) => [...b.mfcc.slice(1, 13).map((v) => v / 50), ...b.chroma.map((v) => v * 2), ...b.bands.map((v) => Math.log1p(v * 20)), b.rms_db / 20]); for (let c = 0; c < X[0].length; c++) { const col = X.map((r) => r[c]), m = mean(col), s = std(col) + 1e-6; X.forEach((r) => { r[c] = (r[c] - m) / s; }); } return X; }
const norm = (r) => Math.sqrt(r.reduce((s, v) => s + v * v, 0)), dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }, unit = (X) => X.map((r) => { const l = norm(r) + 1e-9; return r.map((v) => v / l); });
function novelty(X, k) { const N = unit(X), n = X.length, S = N.map((a) => N.map((b) => dot(a, b))), h = hann(2 * k, false), at = (i) => clip(i - k, 0, n - 1), v = range(n).map((i) => { let s = 0; for (let a = 0; a < 2 * k; a++) for (let b = 0; b < 2 * k; b++) s += S[at(i + a)][at(i + b)] * h[a] * h[b] * ((a < k) === (b < k) ? 1 : -1); return Math.max(0, s); }), m = Math.max(...v) + 1e-9; return v.map((x) => x / m); }
function phraseOffset(nov, first) { let best = -1, bo = 0; for (let o = 0; o < 8; o++) { let s = 0; nov.forEach((v, i) => { const r = pmod(i - first - o, 8); if (r === 0) s += v; else if (r === 4) s += 0.5 * v; }); if (s > best * 1.05) { best = s; bo = o; } } return bo; }

// ---- the section finder (sections/labeller.py)
const slope = (v) => { if (v.length < 2) return 0; const c = (v.length - 1) / 2, m = mean(v); let a = 0, b = 0; v.forEach((x, i) => { a += (i - c) * (x - m); b += (i - c) ** 2; }); return a / (b + 1e-9); };
const zs = (v) => { const md = median(v), q = (pct(v, 75) - pct(v, 25)) || std(v) || 1; return v.map((x) => (x - md) / (q / 1.35 + 1e-9)); };
function findSections(L, lines, duration) {
  const fps = SR / 512, bars = barsOf(L, lines.filter((d) => d < duration - 0.5), duration, fps), n = bars.length, mask = new Float32Array(L.F); findPeaks(L.onset, pct(L.onset, 70), 1).forEach((i) => { mask[i] = 1; });
  const f = { energy: [], kick: [], bass: [], hats: [], vocal: [], bright: [], flat: [], dens: [] }, avg = (v, a, b) => mean(v.subarray(a, b));
  bars.forEach((b, i) => {
    const a = b.start, e = i + 1 < n ? bars[i + 1].start : Math.min(duration, a + (a - bars[i - 1].start)), fa = Math.trunc(Math.max(0, a) * fps), fb = Math.max(fa + 1, Math.trunc(e * fps));
    f.energy.push(b.rms_db); f.kick.push(Math.log1p(b.kick * 1e3)); f.bass.push(b.rms_db + 10 * Math.log10(b.bands[0] + b.bands[1] + 1e-9)); f.hats.push(Math.log1p(b.hats * 1e3)); f.vocal.push(b.vox);
    f.bright.push(avg(L.cen, fa, fb)); f.flat.push(avg(L.flat, fa, fb)); f.dens.push(avg(mask, fa, fb) * Math.min(fb, L.F) - fa * avg(mask, fa, fb)); f.dens[i] /= Math.max(1e-3, (fb - fa) / fps);
  });
  const arr = {}; for (const k in f) arr[k] = zs(f[k]); arr.riser = arr.bright.map((v, i) => (v + arr.dens[i] + arr.flat[i]) / 3);
  const drive = range(n).map((i) => arr.kick[i] + arr.bass[i] + 0.5 * arr.energy[i]), jump = (i) => { const b = drive.slice(Math.max(0, i - 2), i), a = drive.slice(i, i + 2); return a.length && b.length ? mean(a) - mean(b) : 0; };
  const X = matrix(bars), n4 = novelty(X, 4), n8 = novelty(X, 8), nov = n4.map((v, i) => Math.max(v * 0.8, n8[i])), ph0 = phraseOffset(nov, 0), J = range(n).map((i) => Math.abs(jump(i))), j95 = pct(J, 95) + 1e-9;
  const prior = (i) => { const r = i - ph0; return r % 16 === 0 ? 1 : r % 8 === 0 ? 0.85 : r % 4 === 0 ? 0.6 : r % 2 === 0 ? 0.4 : 0.3; }, score = nov.map((v, i) => (0.6 * v + 0.4 * clip(J[i] / j95, 0, 1.5)) * prior(i)); score[0] = 0;
  const cand = new Set(findPeaks(score, 0.16, 4)); for (let i = 2; i < n - 1; i++) if (jump(i) > 2 && arr.kick[i] > -0.5 && arr.kick[i - 1] < -0.8 && ![...cand].some((c) => Math.abs(i - c) < 2)) cand.add(i);
  const bn = [0, ...[...cand].filter((c) => c > 0 && c < n).sort((a, b) => a - b)], edges = [...bn, n], segs = bn.map((a, i) => [a, edges[i + 1]]);
  const stat = (a, b) => { const o = { bars: b - a }; for (const k of ['energy', 'kick', 'bass', 'hats', 'vocal', 'riser']) o[k] = mean(arr[k].slice(a, b)); o.slope = slope(arr.riser.slice(a, b)); return o; }, st = segs.map(([a, b]) => stat(a, b)), N = unit(X), ms = segs.map(([a, b]) => N[0].map((_, c) => mean(N.slice(a, b).map((r) => r[c]))));
  const rep = ms.map((m, i) => { const s = ms.filter((_, j) => Math.abs(j - i) > 1).map((o) => dot(m, o) / (norm(m) * norm(o) + 1e-9)); return sig(12 * ((s.length ? Math.max(...s) : 0) - 0.8)); });
  let out = segs.map(([a, b], i) => {
    const s = st[i], prev = st[i - 1], nxt = st[i + 1], { energy: E, kick: K, bass: B, vocal: V, slope: R } = s, full = sig(3 * (K + 0.5)) * sig(3 * (B + 0.5)), nd = nxt ? sig(3 * (nxt.kick + 0.5)) * sig(2 * (nxt.energy - E)) : 0.3;
    let lead = 0; if (prev) for (const p of [prev, ...(st[i - 2] && prev.bars <= 4 ? [st[i - 2]] : [])]) lead = Math.max(lead, 1 - sig(3 * (p.kick + 0.8)), 0.8 * sig(10 * p.slope - 0.5));
    const sc = { drop: full * (0.45 + 0.55 * sig(2 * E)) * (0.3 + 0.7 * lead) * (0.6 + 0.4 * sig(1.5 * (a ? jump(a) : 0))), groove: full * (0.75 - 0.35 * sig(2 * E)), breakdown: (1 - sig(3 * (K + 0.8))) * (1 - 0.8 * sig(10 * R - 1)), build: (1 - 0.6 * sig(2 * K)) * sig(10 * R - 0.5) * (0.3 + 0.7 * nd) * (s.bars <= 32 ? 1 : 0.5), vocal: 0.85 * sig(3 * (V - 0.8)) * (1 - 0.5 * full * sig(2 * E)) * (0.45 + 0.55 * sig(3 * (K + 0.8))), hook: 0.9 * rep[i] * sig(2 * E) * sig(2 * (V - 0.3)), intro: i ? 0 : 0.95 * (1 - 0.6 * sig(3 * (E - 0.5))), outro: i === segs.length - 1 ? 0.9 * (1 - 0.5 * sig(3 * (E - 0.5))) : 0, transition: s.bars <= 2 ? 0.9 : s.bars <= 4 ? 0.35 : 0 };
    return { a, b, label: Object.entries(sc).reduce((x, y) => y[1] > x[1] ? y : x)[1] >= 0.3 ? Object.entries(sc).reduce((x, y) => y[1] > x[1] ? y : x)[0] : 'unclassified' };
  });
  for (let i = 0; i < out.length; i++) {
    const s = out[i], p = out[i - 1]; if (s.label !== 'drop' || !i || p.label === 'build') continue; let best = null;
    for (const len of [16, 8, 4]) { const a = s.a - len; if (a <= p.a || a < 1) continue; const r = slope(arr.riser.slice(a, s.a)) + 0.5 * (mean(arr.riser.slice(a, s.a)) - mean(arr.riser.slice(p.a, a))); if (r > 0.12 && (!best || r > best[1] * 1.15)) best = [a, r]; }
    if (best) { p.b = best[0]; out.splice(i, 0, { a: best[0], b: s.a, label: 'build' }); i++; } else if (['breakdown', 'groove', 'unclassified'].includes(p.label) && slope(arr.riser.slice(p.a, p.b)) > 0.1 && p.b - p.a <= 16) p.label = 'build';
  }
  const res = []; for (const s of out) { const r = res[res.length - 1]; if (r && r.label === s.label && s.label !== 'transition') r.b = s.b; else res.push({ ...s }); }
  return res.map((s) => ({ start_s: Math.round(Math.max(0, bars[s.a].start) * 1000) / 1000, label: s.label, bars: s.b - s.a }));
}

// ---- the full record (analysis/analyze.py)
function record(A, bpm, bar1, duration, starts) {
  const len = 240 / bpm, first = bar1 > 0.05 ? bar1 - Math.ceil((bar1 - 0.05) / len) * len : bar1, bars = barsOf(A, arange(first, duration, len), duration, SR / HOP), n = bars.length, st = bars.map((b) => b.start), near = (t) => argmax(st.map((s) => -Math.abs(s - t))), ffb = near(bar1), X = matrix(bars), nov = novelty(X, 8), ph0 = ffb + phraseOffset(nov, ffb), N = unit(X);
  const bounds = [...new Set([0, ...starts.map(near).filter((k) => k > ffb)])].sort((a, b) => a - b), edges = [...bounds, n], R = (v, d) => Math.round(v * 10 ** d) / 10 ** d;
  const cols = { energy: bars.map((b) => b.rms_db), bass: bars.map((b) => b.bands[0] + b.bands[1]), drums: bars.map((b) => Math.log1p(b.kick * 1e3) + Math.log1p(b.hats * 1e3)), vocal: bars.map((b) => b.vox) }, z = (k, v) => (v - mean(cols[k])) / (std(cols[k]) + 1e-12);
  const sections = bounds.map((a, i) => {
    const b = edges[i + 1], g = bars.slice(a, b), av = (k) => mean(g.map((x) => x[k])), d = { energy: z('energy', av('rms_db')), bass: z('bass', mean(cols.bass.slice(a, b))), drums: z('drums', Math.log1p(av('kick') * 1e3) + Math.log1p(av('hats') * 1e3)), vocal: z('vocal', av('vox')) }, fl = { drums: d.drums > -0.5, bass: d.bass > -0.4, vocal_heavy: d.vocal > 0.6 }, loops = [], vm = (k) => g[0][k].map((_, c) => mean(g.map((x) => x[k][c])));
    for (const L of [8, 4]) for (let s = a; s < b - L + 1; s++) { if (pmod(s - ph0, 4)) continue; const blk = N.slice(s, s + L), m = blk[0].map((_, c) => mean(blk.map((r) => r[c]))), l = norm(m) + 1e-9, stab = mean(blk.map((r) => dot(r, m))) / l, seam = dot(N[s + L - 1], N[s > 0 ? s - 1 : s]), cont = dot(N[s + L < n ? s + L : s + L - 1], m) / l; loops.push({ start_bar: s - ffb + 1, length: L, score: R(0.5 * stab + 0.3 * seam + 0.2 * cont, 3), stability: R(stab, 3), seam: R(seam, 3), start_s: R(st[s], 2) }); }
    loops.sort((p, q) => q.score - p.score);
    return { index: i + 1, start_bar: a - ffb + 1, bars: b - a, start_s: R(st[a], 2), end_s: R(b < n ? st[b] : duration, 2), label: d.energy < -1.5 ? 'Fade' : !fl.drums ? 'Breakdown' : !fl.bass ? 'Bass out' : d.energy > 0.5 ? 'Peak' : 'Groove', metrics: Object.fromEntries(Object.entries(d).map(([k, v]) => [k, R(v, 2)])), flags: fl, tonal: R(av('harm'), 4), vocal_abs: R(av('vox'), 4), rms_abs: R(av('rms_db'), 2), chroma: vm('chroma').map((v) => R(v, 4)), mfcc: vm('mfcc').map((v) => R(v, 3)), loops: loops.slice(0, 3) };
  });
  return { bpm: R(bpm, 3), duration: R(duration, 2), grid_start_s: R(st[ffb], 3), bar_len_s: R(len, 4), n_bars: n, first_full_bar: ffb, sections, bar_energy: bars.map((b) => R(b.rms_db, 1)), bar_vocal: bars.map((b) => R(b.vox, 4)), bar_bass: cols.bass.map((v) => R(v, 4)), novelty: nov.map((v) => R(v, 3)), grid: { bpm: R(bpm, 3), bar1_s: R(bar1, 4), phrase_start_bar: ph0 - ffb + 1 } };
}

const MIN_S = 60, MAX_S = 20 * 60;               // tower/measured.py: shorter is a sound sample, longer a recorded set
const notASong = (d) => d < MIN_S ? 'Shorter than a minute: taken for a sound sample.' : d > MAX_S ? 'Longer than 20 minutes: taken for a recorded set, not a song.' : null;
// what a song's energy is worked out from, against the whole library (analysis/energy.py parts)
function parts(rec) { const e = [...rec.bar_energy].sort((a, b) => a - b), bars = (f) => rec.sections.reduce((n, s) => n + (f(s.flags) ? s.bars : 0), 0); return { loud: mean(e.slice(e.length >> 1)), full: bars((f) => f.bass && f.drums) / Math.max(1, bars(() => 1)) }; }

async function scan(y, model, tick = () => {}, tag = null) {
  const now = () => performance.now(), ms = {}, duration = y.length / SR; let t = now(); const lap = (k) => { ms[k] = Math.round(now() - t); t = now(); };
  const no = notASong(duration); if (no) return { error: no, ms };
  tag = parseFloat(String(tag).replace(',', '.')); if (!(tag >= 50 && tag <= 220)) tag = null;
  const [onset, conf, wave] = onsetTempo(y); lap('tempo'); tick('beats', 0);
  const [beats, downbeats] = await beatThis(y, model, (p) => tick('beats', p)); lap('beats');
  const g = decide(beats, downbeats, onset, conf, tag); if (!g) return { error: 'The beat is too faint to tell the BPM.', ms };
  const { A, L } = features(y, (p) => tick('sound', p)); lap('sound');
  const secs = findSections(L, arange(g.bar1, duration, 240 / g.bpm), duration); lap('sections');
  const rec = record(A, g.bpm, g.bar1, duration, secs.map((s) => s.start_s)), e = parts(rec), R = (v, d) => Math.round(v * 10 ** d) / 10 ** d; lap('record');
  rec.bpm_hint = g.bpm; Object.assign(rec.grid, { source: 'own', syndicate_bar1_s: null, steady: R(g.steady, 3), bars: R(g.bars, 3), unsure: g.unsure });
  return { grid: g, rec, measured: { duration: rec.duration, bpm: R(g.bpm, 2), conf, bpm_from: g.from, unsure: g.unsure, loud: R(e.loud, 3), full: R(e.full, 4), wave, cuts: rec.sections.map((s) => R(s.start_s, 1)) }, ms };
}
if (typeof module !== 'undefined') module.exports = { scan, notASong };
