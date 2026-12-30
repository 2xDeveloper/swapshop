// SwapShop - text layers: layout, transform, realistic rendering
'use strict';

const Text = {};
Text._m = U.makeCanvas(8, 8).getContext('2d');
Text.hasLS = 'letterSpacing' in CanvasRenderingContext2D.prototype;

Text.defaults = () => ({
  type: 'text',
  name: 'Text',
  visible: true,
  opacity: 1,
  blend: 'source-over',
  text: 'Your text',
  family: 'Inter',
  weight: 700,
  italic: false,
  size: 64,
  color: '#ffffff',
  letterSpacing: 0,
  mono: 0,
  lineHeight: 1.2,
  align: 'left',
  x: 100,
  y: 100,
  rotation: 0,
  skewX: 0,
  scaleX: 1,
  H: null,
  blur: 0,
  grain: 0,
  lighting: 0,
  strokeW: 0,
  strokeColor: '#000000',
  shadowOpacity: 0,
  shadowBlur: 6,
  shadowX: 3,
  shadowY: 3,
  shadowColor: '#000000',
  match: null,
});

Text.setFont = (ctx, L, size) => {
  ctx.font = Fonts.cssFont(L.family, L.weight, L.italic, size == null ? L.size : size);
  if (Text.hasLS) ctx.letterSpacing = (size == null ? L.letterSpacing : (L.letterSpacing * size) / L.size) + 'px';
};

Text.measure = (ctx, t, ls, mono) => {
  if (!t) return 0;
  if (mono) return [...t].length * mono;
  if (Text.hasLS) return ctx.measureText(t).width - ls;
  let w = 0;
  for (const ch of t) w += ctx.measureText(ch).width + ls;
  return w - ls;
};

// mono = fixed slot width per character (like a typewriter): each character centered in its slot
Text.drawLine = (ctx, t, x, y, ls, stroke, mono) => {
  if (mono) {
    const prev = Text.hasLS ? ctx.letterSpacing : null;
    if (Text.hasLS) ctx.letterSpacing = '0px';
    let i = 0;
    for (const ch of t) {
      const cx = x + i * mono + (mono - ctx.measureText(ch).width) / 2;
      stroke ? ctx.strokeText(ch, cx, y) : ctx.fillText(ch, cx, y);
      i++;
    }
    if (Text.hasLS) ctx.letterSpacing = prev;
    return;
  }
  if (Text.hasLS || !ls) {
    stroke ? ctx.strokeText(t, x, y) : ctx.fillText(t, x, y);
    return;
  }
  for (const ch of t) {
    stroke ? ctx.strokeText(ch, x, y) : ctx.fillText(ch, x, y);
    x += ctx.measureText(ch).width + ls;
  }
};

Text.layout = function (L) {
  const c = Text._m;
  Text.setFont(c, L);
  const lines = String(L.text).split('\n');
  const m = c.measureText('HgÁjy');
  const asc = m.fontBoundingBoxAscent || L.size * 0.9;
  const desc = m.fontBoundingBoxDescent || L.size * 0.25;
  const lh = L.lineHeight * L.size;
  let x0 = Infinity,
    x1 = -Infinity;
  const out = lines.map((t, i) => {
    const w = Text.measure(c, t, L.letterSpacing, L.mono);
    const x = L.align === 'center' ? -w / 2 : L.align === 'right' ? -w : 0;
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x + w);
    return { t, w, x, y: i * lh };
  });
  if (x1 - x0 < 1) {
    x0 = -L.size * 0.15;
    x1 = L.size * 0.15;
  }
  return { lines: out, asc, desc, lh, x0, x1, y0: -asc, y1: (lines.length - 1) * lh + desc };
};

