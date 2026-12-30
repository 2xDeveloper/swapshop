// SwapShop - measuring text in a photo: colors, mask, angle, lines, font matching, fitting
'use strict';

const Analyze = {};

/** Analyze the text inside sel (doc rect) on the flattened image. */
Analyze.run = function (flat, sel, opts = {}) {
  const W = flat.width,
    Hh = flat.height;
  const margin = Math.round(U.clamp(Math.max(sel.h * 0.9, 28), 28, 180));
  const rx0 = Math.max(0, sel.x - margin),
    ry0 = Math.max(0, sel.y - margin);
  const rx1 = Math.min(W, sel.x + sel.w + margin),
    ry1 = Math.min(Hh, sel.y + sel.h + margin);
  const rw = rx1 - rx0,
    rh = ry1 - ry0;
  if (sel.w < 4 || sel.h < 4) return null;
  const rgba = U.ctx(flat).getImageData(rx0, ry0, rw, rh).data;
  const sx0 = sel.x - rx0,
    sy0 = sel.y - ry0,
    sx1 = sx0 + sel.w,
    sy1 = sy0 + sel.h;
  const inSel = (x, y) => x >= sx0 && x < sx1 && y >= sy0 && y < sy1;

  // background = median of the selection's border ring
  const ring = [[], [], []];
  const t = Math.max(1, Math.round(Math.min(sel.w, sel.h) * 0.04));
  for (let y = sy0; y < sy1; y++)
    for (let x = sx0; x < sx1; x++) {
      if (x - sx0 >= t && sx1 - 1 - x >= t && y - sy0 >= t && sy1 - 1 - y >= t) continue;
      const i = (y * rw + x) * 4;
      ring[0].push(rgba[i]);
      ring[1].push(rgba[i + 1]);
      ring[2].push(rgba[i + 2]);
    }
  const bg = ring.map(U.median);

  // distance from background; Otsu split -> text color
  const dists = [],
    idxs = [];
  for (let y = sy0; y < sy1; y++)
    for (let x = sx0; x < sx1; x++) {
      const i = (y * rw + x) * 4;
      const d = Math.hypot(rgba[i] - bg[0], rgba[i + 1] - bg[1], rgba[i + 2] - bg[2]);
      dists.push(d);
      idxs.push(i);
    }
  let maxD = 1;
  for (const d of dists) if (d > maxD) maxD = d;
  const T = U.otsu(dists, maxD);
  const cand = [];
  for (let k = 0; k < dists.length; k++) if (dists[k] > T) cand.push(k);
  if (cand.length < 6) return null;
  cand.sort((a, b) => dists[a] - dists[b]);
  // strongest pixels = stroke cores (thin/small text never reaches its true color at the edges)
  const core = cand.slice(Math.floor(cand.length * 0.7));
  const tc = [0, 1, 2].map((c) => U.median(core.map((k) => rgba[idxs[k] + c])));

  // soft matte: projection of each pixel on the bg->text color line
  const v = [tc[0] - bg[0], tc[1] - bg[1], tc[2] - bg[2]];
  const vv = Math.max(1, v[0] * v[0] + v[1] * v[1] + v[2] * v[2]),
    vl = Math.sqrt(vv);
  const alpha = new Float32Array(rw * rh);
  for (let i = 0; i < rw * rh; i++) {
    const p0 = rgba[i * 4] - bg[0],
      p1 = rgba[i * 4 + 1] - bg[1],
      p2 = rgba[i * 4 + 2] - bg[2];
    let a = (p0 * v[0] + p1 * v[1] + p2 * v[2]) / vv;
    if (a <= 0) continue;
    const e0 = p0 - a * v[0],
      e1 = p1 - a * v[1],
      e2 = p2 - a * v[2];
    const perp = Math.sqrt(e0 * e0 + e1 * e1 + e2 * e2);
    if (perp > Math.max(28, vl * 0.55)) a *= 0.35;
    alpha[i] = Math.min(1, a);
  }

  // ink mask inside the selection
  let ink = new Uint8Array(rw * rh);
  for (let y = sy0; y < sy1; y++) for (let x = sx0; x < sx1; x++) if (alpha[y * rw + x] > 0.5) ink[y * rw + x] = 1;
  const A = {
    region: { x: rx0, y: ry0, w: rw, h: rh },
    sel: { x0: sx0, y0: sy0, x1: sx1, y1: sy1, w: sel.w, h: sel.h },
    rgba,
    bg,
    tc,
    alpha,
    alpha0: alpha.slice(),
    ink,
    contrast: vl,
    inSel,
    textHex: U.rgbToHex(...tc),
    bgHex: U.rgbToHex(...bg),
    sens: 55,
  };
  // quick stroke estimate -> how much to thin shapes so thin bridges (blur, pencil) let go
  let a0 = 0,
    p0 = 0;
  for (let y = sy0; y < sy1; y++)
    for (let x = sx0; x < sx1; x++) {
      const i = y * rw + x;
      if (!ink[i]) continue;
      a0++;
      if (!ink[i - 1] || !ink[i + 1] || !ink[i - rw] || !ink[i + rw]) p0++;
    }
  const e = U.clamp(Math.round(((2 * a0) / Math.max(1, p0)) * 0.22), 1, 5);
  A.comps = components(ink, rw, rh, sx0, sy0, sx1, sy1, e);
  // drop small marks at the box edge (page borders, lines, dashes)
  const maxA = Math.max(0, ...A.comps.map((c) => c.area));
  const near = Math.max(3, Math.round(Math.min(sel.w, sel.h) * 0.05));
  Analyze.dropComps(
    A,
    A.comps.filter((c) => {
      const atEdge = c.x0 - sx0 <= near || c.y0 - sy0 <= near || sx1 - 1 - c.x1 <= near || sy1 - 1 - c.y1 <= near;
      if (!atEdge) return false;
      if (c.area < maxA * 0.2) return true;
      // a long flat/tall strip running along the box edge is a stripe or border, not a letter
      const cw = c.x1 - c.x0 + 1,
        ch = c.y1 - c.y0 + 1;
      const hugsTopBottom = (c.y0 - sy0 <= near || sy1 - 1 - c.y1 <= near) && cw >= sel.w * 0.6 && ch <= sel.h * 0.3;
      const hugsSides = (c.x0 - sx0 <= near || sx1 - 1 - c.x1 <= near) && ch >= sel.h * 0.6 && cw <= sel.w * 0.15;
      if (hugsTopBottom || hugsSides) return true;
      // mostly lying right on the box edge
      let onEdge = 0;
      for (const i of c.px) {
        const x = i % rw,
          y = (i / rw) | 0;
        if (x - sx0 <= 1 || y - sy0 <= 1 || sx1 - 1 - x <= 1 || sy1 - 1 - y <= 1) onEdge++;
      }
      return onEdge > c.area * 0.25;
    }),
  );
  // picked by clicking words / drawing a shape: only that text counts, everything else is left alone
  if (opts.words && opts.words.length) {
    const boxes = opts.words.map((w) => {
      const m = Math.max(2, (w.box.y1 - w.box.y0) * 0.12);
      return { x0: w.box.x0 - rx0 - m, y0: w.box.y0 - ry0 - m, x1: w.box.x1 - rx0 + m, y1: w.box.y1 - ry0 + m };
    });
    Analyze.dropComps(
      A,
      A.comps.filter(
        (c) => !c.dropped && !boxes.some((b) => c.x0 <= b.x1 && c.x1 >= b.x0 && c.y0 <= b.y1 && c.y1 >= b.y0),
      ),
    );
  } else if (opts.poly && opts.poly.length > 2) {
    const P = opts.poly.map(([x, y]) => [x - rx0, y - ry0]);
    Analyze.dropComps(
      A,
      A.comps.filter((c) => {
        if (c.dropped) return false;
        let sx = 0,
          sy = 0;
        for (const i of c.px) {
          sx += i % rw;
          sy += (i / rw) | 0;
        }
        return !U.pointInPoly(P, sx / c.area, sy / c.area);
      }),
    );
  }
  dropNonText(A);
  if (A.comps.every((c) => c.dropped)) return null;
  return Analyze.derive(A) ? A : null;
};

