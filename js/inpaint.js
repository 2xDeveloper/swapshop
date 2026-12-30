// SwapShop - content-aware fill (multi-scale PatchMatch)
'use strict';

const Inpaint = {};

// Smooth fill of hole pixels from the surroundings (push-pull pyramid). img: Float32 w*h*3
Inpaint.pushPull = function pushPull(img, hole, w, h) {
  let any = false;
  for (let i = 0; i < w * h; i++)
    if (hole[i]) {
      any = true;
      break;
    }
  if (!any) return;
  if (w === 1 && h === 1) {
    img[0] = img[1] = img[2] = 128;
    return;
  }
  const w2 = Math.ceil(w / 2),
    h2 = Math.ceil(h / 2);
  const c = new Float32Array(w2 * h2 * 3),
    ch = new Uint8Array(w2 * h2);
  for (let y2 = 0; y2 < h2; y2++)
    for (let x2 = 0; x2 < w2; x2++) {
      let r = 0,
        g = 0,
        b = 0,
        n = 0;
      for (let dy = 0; dy < 2; dy++)
        for (let dx = 0; dx < 2; dx++) {
          const x = x2 * 2 + dx,
            y = y2 * 2 + dy;
          if (x >= w || y >= h) continue;
          const i = y * w + x;
          if (hole[i]) continue;
          r += img[i * 3];
          g += img[i * 3 + 1];
          b += img[i * 3 + 2];
          n++;
        }
      const j = y2 * w2 + x2;
      if (n) {
        c[j * 3] = r / n;
        c[j * 3 + 1] = g / n;
        c[j * 3 + 2] = b / n;
      } else ch[j] = 1;
    }
  pushPull(c, ch, w2, h2);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!hole[i]) continue;
      const fx = U.clamp((x + 0.5) / 2 - 0.5, 0, w2 - 1),
        fy = U.clamp((y + 0.5) / 2 - 0.5, 0, h2 - 1);
      const x0 = Math.floor(fx),
        y0 = Math.floor(fy),
        x1 = Math.min(w2 - 1, x0 + 1),
        y1 = Math.min(h2 - 1, y0 + 1);
      const ax = fx - x0,
        ay = fy - y0;
      for (let k = 0; k < 3; k++) {
        const v00 = c[(y0 * w2 + x0) * 3 + k],
          v10 = c[(y0 * w2 + x1) * 3 + k];
        const v01 = c[(y1 * w2 + x0) * 3 + k],
          v11 = c[(y1 * w2 + x1) * 3 + k];
        img[i * 3 + k] = (v00 * (1 - ax) + v10 * ax) * (1 - ay) + (v01 * (1 - ax) + v11 * ax) * ay;
      }
    }
  // relax
  const idx = [];
  for (let i = 0; i < w * h; i++) if (hole[i]) idx.push(i);
  for (let it = 0; it < 12; it++) {
    for (const i of idx) {
      const x = i % w,
        y = (i / w) | 0;
      let r = 0,
        g = 0,
        b = 0,
        n = 0;
      if (x > 0) {
        const j = (i - 1) * 3;
        r += img[j];
        g += img[j + 1];
        b += img[j + 2];
        n++;
      }
      if (x < w - 1) {
        const j = (i + 1) * 3;
        r += img[j];
        g += img[j + 1];
        b += img[j + 2];
        n++;
      }
      if (y > 0) {
        const j = (i - w) * 3;
        r += img[j];
        g += img[j + 1];
        b += img[j + 2];
        n++;
      }
      if (y < h - 1) {
        const j = (i + w) * 3;
        r += img[j];
        g += img[j + 1];
        b += img[j + 2];
        n++;
      }
      img[i * 3] = r / n;
      img[i * 3 + 1] = g / n;
      img[i * 3 + 2] = b / n;
    }
  }
};

