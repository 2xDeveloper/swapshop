// SwapShop - document, layers, history, compositing, adjustments
'use strict';

const Doc = {
  w: 0,
  h: 0,
  layers: [],
  activeId: null,
  name: 'image',
  undo: [],
  redo: [],
  _lastCk: null,
};
let _ver = 1;

Doc.has = () => Doc.w > 0;
Doc.active = () => Doc.layers.find((l) => l.id === Doc.activeId) || null;
Doc.get = (id) => Doc.layers.find((l) => l.id === id) || null;
Doc.index = (id) => Doc.layers.findIndex((l) => l.id === id);
Doc.touch = (L) => {
  if (L) L.v = ++_ver;
  App.render();
};

Doc.defaultAdj = () => ({
  brightness: 0,
  contrast: 0,
  saturation: 0,
  warmth: 0,
  hue: 0,
  sharpen: 0,
  blur: 0,
  vignette: 0,
  grain: 0,
});
Doc.adjIsDefault = (a) => !a || Object.keys(a).every((k) => !a[k]);

Doc.newImageLayer = (canvas, name, x = 0, y = 0) => ({
  id: U.uid(),
  type: 'image',
  name: name || 'Layer',
  visible: true,
  opacity: 1,
  blend: 'source-over',
  x,
  y,
  canvas,
  adj: Doc.defaultAdj(),
  v: ++_ver,
});
Doc.newTextLayer = (props) => Object.assign(Text.defaults(), props, { id: U.uid(), v: ++_ver });

Doc.open = (canvas, name) => {
  Doc.w = canvas.width;
  Doc.h = canvas.height;
  Doc.name = name || 'image';
  const L = Doc.newImageLayer(canvas, 'Background');
  Doc.layers = [L];
  Doc.activeId = L.id;
  Doc.undo = [];
  Doc.redo = [];
  Doc._lastCk = null;
  Doc.fontMemory = [];
  Doc.original = U.cloneCanvas(canvas);
};

Doc.addLayer = (L, aboveId) => {
  const i = aboveId != null ? Doc.index(aboveId) : Doc.layers.length - 1;
  Doc.layers.splice(i + 1, 0, L);
  Doc.activeId = L.id;
  Doc.touch(L);
  return L;
};
Doc.update = (L, props) => {
  Object.assign(L, props);
  Doc.touch(L);
};

// ---------------- history
Doc.snapshot = () => ({
  w: Doc.w,
  h: Doc.h,
  activeId: Doc.activeId,
  original: Doc.original,
  layers: Doc.layers.map((l) => ({ ...l })),
});
Doc.restore = (s) => {
  Doc.w = s.w;
  Doc.h = s.h;
  Doc.activeId = s.activeId;
  Doc.original = s.original;
  Doc.layers = s.layers.map((l) => ({ ...l }));
  App.onDocChanged();
  PageText.scan();
};
// Call BEFORE making a change. Repeated calls with the same key within 1.2s merge into one step.
Doc.checkpoint = (key) => {
  const now = performance.now();
  if (key && Doc._lastCk && Doc._lastCk.key === key && now - Doc._lastCk.t < 1200) {
    Doc._lastCk.t = now;
    return;
  }
  Doc.undo.push(Doc.snapshot());
  if (Doc.undo.length > 60) Doc.undo.shift();
  Doc.redo = [];
  Doc._lastCk = { key, t: now };
};
Doc.doUndo = () => {
  if (App.pending) {
    Replace.cancel();
    return;
  }
  if (!Doc.undo.length) return;
  Doc.redo.push(Doc.snapshot());
  Doc.restore(Doc.undo.pop());
  Doc._lastCk = null;
};
Doc.doRedo = () => {
  if (!Doc.redo.length) return;
  Doc.undo.push(Doc.snapshot());
  Doc.restore(Doc.redo.pop());
  Doc._lastCk = null;
};