// Keep only marks that belong with the main letters: same line, nearby, and not part of a
// longer line or dashed border that continues outside the selection (pencil notes, borders).
function dropNonText(A) {
  const live = A.comps.filter((c) => !c.dropped);
  if (live.length < 2) return;
  const { region } = A,
    rw = region.w,
    rh = region.h;
  const alpha = A.alpha0; // untouched, so already-ignored pieces still show the line they belong to
  // letters: big shapes, but not long thin lines (borders, rules, underlines)
  const lineLike = (c) => {
    const w = c.x1 - c.x0 + 1,
      h = c.y1 - c.y0 + 1;
    return h / w > 5 || w / h > 8;
  };
  const shaped = live.filter((c) => !lineLike(c));
  const maxA = Math.max(...(shaped.length ? shaped : live).map((c) => c.area));
  let main = (shaped.length ? shaped : live).filter((c) => c.area >= maxA * 0.25);
  const medH = U.median(main.map((c) => c.y1 - c.y0 + 1));
  main = main.filter((c) => c.y1 - c.y0 + 1 <= medH * 1.8);
  const by0 = Math.min(...main.map((c) => c.y0)),
    by1 = Math.max(...main.map((c) => c.y1));
  const bx0 = Math.min(...main.map((c) => c.x0)),
    bx1 = Math.max(...main.map((c) => c.x1));
  const Hb = Math.max(1, by1 - by0 + 1);
  const inkAt = (x, y) => x >= 0 && y >= 0 && x < rw && y < rh && alpha[y * rw + x] > 0.5;
  // Is this thin mark one piece of a dashed/solid line that runs on past the selection?
  // Walk along its direction from piece to piece (same width, lined up); true if the chain
  // reaches outside the selection. Letters above/below are wider, so the walk stops there.
  const continues = (c) => {
    const w = c.x1 - c.x0 + 1,
      h = c.y1 - c.y0 + 1;
    const vertical = h >= w * 1.8,
      horizontal = w >= h * 1.8;
    if (!vertical && !horizontal) return false;
    if (vertical && h >= Hb * 0.8) return false; // full-height strokes (l, 1, I) are letters
    // generic walk along axis: (a = along, b = across)
    const at = vertical ? (a, b) => inkAt(b, a) : (a, b) => inkAt(a, b);
    const len = vertical ? h : w,
      thick = vertical ? w : h;
    const selA0 = vertical ? A.sel.y0 : A.sel.x0,
      selA1 = vertical ? A.sel.y1 : A.sel.x1;
    const maxA = vertical ? rh : rw;
    const gapMax = Math.max(4, Math.round(len * 1.3));
    for (const dir of [-1, 1]) {
      let edge = dir < 0 ? (vertical ? c.y0 : c.x0) : vertical ? c.y1 : c.x1;
      let b0 = vertical ? c.x0 : c.y0,
        b1 = vertical ? c.x1 : c.y1;
      for (let step = 0; step < 14; step++) {
        let found = -1,
          f0 = 0,
          f1 = 0;
        for (let k = 1; k <= gapMax; k++) {
          const a = edge + dir * k;
          if (a < 0 || a >= maxA) break;
          let lo = -1,
            hi = -1;
          for (let b = b0 - 2; b <= b1 + 2; b++)
            if (at(a, b)) {
              if (lo < 0) lo = b;
              hi = b;
            }
          if (lo >= 0) {
            found = a;
            f0 = lo;
            f1 = hi;
            break;
          }
        }
        if (found < 0) break;
        while (at(found, f0 - 1)) f0--;
        while (at(found, f1 + 1)) f1++;
        if (f1 - f0 + 1 > thick * 1.6 + 3) break; // something wider: a letter, not a line piece
        if (found < selA0 || found >= selA1) return true;
        let a = found;
        while (
          a + dir >= 0 &&
          a + dir < maxA &&
          (() => {
            for (let b = f0 - 1; b <= f1 + 1; b++) if (at(a + dir, b)) return true;
            return false;
          })()
        )
          a += dir;
        edge = a;
        b0 = f0;
        b1 = f1;
      }
    }
    return false;
  };
  const drop = [];
  for (const c of live) {
    if (main.includes(c)) continue;
    const cy = (c.y0 + c.y1) / 2;
    if (cy < by0 - Hb * 0.15 || cy > by1 + Hb * 0.15) {
      drop.push(c);
      continue;
    }
    if (c.y0 < by0 - Hb * 0.35 || c.y1 > by1 + Hb * 0.35) {
      drop.push(c);
      continue;
    }
    if (c.x1 < bx0 - Hb * 1.2 || c.x0 > bx1 + Hb * 1.2) {
      drop.push(c);
      continue;
    }
    if (continues(c)) drop.push(c);
  }
  Analyze.dropComps(A, drop);
}