Text.matrix = function (L) {
  const r = (L.rotation * Math.PI) / 180,
    k = Math.tan((L.skewX * Math.PI) / 180);
  let M = [1, 0, 0, 1, L.x, L.y];
  M = U.mMul(M, [Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0]);
  M = U.mMul(M, [1, 0, k, 1, 0, 0]);
  M = U.mMul(M, [L.scaleX, 0, 0, 1, 0, 0]);
  return M;
};
Text.H = (L) => L.H || U.affineToH(Text.matrix(L));
Text.toDoc = (L, x, y) => (L.H ? U.hApply(L.H, x, y) : U.mApply(Text.matrix(L), x, y));

Text.localRect = (L) => {
  const lay = Text.layout(L);
  return { x0: lay.x0, y0: lay.y0, x1: lay.x1, y1: lay.y1, lay };
};
Text.corners = (L, pad = 0) => {
  const r = Text.localRect(L);
  return [
    [r.x0 - pad, r.y0 - pad],
    [r.x1 + pad, r.y0 - pad],
    [r.x1 + pad, r.y1 + pad],
    [r.x0 - pad, r.y1 + pad],
  ].map(([x, y]) => Text.toDoc(L, x, y));
};
Text.hit = (L, x, y) => U.pointInPoly(Text.corners(L, 4), x, y);

