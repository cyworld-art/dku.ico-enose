// rPPG 신호처리 — 안드로이드 앱(Kotlin)·MATLAB 구현과 같은 알고리즘의 브라우저 버전 (가상 실험용)

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function gaussian(rand) {
  const u = Math.max(rand(), 1e-12), v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** 합성 얼굴 ROI 평균 RGB. 반환: {t, R, G, B, beats} (카메라 프레임 시각 t는 불규칙) */
export function synthesize({ hr = 72, dur = 20, fps = 30, noise = 0.1, pulsePct = 0.4, motionPct = 0, seed = 1 }) {
  const rand = mulberry32(seed);
  const mrr = 60 / hr;
  const beats = [];
  let tb = 0.2, k = 0;
  while (tb < dur + 1) {
    beats.push(tb);
    tb += mrr + 0.03 * gaussian(rand) * mrr + 0.04 * Math.sin(++k * 0.9) * mrr;
  }
  const t = [], R = [], G = [], B = [];
  const base = [170, 120, 100];
  const rel = [0.33 / 0.77, 1, 0.53 / 0.77].map(r => r * pulsePct / 100);
  let tf = 0;
  const dt = 1 / fps;
  while (tf <= dur) {
    let p = 0;
    for (const b of beats) {
      const d = tf - b;
      if (d > -0.5 && d < 1) p += Math.exp(-((d / 0.08) ** 2)) + 0.4 * Math.exp(-(((d - 0.3) / 0.1) ** 2));
    }
    // 움직임(이색성 반사 모델): ① 밝기 변화 I(t) — 모든 채널 공통 ② 백색 정반사 s(t) — 광원색(백색) 성분 가산
    const m = (motionPct / 100) * (Math.sin(2 * Math.PI * 1.1 * tf + 0.7) + 0.7 * Math.sin(2 * Math.PI * 1.7 * tf));
    const illum = 1 + 0.02 * Math.sin(2 * Math.PI * 0.07 * tf) + m;
    const spec = 40 * Math.max(0, m);
    t.push(tf);
    R.push(illum * (base[0] * (1 + rel[0] * p) + spec) + noise * gaussian(rand));
    G.push(illum * (base[1] * (1 + rel[1] * p) + spec) + noise * gaussian(rand));
    B.push(illum * (base[2] * (1 + rel[2] * p) + spec) + noise * gaussian(rand));
    tf += dt * (0.85 + 0.3 * rand()); // 프레임 간격 지터 ±15%
  }
  return { t, R, G, B, beats };
}

export function resample(t, v, fs) {
  const n = Math.floor((t[t.length - 1] - t[0]) * fs);
  const tStart = t[t.length - 1] - (n - 1) / fs;
  const out = new Array(n);
  let j = 0;
  for (let k = 0; k < n; k++) {
    const tk = tStart + k / fs;
    while (j < t.length - 2 && t[j + 1] < tk) j++;
    const a = t[j + 1] > t[j] ? Math.min(1, Math.max(0, (tk - t[j]) / (t[j + 1] - t[j]))) : 0;
    out[k] = v[j] + a * (v[j + 1] - v[j]);
  }
  return out;
}

const std = a => {
  const m = a.reduce((s, x) => s + x, 0) / a.length;
  return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / a.length);
};

export function pos(R, G, B, fs) {
  const n = R.length, L = Math.floor(1.6 * fs), H = new Array(n).fill(0);
  for (let e = L - 1; e < n; e++) {
    const s = e - L + 1;
    let mr = 0, mg = 0, mb = 0;
    for (let i = s; i <= e; i++) { mr += R[i]; mg += G[i]; mb += B[i]; }
    mr /= L; mg /= L; mb /= L;
    const s1 = [], s2 = [];
    for (let i = s; i <= e; i++) {
      const cr = R[i] / mr, cg = G[i] / mg, cb = B[i] / mb;
      s1.push(cg - cb); s2.push(-2 * cr + cg + cb);
    }
    const sd2 = std(s2), a = sd2 > 1e-12 ? std(s1) / sd2 : 0;
    const h = s1.map((x, i) => x + a * s2[i]);
    const mh = h.reduce((p, x) => p + x, 0) / L;
    for (let i = 0; i < L; i++) H[s + i] += h[i] - mh;
  }
  return H;
}