// measurements that depend on which ink counts as text
Analyze.derive = function (A) {
  const { region, sel, ink } = A,
    rw = region.w;
  let area = 0,
    perim = 0;
  for (let y = sel.y0; y < sel.y1; y++)
    for (let x = sel.x0; x < sel.x1; x++) {
      const i = y * rw + x;
      if (!ink[i]) continue;
      area++;
      if (!ink[i - 1] || !ink[i + 1] || !ink[i - rw] || !ink[i + rw]) perim++;
    }
  if (area < 6) return false;
  A.strokeW = U.clamp((2 * area) / Math.max(1, perim), 1, 80);
  A.expand = U.clamp(Math.round(A.strokeW * 0.3) + 1, 1, 10);
  A.angle = Analyze.angle(A);
  Analyze.deskew(A);
  A.bands = Analyze.bands(A);
  if (!A.bands.length) return false;
  A.grain = Analyze.grain(A);
  return true;
};

// remove ink components (and their soft fringe) so they are neither measured nor erased
Analyze.dropComps = function (A, list) {
  if (!list.length) return;
  const { region, sel, ink, alpha } = A,
    rw = region.w,
    rh = region.h;
  const m = new Uint8Array(rw * rh);
  for (const c of list) {
    for (const i of c.px) m[i] = 1;
    c.dropped = true;
  }
  const d = U.dilate(m, rw, rh, 3);
  for (let y = Math.max(0, sel.y0 - 3); y < Math.min(rh, sel.y1 + 3); y++)
    for (let x = Math.max(0, sel.x0 - 3); x < Math.min(rw, sel.x1 + 3); x++) {
      const i = y * rw + x;
      if (d[i]) {
        ink[i] = 0;
        alpha[i] = 0;
      }
    }
};

// After reading the text: small marks well away from the recognized words (stray dashes,
// pencil scribbles, bits of borders) are not part of the text. Big shapes are always kept.
Analyze.keepNearWords = function (A, boxes) {
  if (!boxes || !boxes.length) return false;
  const live = A.comps.filter((c) => !c.dropped);
  if (live.length < 2) return false;
  const maxA = Math.max(...live.map((c) => c.area));
  const bh = U.median(A.bands.map((b) => b.y1 - b.y0));
  const m = Math.max(2, bh * 0.12);
  const drop = live.filter(
    (c) =>
      c.area < maxA * 0.2 &&
      !boxes.some((b) => c.x0 <= b.x1 + m && c.x1 >= b.x0 - m && c.y0 <= b.y1 + m && c.y1 >= b.y0 - m),
  );
  if (!drop.length) return false;
  Analyze.dropComps(A, drop);
  return Analyze.derive(A);
};

// Connected shapes in the selection. Shapes are first thinned by `e` px so ones that only touch
// through a thin bridge (camera blur, a pencil line, a border dash) come apart; every ink pixel
// then joins the nearest thinned shape.
function components(ink, rw, rh, sx0, sy0, sx1, sy1, e) {
  const inSel = (x, y) => x >= sx0 && y >= sy0 && x < sx1 && y < sy1;
  const inv = new Uint8Array(ink.length);
  for (let i = 0; i < ink.length; i++) inv[i] = ink[i] ? 0 : 1;
  const er = U.dilate(inv, rw, rh, e);
  const lab = new Int32Array(ink.length);
  let next = 1;
  const flood = (mask, s, id) => {
    const st = [s];
    lab[s] = id;
    while (st.length) {
      const i = st.pop(),
        ix = i % rw,
        iy = (i / rw) | 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = ix + dx,
            ny = iy + dy;
          if (!inSel(nx, ny)) continue;
          const j = ny * rw + nx;
          if (mask(j) && !lab[j]) {
            lab[j] = id;
            st.push(j);
          }
        }
    }
  };
  // thinned cores
  for (let y = sy0; y < sy1; y++)
    for (let x = sx0; x < sx1; x++) {
      const s = y * rw + x;
      if (ink[s] && !er[s] && !lab[s]) flood((j) => ink[j] && !er[j], s, next++);
    }
  // grow cores back over the ink (breadth-first = nearest core wins)
  let front = [];
  for (let y = sy0; y < sy1; y++) for (let x = sx0; x < sx1; x++) if (lab[y * rw + x]) front.push(y * rw + x);
  while (front.length) {
    const nf = [];
    for (const i of front) {
      const ix = i % rw,
        iy = (i / rw) | 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = ix + dx,
            ny = iy + dy;
          if (!inSel(nx, ny)) continue;
          const j = ny * rw + nx;
          if (ink[j] && !lab[j]) {
            lab[j] = lab[i];
            nf.push(j);
          }
        }
    }
    front = nf;
  }
  // bits too thin to have a core get their own label
  for (let y = sy0; y < sy1; y++)
    for (let x = sx0; x < sx1; x++) {
      const s = y * rw + x;
      if (ink[s] && !lab[s]) flood((j) => ink[j], s, next++);
    }
  const comps = new Map();
  for (let y = sy0; y < sy1; y++)
    for (let x = sx0; x < sx1; x++) {
      const i = y * rw + x,
        id = lab[i];
      if (!id) continue;
      let c = comps.get(id);
      if (!c) {
        c = { area: 0, px: [], x0: x, y0: y, x1: x, y1: y };
        comps.set(id, c);
      }
      c.area++;
      c.px.push(i);
      if (x < c.x0) c.x0 = x;
      if (x > c.x1) c.x1 = x;
      if (y < c.y0) c.y0 = y;
      if (y > c.y1) c.y1 = y;
    }
  return [...comps.values()];
}