function rgba(hex, a) {
  const [r, g, b] = U.hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

function drawGlyphs(ctx, L, lay, scale, blurPx) {
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  Text.setFont(ctx, L);
  ctx.filter = blurPx > 0.05 ? `blur(${blurPx}px)` : 'none';
  let shadowLeft = L.shadowOpacity > 0;
  const setShadow = (on) => {
    if (on) {
      ctx.shadowColor = rgba(L.shadowColor, L.shadowOpacity);
      ctx.shadowBlur = L.shadowBlur * scale;
      ctx.shadowOffsetX = L.shadowX * scale;
      ctx.shadowOffsetY = L.shadowY * scale;
    } else {
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = ctx.shadowOffsetY = 0;
    }
  };
  if (L.strokeW > 0) {
    setShadow(shadowLeft);
    shadowLeft = false;
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    ctx.lineWidth = L.strokeW * 2;
    ctx.strokeStyle = L.strokeColor;
    for (const ln of lay.lines) if (ln.t) Text.drawLine(ctx, ln.t, ln.x, ln.y, L.letterSpacing, true, L.mono);
  }
  setShadow(shadowLeft);
  ctx.fillStyle = L.color;
  for (const ln of lay.lines) if (ln.t) Text.drawLine(ctx, ln.t, ln.x, ln.y, L.letterSpacing, false, L.mono);
  setShadow(false);
  ctx.filter = 'none';
}

const RENDER_KEYS = [
  'text',
  'family',
  'weight',
  'italic',
  'size',
  'color',
  'letterSpacing',
  'mono',
  'lineHeight',
  'align',
  'x',
  'y',
  'rotation',
  'skewX',
  'scaleX',
  'H',
  'blur',
  'grain',
  'lighting',
  'strokeW',
  'strokeColor',
  'shadowOpacity',
  'shadowBlur',
  'shadowX',
  'shadowY',
  'shadowColor',
];

/** Render a text layer to a doc-aligned bitmap. env: {docW, docH, belowKey, belowFn(x,y,w,h)->ImageData|null} */
Text.render = function (L, env) {
  // unchanged text that was picked from the photo: show the real letters (moved/resized with the layer)
  const lf = L.lift,
    r = lf && lf.ref;
  if (
    r &&
    L.text === lf.text &&
    !L.H &&
    L.family === r.family &&
    L.weight === r.weight &&
    L.color === r.color &&
    Math.abs(L.rotation - r.rotation) < 0.01
  ) {
    const k = L.size / r.size;
    return {
      canvas: lf.canvas,
      x: L.x + (lf.x - r.x) * k,
      y: L.y + (lf.y - r.y) * k,
      w: lf.canvas.width * k,
      h: lf.canvas.height * k,
    };
  }
  const key =
    JSON.stringify(RENDER_KEYS.map((k) => L[k])) +
    '|' +
    env.docW +
    'x' +
    env.docH +
    '|' +
    (L.lighting > 0 ? env.belowKey : '');
  if (L._cache && L._cache.key === key) return L._cache.out;
  const out = renderUncached(L, env);
  L._cache = { key, out };
  return out;
};

function renderUncached(L, env) {
  const lay = Text.layout(L);
  const pad =
    L.size * 0.4 +
    L.blur * 3 +
    L.strokeW * 2 +
    (L.shadowOpacity > 0 ? L.shadowBlur * 2 + Math.abs(L.shadowX) + Math.abs(L.shadowY) : 0) +
    4;
  const lx0 = lay.x0 - pad,
    ly0 = lay.y0 - pad,
    lx1 = lay.x1 + pad,
    ly1 = lay.y1 + pad;
  const pts = [
    [lx0, ly0],
    [lx1, ly0],
    [lx1, ly1],
    [lx0, ly1],
  ].map(([x, y]) => Text.toDoc(L, x, y));
  let bx0 = Math.floor(Math.min(...pts.map((p) => p[0]))),
    by0 = Math.floor(Math.min(...pts.map((p) => p[1])));
  let bx1 = Math.ceil(Math.max(...pts.map((p) => p[0]))),
    by1 = Math.ceil(Math.max(...pts.map((p) => p[1])));
  bx0 = Math.max(bx0, -50);
  by0 = Math.max(by0, -50);
  bx1 = Math.min(bx1, env.docW + 50);
  by1 = Math.min(by1, env.docH + 50);
  const bw = bx1 - bx0,
    bh = by1 - by0;
  if (bw <= 0 || bh <= 0 || bw * bh > 40e6 || !isFinite(bw + bh)) return null;
  const cv = U.makeCanvas(bw, bh);
  const ctx = U.ctx(cv);

  if (!L.H) {
    const M = Text.matrix(L);
    ctx.setTransform(M[0], M[1], M[2], M[3], M[4] - bx0, M[5] - by0);
    drawGlyphs(ctx, L, lay, 1, L.blur);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  } else {
    // perspective: render flat (supersampled), then inverse-warp
    const edge = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const sx = Math.max(edge(pts[0], pts[1]), edge(pts[3], pts[2])) / (lx1 - lx0);
    const sy = Math.max(edge(pts[0], pts[3]), edge(pts[1], pts[2])) / (ly1 - ly0);
    let s = U.clamp(Math.max(sx, sy) * 1.5, 0.5, 4);
    while ((lx1 - lx0) * (ly1 - ly0) * s * s > 16e6 && s > 0.3) s *= 0.8;
    const fw = Math.ceil((lx1 - lx0) * s),
      fh = Math.ceil((ly1 - ly0) * s);
    const flat = U.makeCanvas(fw, fh),
      fctx = U.ctx(flat);
    fctx.setTransform(s, 0, 0, s, -lx0 * s, -ly0 * s);
    drawGlyphs(fctx, L, lay, s, 0);
    const src = fctx.getImageData(0, 0, fw, fh).data;
    const dst = ctx.createImageData(bw, bh),
      d = dst.data;
    const Hi = U.hInv(L.H);
    for (let y = 0; y < bh; y++)
      for (let x = 0; x < bw; x++) {
        const X = bx0 + x + 0.5,
          Y = by0 + y + 0.5;
        const w = Hi[6] * X + Hi[7] * Y + Hi[8];
        const lx = (Hi[0] * X + Hi[1] * Y + Hi[2]) / w,
          ly = (Hi[3] * X + Hi[4] * Y + Hi[5]) / w;
        const fx = (lx - lx0) * s - 0.5,
          fy = (ly - ly0) * s - 0.5;
        if (fx < -1 || fy < -1 || fx >= fw || fy >= fh) continue;
        const x0 = Math.floor(fx),
          y0 = Math.floor(fy),
          ax = fx - x0,
          ay = fy - y0;
        let r = 0,
          g = 0,
          b = 0,
          a = 0;
        for (let j = 0; j < 4; j++) {
          const xx = x0 + (j & 1),
            yy = y0 + (j >> 1);
          if (xx < 0 || yy < 0 || xx >= fw || yy >= fh) continue;
          const wt = (j & 1 ? ax : 1 - ax) * (j >> 1 ? ay : 1 - ay);
          const i = (yy * fw + xx) * 4,
            al = src[i + 3] * wt;
          r += src[i] * al;
          g += src[i + 1] * al;
          b += src[i + 2] * al;
          a += al;
        }
        if (a <= 0) continue;
        const o = (y * bw + x) * 4;
        d[o] = r / a;
        d[o + 1] = g / a;
        d[o + 2] = b / a;
        d[o + 3] = a;
      }
    ctx.putImageData(dst, 0, 0);
    if (L.blur > 0.05) {
      const tmp = U.cloneCanvas(cv);
      ctx.clearRect(0, 0, bw, bh);
      ctx.filter = `blur(${L.blur}px)`;
      ctx.drawImage(tmp, 0, 0);
      ctx.filter = 'none';
    }
  }

  if (L.grain > 0 || L.lighting > 0) {
    const id = ctx.getImageData(0, 0, bw, bh),
      d = id.data;
    let below = null,
      mean = 128;
    if (L.lighting > 0 && env.belowFn) {
      // blurred, so only the light falloff carries over (not small specks)
      below = env.belowFn(bx0, by0, bw, bh, Math.max(1.5, L.size * 0.08));
      if (below) {
        const bd = below.data;
        let s = 0,
          n = 0;
        for (let i = 0; i < bw * bh; i++) {
          const a = d[i * 4 + 3];
          if (a < 40 || bd[i * 4 + 3] < 10) continue;
          s += U.lum(bd[i * 4], bd[i * 4 + 1], bd[i * 4 + 2]) * a;
          n += a;
        }
        if (n > 0) mean = Math.max(24, s / n);
        else below = null;
      }
    }
    const seed = (L.id || 1) * 7919;
    for (let y = 0; y < bh; y++)
      for (let x = 0; x < bw; x++) {
        const i = (y * bw + x) * 4;
        if (!d[i + 3]) continue;
        let r = d[i],
          g = d[i + 1],
          b = d[i + 2];
        if (below && below.data[i + 3] > 10) {
          const bd = below.data;
          const ratio = U.clamp(U.lum(bd[i], bd[i + 1], bd[i + 2]) / mean, 0.35, 1.8);
          const f = 1 + L.lighting * (ratio - 1);
          r *= f;
          g *= f;
          b *= f;
        }
        if (L.grain > 0) {
          const n = U.hashNoise(bx0 + x, by0 + y, seed) * L.grain;
          r += n;
          g += n;
          b += n;
        }
        d[i] = r;
        d[i + 1] = g;
        d[i + 2] = b;
      }
    ctx.putImageData(id, 0, 0);
  }
  return { canvas: cv, x: bx0, y: by0 };
}

// Keep the visual position when switching alignment
Text.setAlign = function (L, align) {
  if (L.align === align) return {};
  const lay = Text.layout(L);
  const w = lay.lines[0] ? lay.lines[0].w : 0;
  const pos = { left: 0, center: 0.5, right: 1 };
  const dx = (pos[align] - pos[L.align]) * w; // local shift of anchor
  if (L.H) {
    // new local coords: old local = new local + dx  => H' = H * T(dx,0)
    const H = L.H;
    return { align, H: [H[0], H[1], H[0] * dx + H[2], H[3], H[4], H[3] * dx + H[5], H[6], H[7], H[6] * dx + H[8]] };
  }
  const [nx, ny] = Text.toDoc(L, dx, 0);
  return { align, x: nx, y: ny };
};