function downLevel(L) {
  const { w, h, img, hole, excl } = L;
  const w2 = Math.ceil(w / 2),
    h2 = Math.ceil(h / 2);
  const img2 = new Float32Array(w2 * h2 * 3),
    hole2 = new Uint8Array(w2 * h2),
    excl2 = new Uint8Array(w2 * h2);
  for (let y2 = 0; y2 < h2; y2++)
    for (let x2 = 0; x2 < w2; x2++) {
      let r = 0,
        g = 0,
        b = 0,
        n = 0,
        anyHole = 0,
        anyEx = 0;
      for (let dy = 0; dy < 2; dy++)
        for (let dx = 0; dx < 2; dx++) {
          const x = x2 * 2 + dx,
            y = y2 * 2 + dy;
          if (x >= w || y >= h) continue;
          const i = y * w + x;
          if (hole[i]) {
            anyHole = 1;
            continue;
          }
          if (excl[i]) anyEx = 1;
          r += img[i * 3];
          g += img[i * 3 + 1];
          b += img[i * 3 + 2];
          n++;
        }
      const j = y2 * w2 + x2;
      hole2[j] = anyHole;
      excl2[j] = anyEx;
      if (n) {
        img2[j * 3] = r / n;
        img2[j * 3 + 1] = g / n;
        img2[j * 3 + 2] = b / n;
      }
    }
  return { w: w2, h: h2, img: img2, hole: hole2, excl: excl2 };
}

function prepLevel(L, r) {
  const { w, h, hole, excl } = L;
  // integral image of (hole|excl)
  const W = w + 1,
    S = new Int32Array(W * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      row += hole[i] || excl[i] ? 1 : 0;
      S[(y + 1) * W + x + 1] = S[y * W + x + 1] + row;
    }
  }
  const valid = new Uint8Array(w * h),
    list = [];
  for (let y = r; y < h - r; y++)
    for (let x = r; x < w - r; x++) {
      const s =
        S[(y + r + 1) * W + x + r + 1] -
        S[(y - r) * W + x + r + 1] -
        S[(y + r + 1) * W + x - r] +
        S[(y - r) * W + x - r];
      if (s === 0) {
        valid[y * w + x] = 1;
        list.push(y * w + x);
      }
    }
  L.valid = valid;
  L.validList = Int32Array.from(list);
  const tmask = U.dilate(hole, w, h, r);
  const targets = [];
  for (let i = 0; i < w * h; i++) if (tmask[i]) targets.push(i);
  L.targets = Int32Array.from(targets);
  L.nnf = new Int32Array(w * h).fill(-1);
  L.nnd = new Float32Array(w * h);
}