// dominant text angle (degrees) by projection-profile sharpness
Analyze.angle = function (A) {
  const { region, sel, ink } = A,
    rw = region.w;
  const cx = (sel.x0 + sel.x1) / 2,
    cy = (sel.y0 + sel.y1) / 2;
  let pts = [];
  for (let y = sel.y0; y < sel.y1; y++)
    for (let x = sel.x0; x < sel.x1; x++) if (ink[y * rw + x]) pts.push(x - cx, y - cy);
  const n = pts.length / 2;
  if (n > 30000) {
    const step = Math.ceil(n / 30000),
      p2 = [];
    for (let k = 0; k < n; k += step) p2.push(pts[k * 2], pts[k * 2 + 1]);
    pts = p2;
  }
  const off = Math.ceil(Math.hypot(sel.w, sel.h) / 2) + 2;
  const hist = new Float64Array(off * 2 + 1);
  const score = (deg) => {
    const r = (deg * Math.PI) / 180,
      s = Math.sin(r),
      c = Math.cos(r);
    hist.fill(0);
    for (let k = 0; k < pts.length; k += 2) hist[Math.round(-pts[k] * s + pts[k + 1] * c) + off]++;
    let q = 0;
    for (let i = 0; i < hist.length; i++) q += hist[i] * hist[i];
    return q;
  };
  let best = 0,
    bestS = -1;
  for (let a = -25; a <= 25; a += 1) {
    const s = score(a);
    if (s > bestS) {
      bestS = s;
      best = a;
    }
  }
  let fine = best;
  for (let a = best - 1; a <= best + 1.001; a += 0.1) {
    const s = score(a);
    if (s > bestS) {
      bestS = s;
      fine = a;
    }
  }
  if (score(0) >= bestS * 0.96) return 0;
  return Math.round(fine * 10) / 10;
};

// deskewed alpha of the selection -> A.D (dw x dh)
Analyze.deskew = function (A) {
  const { region, sel, alpha } = A,
    rw = region.w;
  const th = (A.angle * Math.PI) / 180,
    c = Math.cos(th),
    s = Math.sin(th);
  const sw = sel.w,
    sh = sel.h;
  const dw = Math.ceil(Math.abs(sw * c) + Math.abs(sh * s)),
    dh = Math.ceil(Math.abs(sw * s) + Math.abs(sh * c));
  const cx = sel.x0 + sw / 2,
    cy = sel.y0 + sh / 2;
  const D = new Float32Array(dw * dh);
  const sample = (x, y) => {
    const xi = Math.floor(x),
      yi = Math.floor(y);
    if (xi < sel.x0 || yi < sel.y0 || xi >= sel.x1 || yi >= sel.y1) return 0;
    return alpha[yi * rw + xi];
  };
  for (let v = 0; v < dh; v++)
    for (let u = 0; u < dw; u++) {
      const du = u + 0.5 - dw / 2,
        dv = v + 0.5 - dh / 2;
      const x = cx + du * c - dv * s - 0.5,
        y = cy + du * s + dv * c - 0.5;
      const x0 = Math.floor(x),
        y0 = Math.floor(y),
        ax = x - x0,
        ay = y - y0;
      D[v * dw + u] =
        (sample(x0, y0) * (1 - ax) + sample(x0 + 1, y0) * ax) * (1 - ay) +
        (sample(x0, y0 + 1) * (1 - ax) + sample(x0 + 1, y0 + 1) * ax) * ay;
    }
  A.D = D;
  A.dw = dw;
  A.dh = dh;
  A.dToDoc = (U2, V2) => {
    const du = U2 - dw / 2,
      dv = V2 - dh / 2;
    return [region.x + cx + du * c - dv * s, region.y + cy + du * s + dv * c];
  };
};