// copy-on-write pixel edit: returns a fresh canvas set on the layer
Doc.beginPixelEdit = (L) => {
  L.canvas = U.cloneCanvas(L.canvas);
  return L.canvas;
};

// ---------------- adjustments (non-destructive per image layer)
Doc.layerBitmap = (L) => {
  if (Doc.adjIsDefault(L.adj)) return L.canvas;
  const key = L.canvas._uid + ':' + L.v + ':' + JSON.stringify(L.adj);
  if (L._adjCache && L._adjCache.key === key) return L._adjCache.out;
  const out = applyAdjust(L.canvas, L.adj, L.id);
  L._adjCache = { key, out };
  return out;
};

function applyAdjust(src, a, seed) {
  const w = src.width,
    h = src.height;
  const out = U.makeCanvas(w, h),
    ctx = U.ctx(out);
  const f = [];
  if (a.brightness) f.push(`brightness(${1 + a.brightness / 100})`);
  if (a.contrast) f.push(`contrast(${1 + a.contrast / 100})`);
  if (a.saturation) f.push(`saturate(${1 + a.saturation / 100})`);
  if (a.hue) f.push(`hue-rotate(${a.hue}deg)`);
  if (a.blur) f.push(`blur(${a.blur / 10}px)`);
  ctx.filter = f.length ? f.join(' ') : 'none';
  ctx.drawImage(src, 0, 0);
  ctx.filter = 'none';
  if (!(a.warmth || a.sharpen || a.vignette || a.grain)) return out;
  const id = ctx.getImageData(0, 0, w, h),
    d = id.data;
  let bl = null;
  if (a.sharpen) {
    const b = U.makeCanvas(w, h),
      bctx = U.ctx(b);
    bctx.filter = 'blur(1.2px)';
    bctx.drawImage(out, 0, 0);
    bctx.filter = 'none';
    bl = bctx.getImageData(0, 0, w, h).data;
  }
  const amt = a.sharpen / 50,
    wt = a.warmth * 0.35,
    vg = a.vignette / 100,
    gr = a.grain * 0.4;
  const cx = w / 2,
    cy = h / 2,
    maxR = Math.hypot(cx, cy);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      let r = d[i],
        g = d[i + 1],
        b = d[i + 2];
      if (bl) {
        r += (r - bl[i]) * amt;
        g += (g - bl[i + 1]) * amt;
        b += (b - bl[i + 2]) * amt;
      }
      if (wt) {
        r += wt;
        b -= wt;
        g += wt * 0.15;
      }
      if (vg) {
        const t = U.smoothstep(0.45, 1.05, Math.hypot(x - cx, y - cy) / maxR);
        const k = vg > 0 ? 1 - vg * t * 0.85 : 1 - vg * t * 0.6;
        if (vg > 0) {
          r *= k;
          g *= k;
          b *= k;
        } else {
          r += (255 - r) * (1 - k);
          g += (255 - g) * (1 - k);
          b += (255 - b) * (1 - k);
        }
      }
      if (gr) {
        const n = U.hashNoise(x, y, seed) * gr;
        r += n;
        g += n;
        b += n;
      }
      d[i] = r;
      d[i + 1] = g;
      d[i + 2] = b;
    }
  ctx.putImageData(id, 0, 0);
  return out;
}

// ---------------- compositing
Doc.belowKey = (idx) =>
  Doc.layers
    .slice(0, idx)
    .map((l) => l.id + ':' + l.v + ':' + (l.visible ? 1 : 0) + ':' + l.opacity + ':' + l.blend)
    .join(',');