function runLevel(L, r, emIters, pmIters, rand) {
  const { w, h, img, hole, valid, validList, targets, nnf, nnd } = L;
  if (!validList.length || !targets.length) return;
  const T = targets.length;
  const maxR = Math.max(w, h);

  const dist = (tx, ty, sx, sy, best) => {
    let sum = 0;
    for (let dy = -r; dy <= r; dy++) {
      const ty2 = ty + dy;
      if (ty2 < 0 || ty2 >= h) continue;
      const trow = ty2 * w,
        srow = (sy + dy) * w + sx;
      for (let dx = -r; dx <= r; dx++) {
        const tx2 = tx + dx;
        if (tx2 < 0 || tx2 >= w) continue;
        const ti = (trow + tx2) * 3,
          si = (srow + dx) * 3;
        const d0 = img[ti] - img[si],
          d1 = img[ti + 1] - img[si + 1],
          d2 = img[ti + 2] - img[si + 2];
        sum += d0 * d0 + d1 * d1 + d2 * d2;
      }
      if (sum >= best) return sum;
    }
    return sum;
  };

  for (let k = 0; k < T; k++) {
    const t = targets[k];
    if (nnf[t] < 0 || !valid[nnf[t]]) nnf[t] = validList[Math.floor(rand() * validList.length)];
  }

  const acc = new Float32Array(w * h * 3),
    wacc = new Float32Array(w * h);
  const area = (2 * r + 1) * (2 * r + 1);
  for (let em = 0; em < emIters; em++) {
    for (let k = 0; k < T; k++) {
      const t = targets[k],
        s = nnf[t];
      nnd[t] = dist(t % w, (t / w) | 0, s % w, (s / w) | 0, Infinity);
    }
    for (let pass = 0; pass < pmIters; pass++) {
      const fwd = (pass + em) % 2 === 0,
        step = fwd ? 1 : -1;
      for (let kk = 0; kk < T; kk++) {
        const t = targets[fwd ? kk : T - 1 - kk];
        const tx = t % w,
          ty = (t / w) | 0;
        let best = nnf[t],
          bestD = nnd[t];
        // propagation
        const nx = tx - step;
        if (nx >= 0 && nx < w) {
          const n = nnf[ty * w + nx];
          if (n >= 0) {
            const sx = (n % w) + step,
              sy = (n / w) | 0;
            if (sx >= 0 && sx < w) {
              const s = sy * w + sx;
              if (s !== best && valid[s]) {
                const d = dist(tx, ty, sx, sy, bestD);
                if (d < bestD) {
                  bestD = d;
                  best = s;
                }
              }
            }
          }
        }
        const ny = ty - step;
        if (ny >= 0 && ny < h) {
          const n = nnf[ny * w + tx];
          if (n >= 0) {
            const sx = n % w,
              sy = ((n / w) | 0) + step;
            if (sy >= 0 && sy < h) {
              const s = sy * w + sx;
              if (s !== best && valid[s]) {
                const d = dist(tx, ty, sx, sy, bestD);
                if (d < bestD) {
                  bestD = d;
                  best = s;
                }
              }
            }
          }
        }
        // random search
        let bx = best % w,
          by = (best / w) | 0;
        for (let R = maxR; R >= 1; R >>= 1) {
          const sx = U.clamp(bx + Math.round((rand() * 2 - 1) * R), 0, w - 1);
          const sy = U.clamp(by + Math.round((rand() * 2 - 1) * R), 0, h - 1);
          const s = sy * w + sx;
          if (s === best || !valid[s]) continue;
          const d = dist(tx, ty, sx, sy, bestD);
          if (d < bestD) {
            bestD = d;
            best = s;
            bx = sx;
            by = sy;
          }
        }
        nnf[t] = best;
        nnd[t] = bestD;
      }
    }
    // vote
    const ds = new Float32Array(Math.min(T, 4000));
    for (let i = 0; i < ds.length; i++) ds[i] = nnd[targets[Math.floor((i / ds.length) * T)]] / area;
    ds.sort();
    const sigma2 = Math.max(1, ds[Math.floor(ds.length * 0.75)] || 1);
    acc.fill(0);
    wacc.fill(0);
    for (let k = 0; k < T; k++) {
      const t = targets[k],
        s = nnf[t];
      const tx = t % w,
        ty = (t / w) | 0,
        sx = s % w,
        sy = (s / w) | 0;
      const wt = Math.exp(-Math.min(30, nnd[t] / area / (2 * sigma2))) + 1e-9;
      for (let dy = -r; dy <= r; dy++) {
        const py = ty + dy;
        if (py < 0 || py >= h) continue;
        for (let dx = -r; dx <= r; dx++) {
          const px = tx + dx;
          if (px < 0 || px >= w) continue;
          const p = py * w + px;
          if (!hole[p]) continue;
          const si = ((sy + dy) * w + sx + dx) * 3;
          acc[p * 3] += wt * img[si];
          acc[p * 3 + 1] += wt * img[si + 1];
          acc[p * 3 + 2] += wt * img[si + 2];
          wacc[p] += wt;
        }
      }
    }
    for (let p = 0; p < w * h; p++) {
      if (!hole[p] || !wacc[p]) continue;
      img[p * 3] = acc[p * 3] / wacc[p];
      img[p * 3 + 1] = acc[p * 3 + 1] / wacc[p];
      img[p * 3 + 2] = acc[p * 3 + 2] / wacc[p];
    }
  }
}

function patchDist(L, r, tx, ty, sx, sy) {
  const { w, h, img } = L;
  let sum = 0;
  for (let dy = -r; dy <= r; dy++) {
    const ty2 = ty + dy;
    if (ty2 < 0 || ty2 >= h) continue;
    for (let dx = -r; dx <= r; dx++) {
      const tx2 = tx + dx;
      if (tx2 < 0 || tx2 >= w) continue;
      const ti = (ty2 * w + tx2) * 3,
        si = ((sy + dy) * w + sx + dx) * 3;
      const d0 = img[ti] - img[si],
        d1 = img[ti + 1] - img[si + 1],
        d2 = img[ti + 2] - img[si + 2];
      sum += d0 * d0 + d1 * d1 + d2 * d2;
    }
  }
  return sum;
}