// text lines in the deskewed alpha
Analyze.bands = function (A) {
  const { D, dw, dh } = A;
  const rows = new Int32Array(dh);
  for (let v = 0; v < dh; v++) {
    let n = 0;
    for (let u = 0; u < dw; u++) if (D[v * dw + u] > 0.5) n++;
    rows[v] = n;
  }
  let runs = [];
  for (let v = 0; v < dh; v++) {
    if (rows[v] > 0) {
      if (runs.length && runs[runs.length - 1][1] === v - 1) runs[runs.length - 1][1] = v;
      else runs.push([v, v]);
    }
  }
  // merge tiny runs (dots, accents, punctuation) and near-touching runs
  let changed = true;
  while (changed && runs.length > 1) {
    changed = false;
    const maxH = Math.max(...runs.map((r) => r[1] - r[0] + 1));
    for (let k = 0; k < runs.length; k++) {
      const h = runs[k][1] - runs[k][0] + 1;
      const gapPrev = k > 0 ? runs[k][0] - runs[k - 1][1] - 1 : Infinity;
      const gapNext = k < runs.length - 1 ? runs[k + 1][0] - runs[k][1] - 1 : Infinity;
      const tiny = h < maxH * 0.4;
      const close = Math.min(gapPrev, gapNext) <= Math.max(1, maxH * 0.08);
      if (tiny || close) {
        const j = gapPrev <= gapNext ? k - 1 : k + 1;
        if (j < 0 || j >= runs.length) continue;
        const a = Math.min(k, j);
        runs.splice(a, 2, [runs[a][0], runs[a + 1][1]]);
        changed = true;
        break;
      }
    }
  }
  return runs
    .map(([v0, v1]) => {
      let u0 = dw,
        u1 = -1,
        area = 0;
      for (let v = v0; v <= v1; v++)
        for (let u = 0; u < dw; u++)
          if (D[v * dw + u] > 0.5) {
            if (u < u0) u0 = u;
            if (u > u1) u1 = u;
            area++;
          }
      return { x0: u0, x1: u1 + 1, y0: v0, y1: v1 + 1, area };
    })
    .filter((b) => b.x1 > b.x0 && b.area > 3);
};

// Noise level to give the new text. Measured inside the old letters when possible (clean digital
// text -> 0), otherwise on the background. Median-based so edges/stripes don't count as noise.
Analyze.grain = function (A) {
  const { region, sel, rgba, alpha } = A,
    rw = region.w,
    rh = region.h;
  const L = (i) => U.lum(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]);
  const hp = (i) =>
    L(i) -
    (L(i - 1) + L(i + 1) + L(i - rw) + L(i + rw) + L(i - rw - 1) + L(i - rw + 1) + L(i + rw - 1) + L(i + rw + 1)) / 8;
  const sigma = (vals) => (vals.length < 40 ? null : (U.median(vals.map(Math.abs)) * 1.4826) / 0.94);
  // inside the letters: ink shrunk away from its edges
  const inv = new Uint8Array(rw * rh);
  for (let i = 0; i < rw * rh; i++) inv[i] = A.ink[i] ? 0 : 1;
  const core = U.dilate(inv, rw, rh, 2);
  const inT = [],
    outT = [];
  const near = U.dilate(A.ink, rw, rh, Math.max(2, Math.round(A.strokeW)));
  for (let y = sel.y0 + 1; y < sel.y1 - 1; y++)
    for (let x = sel.x0 + 1; x < sel.x1 - 1; x++) {
      const i = y * rw + x;
      if (A.ink[i] && !core[i]) inT.push(hp(i));
      else if (!near[i] && alpha[i] <= 0.05) outT.push(hp(i));
    }
  const s = sigma(inT) ?? sigma(outT);
  if (s == null) return 0;
  const g = s / 0.707;
  return g < 1.2 ? 0 : U.clamp(Math.round(g * 10) / 10, 0, 30);
};

// hole + exclusion masks for the cleanup
Analyze.masks = function (A) {
  const { region, alpha, sel } = A,
    rw = region.w,
    rh = region.h;
  const thr = U.lerp(0.5, 0.06, A.sens / 100);
  const seed = new Uint8Array(rw * rh),
    ex = new Uint8Array(rw * rh);
  // only erase around the letters themselves, not every same-colored thing in the box
  const zone = U.dilate(A.ink, rw, rh, A.expand + 2);
  for (let y = 0; y < rh; y++)
    for (let x = 0; x < rw; x++) {
      const i = y * rw + x;
      const inside = x >= sel.x0 && x < sel.x1 && y >= sel.y0 && y < sel.y1;
      if (inside) {
        if (alpha[i] > thr && zone[i]) seed[i] = 1;
      } else if (alpha[i] > 0.5) ex[i] = 1;
    }
  const hole = U.dilate(seed, rw, rh, A.expand);
  const exclude = U.dilate(ex, rw, rh, U.clamp(Math.round(A.strokeW * 0.5), 2, 6));
  return { hole, exclude };
};