Doc.layerDraw = (L, idx) => {
  if (L.type === 'text') {
    return Text.render(L, {
      docW: Doc.w,
      docH: Doc.h,
      belowKey: Doc.belowKey(idx),
      belowFn: (x, y, w, h, blur) => {
        const c = U.makeCanvas(w, h),
          cx = U.ctx(c);
        Doc.compositeInto(cx, idx, -x, -y);
        if (!blur) return cx.getImageData(0, 0, w, h);
        const b = U.makeCanvas(w, h),
          bx = U.ctx(b);
        bx.filter = `blur(${blur}px)`;
        bx.drawImage(c, 0, 0);
        bx.filter = 'none';
        return bx.getImageData(0, 0, w, h);
      },
    });
  }
  if (L._preview)
    return { canvas: Doc.layerBitmap(L), x: L._preview.x, y: L._preview.y, w: L._preview.w, h: L._preview.h };
  return { canvas: Doc.layerBitmap(L), x: L.x, y: L.y };
};

function drawLayer(ctx, L, idx, ox = 0, oy = 0) {
  if (!L.visible) return;
  const r = Doc.layerDraw(L, idx);
  if (!r) return;
  ctx.globalAlpha = L.opacity;
  ctx.globalCompositeOperation = L.blend || 'source-over';
  if (r.w) ctx.drawImage(r.canvas, r.x + ox, r.y + oy, r.w, r.h);
  else ctx.drawImage(r.canvas, r.x + ox, r.y + oy);
}

// draw layers [0, upto) into ctx (ctx already transformed to doc space, plus optional offset)
Doc.compositeInto = (ctx, upto = Doc.layers.length, ox = 0, oy = 0) => {
  for (let i = 0; i < upto; i++) drawLayer(ctx, Doc.layers[i], i, ox, oy);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
};

Doc.flatten = (upto) => {
  const c = U.makeCanvas(Doc.w, Doc.h);
  Doc.compositeInto(U.ctx(c), upto);
  return c;
};