function upsampleInto(C, F, r, rand) {
  // init fine hole colors from the coarse result, and the fine NNF from the coarse NNF
  const { w, h, img, hole } = F;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!hole[i]) continue;
      const fx = U.clamp((x + 0.5) / 2 - 0.5, 0, C.w - 1),
        fy = U.clamp((y + 0.5) / 2 - 0.5, 0, C.h - 1);
      const x0 = Math.floor(fx),
        y0 = Math.floor(fy),
        x1 = Math.min(C.w - 1, x0 + 1),
        y1 = Math.min(C.h - 1, y0 + 1);
      const ax = fx - x0,
        ay = fy - y0;
      for (let k = 0; k < 3; k++) {
        const v00 = C.img[(y0 * C.w + x0) * 3 + k],
          v10 = C.img[(y0 * C.w + x1) * 3 + k];
        const v01 = C.img[(y1 * C.w + x0) * 3 + k],
          v11 = C.img[(y1 * C.w + x1) * 3 + k];
        img[i * 3 + k] = (v00 * (1 - ax) + v10 * ax) * (1 - ay) + (v01 * (1 - ax) + v11 * ax) * ay;
      }
    }
  const { targets, nnf, valid, validList } = F;
  if (!validList.length) return;
  for (let k = 0; k < targets.length; k++) {
    const t = targets[k],
      tx = t % w,
      ty = (t / w) | 0;
    const c = C.nnf ? C.nnf[Math.min(C.h - 1, ty >> 1) * C.w + Math.min(C.w - 1, tx >> 1)] : -1;
    let s = -1;
    if (c >= 0) {
      const sx = U.clamp(2 * (c % C.w) + (tx & 1), r, w - 1 - r),
        sy = U.clamp(2 * ((c / C.w) | 0) + (ty & 1), r, h - 1 - r);
      s = sy * w + sx;
      if (!valid[s]) s = -1;
    }
    nnf[t] = s >= 0 ? s : validList[Math.floor(rand() * validList.length)];
  }
}

// Final pass: copy each hole pixel from its best-matching patch (keeps texture + grain sharp),
// then fix brightness/color drift with a smooth correction measured around the hole edge,
// then top up the grain if the fill still came out smoother than its surroundings.
function finalize(L, r) {
  const { w, h, img, hole, targets, nnf, nnd } = L;
  if (!L.validList.length || !targets.length) return;
  const orig = L.orig;
  const bestD = new Float32Array(w * h).fill(Infinity);
  const val = new Float32Array(w * h * 3);
  for (let k = 0; k < targets.length; k++) {
    const t = targets[k],
      s = nnf[t];
    if (s < 0) continue;
    const d = nnd[t];
    const tx = t % w,
      ty = (t / w) | 0,
      sx = s % w,
      sy = (s / w) | 0;
    for (let dy = -r; dy <= r; dy++) {
      const py = ty + dy;
      if (py < 0 || py >= h) continue;
      for (let dx = -r; dx <= r; dx++) {
        const px = tx + dx;
        if (px < 0 || px >= w) continue;
        const p = py * w + px;
        // prefer patches whose center is close to p (less seam), small bias
        const dd = d * (1 + 0.04 * (Math.abs(dx) + Math.abs(dy)));
        if (dd >= bestD[p]) continue;
        bestD[p] = dd;
        const si = ((sy + dy) * w + sx + dx) * 3;
        val[p * 3] = img[si];
        val[p * 3 + 1] = img[si + 1];
        val[p * 3 + 2] = img[si + 2];
      }
    }
  }
  // smooth correction field from the ring around the hole
  const diff = new Float32Array(w * h * 3),
    unknown = new Uint8Array(w * h).fill(1);
  let ringN = 0;
  for (let p = 0; p < w * h; p++) {
    if (hole[p] || bestD[p] === Infinity) continue;
    diff[p * 3] = orig[p * 3] - val[p * 3];
    diff[p * 3 + 1] = orig[p * 3 + 1] - val[p * 3 + 1];
    diff[p * 3 + 2] = orig[p * 3 + 2] - val[p * 3 + 2];
    unknown[p] = 0;
    ringN++;
  }
  if (ringN > 8) Inpaint.pushPull(diff, unknown, w, h);
  for (let p = 0; p < w * h; p++) {
    if (!hole[p] || bestD[p] === Infinity) continue;
    for (let c = 0; c < 3; c++) img[p * 3 + c] = val[p * 3 + c] + (ringN > 8 ? U.clamp(diff[p * 3 + c], -60, 60) : 0);
  }
  // grain top-up
  const hp = (p) => {
    const x = p % w,
      y = (p / w) | 0;
    if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) return null;
    const l = (q) => img[q * 3] * 0.299 + img[q * 3 + 1] * 0.587 + img[q * 3 + 2] * 0.114;
    return l(p) - (l(p - 1) + l(p + 1) + l(p - w) + l(p + w)) / 4;
  };
  const ring = U.dilate(hole, w, h, 6);
  let sIn = 0,
    nIn = 0,
    sOut = 0,
    nOut = 0;
  for (let p = 0; p < w * h; p++) {
    if (!ring[p]) continue;
    const v = hp(p);
    if (v == null) continue;
    if (hole[p]) {
      sIn += v * v;
      nIn++;
    } else {
      sOut += v * v;
      nOut++;
    }
  }
  if (nIn > 30 && nOut > 30) {
    const si = Math.sqrt(sIn / nIn),
      so = Math.sqrt(sOut / nOut);
    if (si < so * 0.8) {
      const add = Math.sqrt(so * so - si * si) * 0.8;
      for (let p = 0; p < w * h; p++) {
        if (!hole[p]) continue;
        const n = U.hashNoise(p % w, (p / w) | 0, 99) * add;
        img[p * 3] += n;
        img[p * 3 + 1] += n;
        img[p * 3 + 2] += n;
      }
    }
  }
}