Analyze.patch = async function (A, m, onProgress) {
  const { region } = A,
    rw = region.w,
    rh = region.h;
  const big = rw * rh > 1.6e6;
  const out = await Inpaint.fill(A.rgba, m.hole, rw, rh, { exclude: m.exclude, onProgress, fineIters: big ? 1 : 2 });
  const c = U.makeCanvas(rw, rh),
    ctx = U.ctx(c);
  const id = ctx.createImageData(rw, rh);
  for (let i = 0; i < rw * rh; i++) {
    if (!m.hole[i]) continue;
    id.data[i * 4] = out[i * 4];
    id.data[i * 4 + 1] = out[i * 4 + 1];
    id.data[i * 4 + 2] = out[i * 4 + 2];
    id.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(id, 0, 0);
  return c;
};

// ---------------- font metrics, matching, fitting
const _mc = U.makeCanvas(64, 64);
const _mctx = U.ctx(_mc);
// ink box of `text` drawn at origin (0, baseline 0) at `size`
Analyze.ink = function (text, family, weight, italic, size, ls = 0) {
  _mctx.font = Fonts.cssFont(family, weight, italic, size);
  if (Text.hasLS) _mctx.letterSpacing = ls + 'px';
  const adv = Text.measure(_mctx, text, ls);
  const pad = Math.ceil(size * 0.6);
  const w = Math.min(8000, Math.ceil(adv + pad * 2)),
    h = Math.ceil(size * 2.4);
  if (_mc.width < w || _mc.height < h) {
    _mc.width = Math.max(_mc.width, w);
    _mc.height = Math.max(_mc.height, h);
  }
  _mctx.setTransform(1, 0, 0, 1, 0, 0);
  _mctx.clearRect(0, 0, _mc.width, _mc.height);
  _mctx.font = Fonts.cssFont(family, weight, italic, size);
  if (Text.hasLS) _mctx.letterSpacing = ls + 'px';
  _mctx.fillStyle = '#000';
  _mctx.textBaseline = 'alphabetic';
  const by = Math.round(size * 1.6);
  Text.drawLine(_mctx, text, pad, by, ls, false);
  const d = _mctx.getImageData(0, 0, w, h).data;
  let x0 = w,
    y0 = h,
    x1 = -1,
    y1 = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (d[(y * w + x) * 4 + 3] > 127) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  if (x1 < 0) return null;
  return {
    left: x0 - pad,
    right: x1 + 1 - pad,
    top: y0 - by,
    bottom: y1 + 1 - by,
    w: x1 + 1 - x0,
    h: y1 + 1 - y0,
    adv,
    data: d,
    cw: w,
    ox: x0,
    oy: y0,
  };
};

function gridFrom(getA, x0, y0, w, h, G, Hn) {
  const g = new Float32Array(G * Hn);
  for (let gy = 0; gy < Hn; gy++)
    for (let gx = 0; gx < G; gx++) {
      const ax = x0 + (gx / G) * w,
        bx = x0 + ((gx + 1) / G) * w,
        ay = y0 + (gy / Hn) * h,
        by = y0 + ((gy + 1) / Hn) * h;
      let s = 0,
        n = 0;
      const nx = U.clamp(Math.round(bx - ax), 1, 3),
        ny = U.clamp(Math.round(by - ay), 1, 3);
      for (let j = 0; j < ny; j++)
        for (let i = 0; i < nx; i++) {
          s += getA(Math.floor(ax + ((i + 0.5) / nx) * (bx - ax)), Math.floor(ay + ((j + 0.5) / ny) * (by - ay)));
          n++;
        }
      g[gy * G + gx] = s / n;
    }
  return blur3(g, G, Hn);
}
function blur3(g, w, h) {
  const o = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let s = 0,
        n = 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx,
            yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
          s += g[yy * w + xx];
          n++;
        }
      o[y * w + x] = s / n;
    }
  return o;
}

Analyze.mainBand = (A) => {
  let bi = 0;
  A.bands.forEach((b, i) => {
    if (b.x1 - b.x0 > A.bands[bi].x1 - A.bands[bi].x0) bi = i;
  });
  return bi;
};

Analyze.matchFonts = async function (A, lines, onProgress) {
  const bi = Analyze.mainBand(A);
  const b = A.bands[bi];
  const text = (lines[bi] || lines.join(' ') || '').trim();
  if (!text) return [];
  const ow = b.x1 - b.x0,
    oh = b.y1 - b.y0;
  const Hn = 36,
    G = U.clamp(Math.round((Hn * ow) / oh), 8, 600);
  const { D, dw } = A;
  const getO = (x, y) => (x >= 0 && y >= 0 && x < dw && y < A.dh ? (D[y * dw + x] > 0.5 ? 1 : D[y * dw + x] * 1.4) : 0);
  const og = gridFrom(getO, b.x0, b.y0, ow, oh, G, Hn);
  const origAspect = ow / oh;
  // stroke thickness relative to height (tells Regular from Bold)
  const strokeRatio = (get, x0, y0, w, h) => {
    let area = 0,
      per = 0;
    for (let y = y0; y < y0 + h; y++)
      for (let x = x0; x < x0 + w; x++) {
        if (!get(x, y)) continue;
        area++;
        if (!get(x - 1, y) || !get(x + 1, y) || !get(x, y - 1) || !get(x, y + 1)) per++;
      }
    return per ? (2 * area) / per / h : 0;
  };
  const swO = strokeRatio((x, y) => x >= 0 && y >= 0 && x < dw && y < A.dh && D[y * dw + x] > 0.5, b.x0, b.y0, ow, oh);
  const cands = [];
  for (const f of Fonts.available()) {
    const ws = [...new Set([300, 400, 500, 600, 700, 800, 900].map((w) => Fonts.snapWeight(f.name, w)))];
    for (const w of ws) cands.push({ family: f.name, weight: w });
  }
  // load fonts in batches
  for (let i = 0; i < cands.length; i += 24) {
    await Promise.all(cands.slice(i, i + 24).map((c) => Fonts.ensure(c.family, c.weight, false, text)));
    if (onProgress) onProgress((i / cands.length) * 0.5);
  }
  const score = (c) => {
    const m = Analyze.ink(text, c.family, c.weight, false, 60);
    if (!m) return false;
    c.h60 = m.h;
    const cg = gridFrom((x, y) => m.data[(y * m.cw + x) * 4 + 3] / 255, m.ox, m.oy, m.w, m.h, G, Hn);
    let mn = 0,
      mx = 0;
    for (let i = 0; i < og.length; i++) {
      mn += Math.min(og[i], cg[i]);
      mx += Math.max(og[i], cg[i]);
    }
    const iou = mx ? mn / mx : 0;
    const ratio = m.w / m.h / origAspect;
    // width differences are fixed later by squeezing/stretching, so only a mild penalty here
    let s = iou * Math.exp(-0.5 * Math.abs(Math.log(ratio)));
    if (swO > 0) {
      const swC = strokeRatio(
        (x, y) => x >= 0 && y >= 0 && x < m.cw && m.data[(y * m.cw + x) * 4 + 3] > 127,
        m.ox,
        m.oy,
        m.w,
        m.h,
      );
      if (swC > 0) s *= Math.exp(-2.2 * Math.abs(Math.log(swC / swO)));
    }
    c.score = s;
    return true;
  };
  const out = [];
  let k = 0;
  for (const c of cands) {
    if (score(c)) out.push(c);
    if (++k % 40 === 0) {
      if (onProgress) onProgress(0.5 + (k / cands.length) * 0.5);
      await U.nextFrame();
    }
  }
  out.sort((a, b2) => b2.score - a.score);
  // refine: try every weight of the top few families
  const topFams = [...new Set(out.slice(0, 12).map((c) => c.family))].slice(0, 3);
  for (const fam of topFams) {
    for (const w of Fonts.byName[fam].weights) {
      if (out.some((c) => c.family === fam && c.weight === w)) continue;
      await Fonts.ensure(fam, w, false, text);
      const c = { family: fam, weight: w };
      if (score(c)) out.push(c);
    }
  }
  out.sort((a, b2) => b2.score - a.score);
  // stage 2: re-check the best ones drawn at the photo's own pixel size, compared pixel for pixel.
  // The exact font lines up almost perfectly here, look-alikes don't.
  const Hn2 = U.clamp(oh, 12, 80),
    G2 = U.clamp(Math.round((Hn2 * ow) / oh), 6, 1000);
  const og2 = gridFrom(getO, b.x0, b.y0, ow, oh, G2, Hn2);
  const top = out.slice(0, 40);
  for (const c of top) {
    const m = c.h60 ? Analyze.ink(text, c.family, c.weight, false, (60 * oh) / c.h60) : null;
    if (!m) {
      c.score *= 0.5;
      continue;
    }
    const getC = (x, y) => {
      const a = m.data[(y * m.cw + x) * 4 + 3] / 255;
      return a > 0.5 ? 1 : a * 1.4;
    };
    const cg2 = gridFrom(getC, m.ox, m.oy, m.w, m.h, G2, Hn2);
    let mn = 0,
      mx = 0;
    for (let i = 0; i < og2.length; i++) {
      mn += Math.min(og2[i], cg2[i]);
      mx += Math.max(og2[i], cg2[i]);
    }
    let s = (mx ? mn / mx : 0) * Math.exp(-0.5 * Math.abs(Math.log(m.w / m.h / origAspect)));
    if (swO > 0) {
      const swC = strokeRatio(
        (x, y) => x >= 0 && y >= 0 && x < m.cw && m.data[(y * m.cw + x) * 4 + 3] > 127,
        m.ox,
        m.oy,
        m.w,
        m.h,
      );
      if (swC > 0) s *= Math.exp(-2.2 * Math.abs(Math.log(swC / swO)));
    }
    c.score = s;
  }
  const rest = out.slice(40);
  const maxTop = Math.max(0, ...top.map((c) => c.score));
  for (const c of rest) c.score = Math.min(c.score, maxTop * 0.6);
  out.sort((a, b2) => b2.score - a.score);
  // one entry per family
  const seen = new Set(),
    uniq = [];
  for (const c of out) {
    if (seen.has(c.family)) continue;
    seen.add(c.family);
    uniq.push(c);
  }
  return uniq;
};

