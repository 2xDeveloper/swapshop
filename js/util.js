// SwapShop - shared helpers
'use strict';

const U = {};

U.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
U.lerp = (a, b, t) => a + (b - a) * t;
U.smoothstep = (a, b, x) => {
  const t = U.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

let _uid = 1;
U.uid = () => _uid++;

U.makeCanvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  c._uid = U.uid();
  return c;
};
U.ctx = (c) => c.getContext('2d', { willReadFrequently: true });
U.cloneCanvas = (src) => {
  const c = U.makeCanvas(src.width, src.height);
  c.getContext('2d').drawImage(src, 0, 0);
  return c;
};

// Seeded random (xorshift32)
U.rng = (seed) => {
  let s = seed >>> 0 || 0x9e3779b9;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
};
// Stable per-pixel gaussian-ish noise in [-1.7, 1.7]
U.hashNoise = (x, y, seed) => {
  let h = (x * 374761393 + y * 668265263 + seed * 2246822519) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  const a = (h & 0xffff) / 65535,
    b = (h >>> 16) / 65535;
  return (a + b - 1) * 1.732;
};

// ---- colors
U.hexToRgb = (hex) => {
  hex = hex.replace('#', '');
  if (hex.length === 3)
    hex = hex
      .split('')
      .map((c) => c + c)
      .join('');
  const n = parseInt(hex, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
U.rgbToHex = (r, g, b) =>
  '#' + [r, g, b].map((v) => U.clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
U.lum = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;

// ---- affine matrices [a,b,c,d,e,f] (canvas style)
U.mMul = (m, n) => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];
U.mApply = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

// ---- homography 3x3 [h0..h8], maps (x,y) -> ((h0x+h1y+h2)/w, (h3x+h4y+h5)/w), w = h6x+h7y+h8
U.hApply = (H, x, y) => {
  const w = H[6] * x + H[7] * y + H[8];
  return [(H[0] * x + H[1] * y + H[2]) / w, (H[3] * x + H[4] * y + H[5]) / w];
};
U.affineToH = (m) => [m[0], m[2], m[4], m[1], m[3], m[5], 0, 0, 1];
U.hInv = (H) => {
  const [a, b, c, d, e, f, g, h, i] = H;
  const A = e * i - f * h,
    B = -(d * i - f * g),
    C = d * h - e * g;
  const det = a * A + b * B + c * C || 1e-12;
  return [
    A / det,
    -(b * i - c * h) / det,
    (b * f - c * e) / det,
    B / det,
    (a * i - c * g) / det,
    -(a * f - c * d) / det,
    C / det,
    -(a * h - b * g) / det,
    (a * e - b * d) / det,
  ];
};
U.hMul = (A, B) => {
  const o = new Array(9);
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++) o[r * 3 + c] = A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c];
  return o;
};
U.hMulTranslate = (tx, ty, H) => {
  // T * H
  return [
    H[0] + tx * H[6],
    H[1] + tx * H[7],
    H[2] + tx * H[8],
    H[3] + ty * H[6],
    H[4] + ty * H[7],
    H[5] + ty * H[8],
    H[6],
    H[7],
    H[8],
  ];
};
// Solve homography from 4 src points to 4 dst points
U.hFromPoints = (src, dst) => {
  const A = [],
    bv = [];
  for (let k = 0; k < 4; k++) {
    const [x, y] = src[k],
      [X, Y] = dst[k];
    A.push([x, y, 1, 0, 0, 0, -x * X, -y * X]);
    bv.push(X);
    A.push([0, 0, 0, x, y, 1, -x * Y, -y * Y]);
    bv.push(Y);
  }
  const s = U.solve(A, bv);
  if (!s) return null;
  return [s[0], s[1], s[2], s[3], s[4], s[5], s[6], s[7], 1];
};
U.solve = (A, b) => {
  const n = b.length;
  const M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-12) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((r, i) => r[n] / r[i]);
};

// point in convex/concave quad
U.pointInPoly = (pts, x, y) => {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i],
      [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi || 1e-9) + xi) inside = !inside;
  }
  return inside;
};

// ---- mask helpers (Uint8Array w*h, 0/1)
U.dilate = (m, w, h, r) => {
  if (r <= 0) return m.slice();
  // separable max (square), r iterations collapsed via running window
  const tmp = new Uint8Array(w * h),
    out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let last = -1e9;
    for (let x = 0; x < w; x++) {
      if (m[row + x]) last = x;
      if (x - last <= r) tmp[row + x] = 1;
    }
    last = 1e9;
    for (let x = w - 1; x >= 0; x--) {
      if (m[row + x]) last = x;
      if (last - x <= r) tmp[row + x] = 1;
    }
  }
  for (let x = 0; x < w; x++) {
    let last = -1e9;
    for (let y = 0; y < h; y++) {
      if (tmp[y * w + x]) last = y;
      if (y - last <= r) out[y * w + x] = 1;
    }
    last = 1e9;
    for (let y = h - 1; y >= 0; y--) {
      if (tmp[y * w + x]) last = y;
      if (last - y <= r) out[y * w + x] = 1;
    }
  }
  return out;
};
U.maskBBox = (m, w, h) => {
  let x0 = w,
    y0 = h,
    x1 = -1,
    y1 = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (m[y * w + x]) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  return x1 < 0 ? null : { x0, y0, x1, y1 };
};

U.median = (arr) => {
  if (!arr.length) return 0;
  const a = Float64Array.from(arr).sort();
  return a[a.length >> 1];
};

// Otsu threshold for values in [0, maxV]
U.otsu = (vals, maxV) => {
  const bins = 256,
    hist = new Float64Array(bins);
  for (const v of vals) hist[Math.min(bins - 1, Math.floor((v / maxV) * (bins - 1)))]++;
  const total = vals.length;
  let sum = 0;
  for (let i = 0; i < bins; i++) sum += i * hist[i];
  let sumB = 0,
    wB = 0,
    best = 0,
    thr = 0;
  for (let i = 0; i < bins; i++) {
    wB += hist[i];
    if (!wB) continue;
    const wF = total - wB;
    if (!wF) break;
    sumB += i * hist[i];
    const mB = sumB / wB,
      mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > best) {
      best = between;
      thr = i;
    }
  }
  return ((thr + 0.5) / (bins - 1)) * maxV;
};

// yield so the UI can repaint; also works when the tab is in the background (no rAF there)
U.nextFrame = () =>
  new Promise((r) => {
    let done = false;
    const f = () => {
      if (!done) {
        done = true;
        r();
      }
    };
    requestAnimationFrame(() => setTimeout(f, 0));
    setTimeout(f, 80);
  });

U.debounce = (fn, ms) => {
  let t = 0;
  return (...a) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
};

U.loadImage = (src) =>
  new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = src;
  });

U.esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