// separable box blur on a 3-channel float image (3 passes ~ gaussian)
function boxBlur3(src, w, h, r, passes = 3) {
  let a = Float32Array.from(src),
    b = new Float32Array(src.length);
  for (let pass = 0; pass < passes; pass++) {
    for (let y = 0; y < h; y++)
      for (let c = 0; c < 3; c++) {
        let s = 0,
          n = 0;
        for (let x = -r; x <= r; x++)
          if (x >= 0 && x < w) {
            s += a[(y * w + x) * 3 + c];
            n++;
          }
        for (let x = 0; x < w; x++) {
          b[(y * w + x) * 3 + c] = s / n;
          const xo = x - r,
            xi = x + r + 1;
          if (xo >= 0) {
            s -= a[(y * w + xo) * 3 + c];
            n--;
          }
          if (xi < w) {
            s += a[(y * w + xi) * 3 + c];
            n++;
          }
        }
      }
    for (let x = 0; x < w; x++)
      for (let c = 0; c < 3; c++) {
        let s = 0,
          n = 0;
        for (let y = -r; y <= r; y++)
          if (y >= 0 && y < h) {
            s += b[(y * w + x) * 3 + c];
            n++;
          }
        for (let y = 0; y < h; y++) {
          a[(y * w + x) * 3 + c] = s / n;
          const yo = y - r,
            yi = y + r + 1;
          if (yo >= 0) {
            s -= b[(yo * w + x) * 3 + c];
            n--;
          }
          if (yi < h) {
            s += b[(yi * w + x) * 3 + c];
            n++;
          }
        }
      }
  }
  return a;
}