/** Fit size, spacing, position and line layout of a font to the original text. */
Analyze.fit = function (A, family, weight, italic, lines) {
  const bands = A.bands;
  const bi = Analyze.mainBand(A);
  const b = bands[bi];
  const ow = b.x1 - b.x0,
    oh = b.y1 - b.y0;
  const txt = (lines[bi] || lines[0] || '').trim();
  let size,
    ls = 0,
    metrics = null;
  if (txt) {
    metrics = Analyze.ink(txt, family, weight, italic, 100);
  }
  let sx = 1;
  if (metrics) {
    size = (100 * oh) / metrics.h;
    // narrow or wide letters: compare the width of the actual letter
    // shapes with this font's letters and squeeze/stretch to match, instead of only changing spacing
    const chars = [...txt].filter((ch) => /[\p{L}\p{N}]/u.test(ch));
    const fw = chars
      .map((ch) => Analyze.ink(ch, family, weight, italic, size))
      .filter(Boolean)
      .map((m) => m.w);
    const live = (A.comps || []).filter(
      (c) => !c.dropped && c.y1 - c.y0 + 1 >= oh * 0.5 && c.y1 - c.y0 + 1 <= oh * 1.3,
    );
    const owGlyph = live.map((c) => c.x1 - c.x0 + 1);
    if (
      fw.length &&
      owGlyph.length &&
      Math.abs(owGlyph.length - fw.length) <= Math.max(1, Math.round(fw.length * 0.34))
    ) {
      sx = U.clamp(U.median(owGlyph) / U.median(fw), 0.55, 1.5);
      if (Math.abs(sx - 1) < 0.06) sx = 1;
      sx = Math.round(sx * 100) / 100;
    }
    const n = [...txt].length;
    const inkW = (metrics.w * size) / 100;
    // spacing is applied before the squeeze, so undo it when solving for the gap
    if (n > 1) ls = U.clamp((ow / sx - inkW) / (n - 1), -size * 0.08, size * 0.4);
  } else {
    size = oh / 0.72;
  }
  size = Math.round(size * 10) / 10;
  ls = Math.round(ls * 10) / 10;
  // Typewriters and fixed-width fonts put every character in an equal-width slot. If the original
  // letters sit at even steps, copy that slot width so the new text is spaced the same way.
  let mono = 0,
    monoX = null;
  if (metrics && bands.length === 1) {
    const slots = Analyze.charColumns(A, b);
    const chars = [...txt];
    if (slots.length >= 3 && slots.length === chars.filter((ch) => ch !== ' ').length) {
      const cs = slots.map((s) => (s.x0 + s.x1) / 2);
      const diffs = cs.slice(1).map((c, i) => c - cs[i]);
      const minD = Math.min(...diffs);
      const base = U.median(diffs.filter((d) => d < minD * 1.5));
      const ratios = diffs.map((d) => d / base);
      const cells = ratios.reduce((s, r) => s + Math.round(r), 0) + 1;
      const even = base > 0 && ratios.every((r) => Math.round(r) >= 1 && Math.abs(r - Math.round(r)) < 0.16);
      // spaces in the text take a slot too; the slot count must match the text
      if (even && cells === chars.length) {
        // proportional fonts would space these unevenly (narrow 1 and :), so this really is fixed-width
        const fixedWidths = chars
          .map((ch) => Analyze.ink(ch === ' ' ? 'n' : ch, family, weight, italic, size))
          .filter(Boolean)
          .map((m) => m.w);
        const varies = fixedWidths.length > 2 && Math.max(...fixedWidths) > Math.min(...fixedWidths) * 1.6;
        if (varies || slots.some((s) => s.x1 - s.x0 < base * 0.45)) {
          mono = Math.round((base / sx) * 100) / 100;
          monoX = cs[0] - base / 2;
          ls = 0;
        }
      }
    }
  }
  // baselines per band
  const baseOf = (k) => {
    const bb = bands[k];
    const t = (lines[k] || '').trim();
    const m = t ? Analyze.ink(t, family, weight, italic, size, ls) : null;
    if (m) return { y: bb.y0 - m.top, x: bb.x0 - m.left * sx, m };
    return { y: bb.y1, x: bb.x0, m: null };
  };
  const b0 = baseOf(0);
  let lineHeight = 1.2,
    align = 'left';
  if (bands.length > 1) {
    const bl = bands.map((_, k) => baseOf(k).y);
    let s = 0;
    for (let k = 1; k < bl.length; k++) s += bl[k] - bl[k - 1];
    lineHeight = Math.round((s / (bl.length - 1) / size) * 100) / 100;
    const std = (arr) => {
      const m = arr.reduce((a, c) => a + c, 0) / arr.length;
      return Math.sqrt(arr.reduce((a, c) => a + (c - m) * (c - m), 0) / arr.length);
    };
    const sl = std(bands.map((x) => x.x0)),
      sr = std(bands.map((x) => x.x1)),
      scn = std(bands.map((x) => (x.x0 + x.x1) / 2));
    align = sl <= sr && sl <= scn ? 'left' : scn <= sr ? 'center' : 'right';
  }
  let ax = b0.x;
  const f0 = bands[0];
  if (align === 'center') ax = (f0.x0 + f0.x1) / 2;
  if (align === 'right') ax = f0.x1 + (b0.m ? (b0.m.adv - b0.m.right) * sx : 0);
  if (mono) {
    ax = monoX;
    align = 'left';
  }
  const [x, y] = A.dToDoc(ax, b0.y);
  return {
    size,
    letterSpacing: ls,
    mono,
    x,
    y,
    rotation: A.angle,
    lineHeight,
    align,
    family,
    weight,
    italic,
    H: null,
    skewX: 0,
    scaleX: sx,
  };
};