function biquad(type, fc, fs) {
  const Q = Math.SQRT1_2, w0 = 2 * Math.PI * fc / fs, al = Math.sin(w0) / (2 * Q), c = Math.cos(w0), a0 = 1 + al;
  const b = type === 'lp' ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : [(1 + c) / 2, -(1 + c), (1 + c) / 2];
  return { b: b.map(x => x / a0), a: [1, -2 * c / a0, (1 - al) / a0] };
}

function applyBq({ b, a }, x) {
  const y = new Array(x.length);
  let x1 = x[0], x2 = x1;
  const dc = (b[0] + b[1] + b[2]) / (a[0] + a[1] + a[2]);
  let y1 = x1 * dc, y2 = y1;
  for (let i = 0; i < x.length; i++) {
    const v = b[0] * x[i] + b[1] * x1 + b[2] * x2 - a[1] * y1 - a[2] * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
  }
  return y;
}

const filtfilt = (bq, x) => applyBq(bq, applyBq(bq, x).reverse()).reverse();

export function bandpass(x, fs, lo, hi) {
  return filtfilt(biquad('lp', hi, fs), filtfilt(biquad('hp', lo, fs), x));
}

/** Hann + 0.5–4 Hz DFT. 반환 {f0, snr, freqs, power} */
export function spectralPeak(x, fs, lo = 0.7, hi = 3.0) {
  const n = x.length;
  const w = x.map((v, i) => v * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (n - 1))));
  const freqs = [], power = [];
  for (let k = 0; k <= 350; k++) {
    const f = 0.5 + 0.01 * k, om = 2 * Math.PI * f / fs;
    let re = 0, im = 0;
    for (let i = 0; i < n; i++) { re += w[i] * Math.cos(om * i); im -= w[i] * Math.sin(om * i); }
    freqs.push(f); power.push(re * re + im * im);
  }
  let best = -1;
  for (let k = 0; k < freqs.length; k++) {
    if (freqs[k] < lo || freqs[k] > hi) continue;
    if (best < 0 || power[k] > power[best]) best = k;
  }
  let f0 = freqs[best];
  if (best > 0 && best < freqs.length - 1) {
    const A = power[best - 1], Bv = power[best], C = power[best + 1], d = A - 2 * Bv + C;
    if (Math.abs(d) > 1e-20) f0 += 0.01 * Math.max(-0.5, Math.min(0.5, 0.5 * (A - C) / d));
  }
  let sig = 0, noise = 0;
  freqs.forEach((f, k) => {
    if (Math.abs(f - f0) <= 0.1 || Math.abs(f - 2 * f0) <= 0.2) sig += power[k]; else noise += power[k];
  });
  return { f0, snr: noise > 0 ? 10 * Math.log10(sig / noise) : 99, freqs, power };
}

/** 가상 실험 전체 파이프라인: POS vs 녹색 단일 채널 비교 */
export function runPipeline(params) {
  const fs = 30;
  const raw = synthesize(params);
  const R = resample(raw.t, raw.R, fs), G = resample(raw.t, raw.G, fs), B = resample(raw.t, raw.B, fs);
  const posBvp = bandpass(pos(R, G, B, fs), fs, 0.7, 3.0);
  const mg = G.reduce((s, x) => s + x, 0) / G.length;
  const gBvp = bandpass(G.map(x => x / mg - 1), fs, 0.7, 3.0);
  const sp = spectralPeak(posBvp, fs), sg = spectralPeak(gBvp, fs);
  const trueRr = [];
  for (let i = 1; i < raw.beats.length; i++) trueRr.push(raw.beats[i] - raw.beats[i - 1]);
  const trueHr = 60 / (trueRr.reduce((s, x) => s + x, 0) / trueRr.length);
  return { raw, fs, R, G, B, posBvp, gBvp, sp, sg, trueHr };
}