// For thin holes (text, wires): keep the fill's texture but force its brightness/color
// to follow a smooth interpolation from the hole's edges. Removes dark/light ghosts.
function matchLowFreq(img, orig, hole, w, h, r) {
  // edge pixels that stand out (a border line, a dark background, other ink) must not
  // pull the fill's brightness: treat them as unknown for the smooth interpolation
  const unknown = hole.slice();
  const band = U.dilate(hole, w, h, 6);
  const lum = (p) => orig[p * 3] * 0.299 + orig[p * 3 + 1] * 0.587 + orig[p * 3 + 2] * 0.114;
  const ls = [];
  for (let p = 0; p < w * h; p++) if (band[p] && !hole[p]) ls.push(lum(p));
  if (ls.length > 20) {
    const med = U.median(ls);
    const mad = U.median(ls.map((v) => Math.abs(v - med))) * 1.48;
    const thr = Math.max(30, mad * 3);
    for (let p = 0; p < w * h; p++) if (band[p] && !hole[p] && Math.abs(lum(p) - med) > thr) unknown[p] = 1;
  }
  const mem = Float32Array.from(orig);
  Inpaint.pushPull(mem, unknown, w, h);
  const mB = boxBlur3(mem, w, h, r),
    iB = boxBlur3(img, w, h, r);
  for (let p = 0; p < w * h; p++) {
    if (!hole[p]) continue;
    for (let c = 0; c < 3; c++) img[p * 3 + c] += U.clamp(mB[p * 3 + c] - iB[p * 3 + c], -28, 28);
  }
}
Inpaint.thickness = function (hole, w, h) {
  let area = 0,
    per = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!hole[i]) continue;
      area++;
      if (
        x === 0 ||
        y === 0 ||
        x === w - 1 ||
        y === h - 1 ||
        !hole[i - 1] ||
        !hole[i + 1] ||
        !hole[i - w] ||
        !hole[i + w]
      )
        per++;
    }
  return per ? (2 * area) / per : 0;
};

/**
 * Fill hole pixels using surrounding content.
 * rgba: Uint8ClampedArray (w*h*4). hole: Uint8Array w*h (1 = fill). opts.exclude: pixels not to copy from.
 * Returns a new Uint8ClampedArray.
 */
Inpaint.fill = async function (rgba, hole, w, h, opts = {}) {
  const r = opts.patchRadius || 3;
  const rand = U.rng(opts.seed || 1234567);
  const excl = opts.exclude || new Uint8Array(w * h);
  const img = new Float32Array(w * h * 3);
  for (let i = 0; i < w * h; i++) {
    img[i * 3] = rgba[i * 4];
    img[i * 3 + 1] = rgba[i * 4 + 1];
    img[i * 3 + 2] = rgba[i * 4 + 2];
  }
  const levels = [{ w, h, img, hole, excl, orig: Float32Array.from(img) }];
  while (levels.length < 7) {
    const L = levels[levels.length - 1];
    if (Math.min(L.w, L.h) < 40) break;
    levels.push(downLevel(L));
  }
  for (const L of levels) prepLevel(L, r);

  const top = levels[levels.length - 1];
  Inpaint.pushPull(top.img, top.hole, top.w, top.h);
  const nL = levels.length;
  for (let li = nL - 1; li >= 0; li--) {
    const L = levels[li];
    if (li < nL - 1) upsampleInto(levels[li + 1], L, r, rand);
    const em = li === 0 ? opts.fineIters || 2 : li === 1 ? 3 : 5;
    const pm = li === nL - 1 ? 3 : 2;
    if (L.validList.length) runLevel(L, r, em, pm, rand);
    else if (li < nL - 1) Inpaint.pushPull(L.img, L.hole, L.w, L.h); // the top level is already filled
    if (li === 0) {
      // refresh distances for the final copy pass
      for (let k = 0; k < L.targets.length; k++) {
        const t = L.targets[k],
          s = L.nnf[t];
        if (s < 0) continue;
        L.nnd[t] = patchDist(L, r, t % L.w, (t / L.w) | 0, s % L.w, (s / L.w) | 0);
      }
      finalize(L, r);
      const th = Inpaint.thickness(hole, w, h);
      if (th > 0 && th < 100) matchLowFreq(L.img, L.orig, hole, w, h, Math.max(2, Math.round(th * 0.25)));
    }
    if (opts.onProgress) opts.onProgress(1 - li / nL);
    await U.nextFrame();
  }
  const out = new Uint8ClampedArray(rgba);
  for (let i = 0; i < w * h; i++) {
    if (!hole[i]) continue;
    out[i * 4] = img[i * 3];
    out[i * 4 + 1] = img[i * 3 + 1];
    out[i * 4 + 2] = img[i * 3 + 2];
    out[i * 4 + 3] = 255;
  }
  return out;
};