// Character columns along a text line (in the straightened view): runs of columns with ink.
// Pieces stacked in the same columns (like the two dots of ":") count as one character.
Analyze.charColumns = function (A, b) {
  const { D, dw } = A;
  const cols = [];
  for (let u = b.x0; u < b.x1; u++) {
    let n = 0;
    for (let v = b.y0; v < b.y1; v++) if (D[v * dw + u] > 0.5) n++;
    cols.push(n);
  }
  let runs = [];
  for (let i = 0; i < cols.length; i++) {
    if (!cols[i]) continue;
    const last = runs[runs.length - 1];
    if (last && i - last.x1 <= 1) {
      last.x1 = i;
      last.ink += cols[i];
    } else runs.push({ x0: i, x1: i, ink: cols[i] });
  }
  const maxInk = Math.max(0, ...runs.map((r) => r.ink));
  runs = runs.filter((r) => r.ink >= maxInk * 0.04);
  return runs.map((r) => ({ x0: r.x0 + b.x0, x1: r.x1 + b.x0 + 1, ink: r.ink }));
};

// edge softness: compare partial-alpha ratio of the original with renders at several blurs
Analyze.estimateBlur = function (A, L) {
  const { region, sel, alpha } = A,
    rw = region.w;
  const near = U.dilate(A.ink, rw, region.h, 2);
  let partial = 0,
    full = 0;
  for (let y = sel.y0; y < sel.y1; y++)
    for (let x = sel.x0; x < sel.x1; x++) {
      const i = y * rw + x;
      if (!near[i]) continue;
      const a = alpha[i];
      if (a >= 0.5) full++;
      if (a > 0.2 && a < 0.8) partial++;
    }
  if (full < 10) return 0;
  const R0 = partial / full;
  const lay = Text.layout(L);
  const pad = Math.ceil(L.size * 0.5 + 12);
  const w = Math.ceil(lay.x1 - lay.x0 + pad * 2),
    h = Math.ceil(lay.y1 - lay.y0 + pad * 2);
  if (w * h > 8e6) return 0.5;
  const c = U.makeCanvas(w, h),
    ctx = U.ctx(c);
  let best = 0,
    bestE = Infinity;
  for (const bl of [0, 0.3, 0.55, 0.8, 1.1, 1.5, 2, 2.6, 3.4]) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const r = (A.angle * Math.PI) / 180;
    ctx.translate(w / 2, h / 2);
    ctx.rotate(r);
    ctx.translate(-w / 2, -h / 2);
    ctx.filter = bl ? `blur(${bl}px)` : 'none';
    Text.setFont(ctx, L);
    ctx.fillStyle = '#000';
    for (const ln of lay.lines)
      Text.drawLine(ctx, ln.t, pad - lay.x0 + ln.x, pad - lay.y0 + ln.y, L.letterSpacing, false, L.mono);
    ctx.filter = 'none';
    const d = ctx.getImageData(0, 0, w, h).data;
    let p = 0,
      f = 0;
    for (let i = 3; i < d.length; i += 4) {
      const a = d[i] / 255;
      if (a >= 0.5) f++;
      if (a > 0.2 && a < 0.8) p++;
    }
    if (!f) continue;
    const e = Math.abs(p / f - R0);
    if (e < bestE) {
      bestE = e;
      best = bl;
    }
  }
  return best;
};