// ---------------- layer ops
Doc.mergeDown = () => {
  const L = Doc.active();
  const i = Doc.index(L && L.id);
  if (i < 1) return;
  const B = Doc.layers[i - 1];
  Doc.checkpoint();
  const c = U.makeCanvas(Doc.w, Doc.h),
    ctx = U.ctx(c);
  drawLayer(ctx, B, i - 1);
  drawLayer(ctx, L, i);
  const M = Doc.newImageLayer(c, B.name);
  Doc.layers.splice(i - 1, 2, M);
  Doc.activeId = M.id;
  App.onDocChanged();
};
Doc.flattenAll = () => {
  if (Doc.layers.length < 2) return;
  Doc.checkpoint();
  const M = Doc.newImageLayer(Doc.flatten(), 'Background');
  Doc.layers = [M];
  Doc.activeId = M.id;
  App.onDocChanged();
};
Doc.duplicate = () => {
  const L = Doc.active();
  if (!L) return;
  Doc.checkpoint();
  const C = { ...L, id: U.uid(), name: L.name + ' copy', v: ++_ver, _cache: null, _adjCache: null };
  if (C.type === 'image') C.canvas = U.cloneCanvas(L.canvas);
  Doc.layers.splice(Doc.index(L.id) + 1, 0, C);
  Doc.activeId = C.id;
  App.onDocChanged();
};
Doc.remove = () => {
  const L = Doc.active();
  if (!L) return;
  if (App.pending && (App.pending.textId === L.id || App.pending.patchId === L.id)) {
    Replace.cancel();
    return;
  }
  Doc.checkpoint();
  const i = Doc.index(L.id);
  Doc.layers.splice(i, 1);
  const n = Doc.layers[Math.max(0, i - 1)];
  Doc.activeId = n ? n.id : null;
  App.onDocChanged();
};
Doc.move = (dir) => {
  const L = Doc.active();
  if (!L) return;
  const i = Doc.index(L.id),
    j = i + dir;
  if (j < 0 || j >= Doc.layers.length) return;
  Doc.checkpoint();
  [Doc.layers[i], Doc.layers[j]] = [Doc.layers[j], Doc.layers[i]];
  App.onDocChanged();
};
// Crop, rotate and flip also apply to the untouched copy of the picture, so "compare" stays
// lined up, and the words are looked up again at their new places.
function reframeOriginal(w, h, transform) {
  const c = U.makeCanvas(w, h),
    ctx = U.ctx(c);
  transform(ctx);
  ctx.drawImage(Doc.original, 0, 0);
  Doc.original = c;
  PageText.scan();
}
Doc.crop = (x, y, w, h) => {
  x = Math.round(x);
  y = Math.round(y);
  w = Math.round(w);
  h = Math.round(h);
  if (w < 2 || h < 2) return;
  Doc.checkpoint();
  Doc.layers = Doc.layers.map((L) => {
    const C = { ...L, v: ++_ver, _cache: null };
    if (L.type === 'image') {
      C.x = L.x - x;
      C.y = L.y - y;
    } else if (L.H) C.H = U.hMulTranslate(-x, -y, L.H);
    else {
      C.x = L.x - x;
      C.y = L.y - y;
    }
    return C;
  });
  Doc.w = w;
  Doc.h = h;
  reframeOriginal(w, h, (ctx) => ctx.translate(-x, -y));
  App.onDocChanged();
  App.fit();
};
Doc.rotateDoc = (cw) => {
  Doc.checkpoint();
  const nw = Doc.h,
    nh = Doc.w;
  const turn = (ctx, w, h) => {
    ctx.translate(cw ? w : 0, cw ? 0 : h);
    ctx.rotate(cw ? Math.PI / 2 : -Math.PI / 2);
  };
  Doc.layers = Doc.layers.map((L) => {
    const C = { ...L, v: ++_ver, _cache: null };
    if (L.type === 'image') {
      const c = U.makeCanvas(L.canvas.height, L.canvas.width),
        ctx = U.ctx(c);
      turn(ctx, c.width, c.height);
      ctx.drawImage(L.canvas, 0, 0);
      C.canvas = c;
      C.x = cw ? nw - (L.y + L.canvas.height) : L.y;
      C.y = cw ? L.x : nh - (L.x + L.canvas.width);
    } else {
      const H = Text.H(L);
      // doc map (x,y) -> cw: (nw - y, x) ; ccw: (y, nh - x)
      const R = cw ? [0, -1, nw, 1, 0, 0, 0, 0, 1] : [0, 1, 0, -1, 0, nh, 0, 0, 1];
      C.H = U.hMul(R, H);
    }
    return C;
  });
  Doc.w = nw;
  Doc.h = nh;
  reframeOriginal(nw, nh, (ctx) => turn(ctx, nw, nh));
  App.onDocChanged();
  App.fit();
};
const textCenter = (L) => {
  const q = Text.corners(L);
  return [0, 1].map((k) => q.reduce((s, p) => s + p[k], 0) / 4);
};
Doc.flipDoc = () => {
  Doc.checkpoint();
  Doc.layers = Doc.layers.map((L) => {
    const C = { ...L, v: ++_ver, _cache: null };
    if (L.type === 'image') {
      const c = U.makeCanvas(L.canvas.width, L.canvas.height),
        ctx = U.ctx(c);
      ctx.translate(c.width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(L.canvas, 0, 0);
      C.canvas = c;
      C.x = Doc.w - (L.x + L.canvas.width);
    } else {
      // text stays readable: only its place and tilt are mirrored
      if (!L.H) Object.assign(C, { rotation: -L.rotation, skewX: -L.skewX });
      const [x0, y0] = textCenter(L),
        [x1, y1] = textCenter(C);
      const dx = Doc.w - x0 - x1,
        dy = y0 - y1;
      if (L.H) C.H = U.hMulTranslate(dx, dy, L.H);
      else Object.assign(C, { x: L.x + dx, y: L.y + dy });
    }
    return C;
  });
  reframeOriginal(Doc.w, Doc.h, (ctx) => {
    ctx.translate(Doc.w, 0);
    ctx.scale(-1, 1);
  });
  App.onDocChanged();
};
