// SwapShop - tools
'use strict';

const Tools = { list: {} };
Tools.get = (n) => Tools.list[n] || {};
Tools.cursorFor = (t) =>
  ({
    move: 'default',
    replace: 'crosshair',
    text: 'text',
    remove: 'none',
    brush: 'none',
    eraser: 'none',
    crop: 'crosshair',
    eyedropper: 'copy',
    hand: 'grab',
  })[t] || 'default';

// ---------- geometry helpers
Tools.imageBox = (L) =>
  L._preview
    ? { x: L._preview.x, y: L._preview.y, w: L._preview.w, h: L._preview.h }
    : { x: L.x, y: L.y, w: L.canvas.width, h: L.canvas.height };
Tools.boxCorners = (b) => [
  [b.x, b.y],
  [b.x + b.w, b.y],
  [b.x + b.w, b.y + b.h],
  [b.x, b.y + b.h],
];
Tools.rotKnob = (L) => {
  const q = Text.corners(L, 2);
  const tm = [(q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2];
  const bm = [(q[3][0] + q[2][0]) / 2, (q[3][1] + q[2][1]) / 2];
  const d = Math.hypot(tm[0] - bm[0], tm[1] - bm[1]) || 1;
  const k = 26 / App.zoom;
  return [tm[0] + ((tm[0] - bm[0]) / d) * k, tm[1] + ((tm[1] - bm[1]) / d) * k];
};
const near = (a, b, px = 9) => Math.hypot(a[0] - b[0], a[1] - b[1]) * App.zoom <= px;

Tools.hitLayer = function (p) {
  for (let i = Doc.layers.length - 1; i >= 0; i--) {
    const L = Doc.layers[i];
    if (!L.visible) continue;
    if (L.type === 'text') {
      if (L.text && Text.hit(L, p[0], p[1])) return L;
      continue;
    }
    const x = Math.floor(p[0] - L.x),
      y = Math.floor(p[1] - L.y);
    if (x < 0 || y < 0 || x >= L.canvas.width || y >= L.canvas.height) continue;
    if (L.isPatch) continue; // cleanup patches are not grabbed by clicking
    const a = U.ctx(L.canvas).getImageData(x, y, 1, 1).data[3];
    if (a > 10) return L;
  }
  return null;
};

Tools.selectLayer = (L) => {
  if (!L || Doc.activeId === L.id) return;
  if (App.pending && L.id !== App.pending.textId) Replace.done();
  Doc.activeId = L.id;
  UI.refreshLayers();
  UI.refreshProps();
  App.render();
};

Tools.nudge = (key, n) => {
  const L = Doc.active();
  if (!L) return;
  const dx = key === 'ArrowLeft' ? -n : key === 'ArrowRight' ? n : 0,
    dy = key === 'ArrowUp' ? -n : key === 'ArrowDown' ? n : 0;
  Doc.checkpoint('nudge');
  if (L.type === 'text' && L.H) Doc.update(L, { H: U.hMulTranslate(dx, dy, L.H) });
  else Doc.update(L, { x: L.x + dx, y: L.y + dy });
};

Tools.pickColor = function (p) {
  const flat = Doc.flatten();
  const x = Math.floor(p[0]),
    y = Math.floor(p[1]);
  if (x < 0 || y < 0 || x >= Doc.w || y >= Doc.h) return;
  const d = U.ctx(flat).getImageData(x, y, 1, 1).data;
  const hex = U.rgbToHex(d[0], d[1], d[2]);
  const L = Doc.active();
  if (L && L.type === 'text') {
    Doc.checkpoint('color');
    Doc.update(L, { color: hex });
    UI.syncProps();
  } else {
    App.brush.color = hex;
    UI.refreshOptions();
  }
  App.toast('Picked ' + hex);
};

// ---------- Move
Tools.list.move = {
  down(p) {
    const L = Doc.active();
    const d = App.drag;
    if (L && L.type === 'text' && L.text) {
      if (!L.H && near(p, Tools.rotKnob(L))) {
        d.mode = 'rotate';
        d.L = L;
        d.rot0 = L.rotation;
        d.anchor = Text.toDoc(L, 0, 0);
        return;
      }
      const q = Text.corners(L, 2);
      for (let i = 0; i < 4; i++)
        if (near(p, q[i])) {
          d.L = L;
          if (L.H) {
            d.mode = 'corner';
            d.i = i;
            d.quad0 = Text.corners(L, 0);
            d.H0 = L.H;
          } else {
            d.mode = 'scale';
            d.size0 = L.size;
            d.ls0 = L.letterSpacing;
            d.stroke0 = L.strokeW;
            d.anchor = Text.toDoc(L, 0, 0);
          }
          return;
        }
    }
    if (L && L.type === 'image') {
      const b = Tools.imageBox(L);
      const cs = Tools.boxCorners(b);
      for (let i = 0; i < 4; i++)
        if (near(p, cs[i])) {
          d.mode = 'iscale';
          d.L = L;
          d.i = i;
          d.b0 = b;
          return;
        }
    }
    const hit = Tools.hitLayer(p);
    if (hit) Tools.selectLayer(hit);
    const T = hit || Doc.active();
    if (!T) return;
    d.mode = 'drag';
    d.L = T;
    d.x0 = T.x;
    d.y0 = T.y;
    d.H0 = T.H;
  },
  move(p, e) {
    const d = App.drag,
      L = d.L;
    if (!L || !d.moved) return;
    if (!d.ck) {
      Doc.checkpoint();
      d.ck = true;
    }
    const dx = p[0] - d.start[0],
      dy = p[1] - d.start[1];
    if (d.mode === 'drag') {
      if (L.type === 'text' && L.H) Doc.update(L, { H: U.hMulTranslate(dx, dy, d.H0) });
      else Doc.update(L, { x: Math.round((d.x0 + dx) * 10) / 10, y: Math.round((d.y0 + dy) * 10) / 10 });
    } else if (d.mode === 'rotate') {
      const a0 = Math.atan2(d.start[1] - d.anchor[1], d.start[0] - d.anchor[0]);
      const a1 = Math.atan2(p[1] - d.anchor[1], p[0] - d.anchor[0]);
      let r = d.rot0 + ((a1 - a0) * 180) / Math.PI;
      if (e.shiftKey) r = Math.round(r / 15) * 15;
      r = ((r + 540) % 360) - 180;
      Doc.update(L, { rotation: Math.round(r * 10) / 10 });
    } else if (d.mode === 'scale') {
      const r0 = Math.hypot(d.start[0] - d.anchor[0], d.start[1] - d.anchor[1]) || 1;
      const k = Math.max(0.05, Math.hypot(p[0] - d.anchor[0], p[1] - d.anchor[1]) / r0);
      Doc.update(L, {
        size: Math.max(2, Math.round(d.size0 * k * 10) / 10),
        letterSpacing: Math.round(d.ls0 * k * 10) / 10,
        strokeW: Math.round(d.stroke0 * k * 10) / 10,
      });
    } else if (d.mode === 'corner') {
      const quad = d.quad0.map((q) => q.slice());
      quad[d.i] = p;
      const r = Text.localRect({ ...L, H: d.H0 });
      const H = U.hFromPoints(
        [
          [r.x0, r.y0],
          [r.x1, r.y0],
          [r.x1, r.y1],
          [r.x0, r.y1],
        ],
        quad,
      );
      if (H) Doc.update(L, { H });
    } else if (d.mode === 'iscale') {
      const b = d.b0,
        opp = Tools.boxCorners(b)[(d.i + 2) % 4];
      const k = Math.max(0.02, Math.max(Math.abs(p[0] - opp[0]) / b.w, Math.abs(p[1] - opp[1]) / b.h));
      const w = b.w * k,
        h = b.h * k;
      const x = d.i === 0 || d.i === 3 ? opp[0] - w : opp[0];
      const y = d.i === 0 || d.i === 1 ? opp[1] - h : opp[1];
      L._preview = { x, y, w, h };
      Doc.touch(L);
    }
    UI.syncProps();
  },
  up() {
    const d = App.drag || {};
    const L = d.L;
    if (L && L._preview) {
      const pr = L._preview;
      const c = U.makeCanvas(pr.w, pr.h),
        x = c.getContext('2d');
      x.imageSmoothingQuality = 'high';
      x.drawImage(L.canvas, 0, 0, c.width, c.height);
      L._preview = null;
      Doc.update(L, { canvas: c, x: Math.round(pr.x), y: Math.round(pr.y) });
    }
  },
  dbl(p) {
    const hit = Tools.hitLayer(p);
    if (hit && hit.type === 'text') {
      Tools.selectLayer(hit);
      UI.focusText();
    }
  },
  hover(p) {
    const L = Doc.active();
    let c = 'default';
    if (L && L.type === 'text' && L.text) {
      if (!L.H && near(p, Tools.rotKnob(L))) c = 'grab';
      else if (Text.corners(L, 2).some((q) => near(p, q))) c = L.H ? 'crosshair' : 'nwse-resize';
      else if (Text.hit(L, p[0], p[1])) c = 'move';
    } else if (L && L.type === 'image' && Tools.boxCorners(Tools.imageBox(L)).some((q) => near(p, q)))
      c = 'nwse-resize';
    App.canvas.style.cursor = c;
  },
};

// ---------- Change text: hover lights up text, click picks it, or draw a circle/box around it
Tools.textLayerAt = (p) => {
  for (let i = Doc.layers.length - 1; i >= 0; i--) {
    const L = Doc.layers[i];
    if (L.type === 'text' && L.visible && L.text && Text.hit(L, p[0], p[1])) return L;
  }
  return null;
};
Tools.list.replace = {
  hover(p) {
    const L = Tools.textLayerAt(p);
    const h = L
      ? { layer: L.id }
      : (() => {
          const w = PageText.at(p);
          return w ? { words: [w] } : null;
        })();
    const key = h ? (h.layer ? 'L' + h.layer : 'W' + h.words[0].id) : '';
    if (key !== App._hoverKey) {
      App._hoverKey = key;
      App.hover = h;
      App.render();
    }
    // text can be clicked (to change) or dragged (to move)
    App.canvas.style.cursor = h ? 'move' : 'crosshair';
  },
  down(p) {
    const d = App.drag;
    App.hover = null;
    App._hoverKey = '';
    const L = Tools.textLayerAt(p);
    if (L) {
      d.moveText = L;
      d.x0 = L.x;
      d.y0 = L.y;
      d.H0 = L.H;
      App.lasso = null;
      return;
    }
    d.word = PageText.at(p);
    App.lasso = [p];
  },
  move(p) {
    const d = App.drag;
    if (d.moveText) {
      if (!d.moved) return;
      if (!d.ck) {
        Doc.checkpoint();
        d.ck = true;
      }
      const L = d.moveText,
        dx = p[0] - d.start[0],
        dy = p[1] - d.start[1];
      if (L.H) Doc.update(L, { H: U.hMulTranslate(dx, dy, d.H0) });
      else Doc.update(L, { x: Math.round((d.x0 + dx) * 10) / 10, y: Math.round((d.y0 + dy) * 10) / 10 });
      return;
    }
    const L = App.lasso;
    if (!L) return;
    const last = L[L.length - 1];
    if (Math.hypot(p[0] - last[0], p[1] - last[1]) * App.zoom > 2) L.push(p);
    // dragging a word: show where it will go
    App.ghost =
      d.word && d.moved && Tools.isStraight(L)
        ? { box: d.word.box, dx: p[0] - d.start[0], dy: p[1] - d.start[1] }
        : null;
    App.render();
  },
  async up(p) {
    const pts = App.lasso || [];
    App.lasso = null;
    App.ghost = null;
    App.render();
    const d = App.drag;
    if (d && d.moveText) {
      if (d.moved) {
        UI.syncProps();
        return;
      } // moved a text: done
    } else if (d && d.word && d.moved && Tools.isStraight(pts)) {
      // dragged a word from the photo: lift it, fill the spot, and put it where it was dropped
      const dx = p[0] - d.start[0],
        dy = p[1] - d.start[1];
      await Tools.pickWords([d.word]);
      const T = App.pending && Doc.get(App.pending.textId);
      if (T && T.text) {
        if (T.H) Doc.update(T, { H: U.hMulTranslate(dx, dy, T.H) });
        else Doc.update(T, { x: T.x + dx, y: T.y + dy });
      }
      return;
    }
    if (!d || !d.moved || pts.length < 3) {
      // a click
      const L = Tools.textLayerAt(p);
      if (L) {
        Tools.selectLayer(L);
        UI.showFloat(L.id);
        return;
      }
      const w = PageText.at(p);
      // look at the letters right where you clicked (works for any color/style, even if the reader missed it)
      const g = PageText.detectAt(p);
      if (g && w) {
        // grab letters the reader split off (like the "#" in "#2"): only letter-sized shapes on the word's line
        const wb = w.box,
          h = wb.y1 - wb.y0,
          gb = g.band;
        const sameLine = Math.min(gb.y1, wb.y1) - Math.max(gb.y0, wb.y0) > h * 0.5 && gb.y1 - gb.y0 < h * 1.5;
        if (sameLine && (gb.x0 < wb.x0 - 2 || gb.x1 > wb.x1 + 2)) {
          const b = { x0: Math.min(gb.x0, wb.x0), y0: wb.y0, x1: Math.max(gb.x1, wb.x1), y1: wb.y1 };
          w.used = true;
          Replace.start(PageText.padBox(b), { words: [{ ...w, box: b }] });
          return;
        }
      }
      if (w) {
        Tools.pickWords([w]);
        return;
      }
      if (g) {
        Replace.start(PageText.padBox(g), { words: [{ text: '', box: g.band }] });
        return;
      }
      App.toast('No text found there. Draw a circle or box around the words.');
      return;
    }
    // a drawn shape. A mostly straight drag = box from corner to corner.
    let poly = pts;
    const xs = pts.map((q) => q[0]),
      ys = pts.map((q) => q[1]);
    const bx0 = Math.min(...xs),
      by0 = Math.min(...ys),
      bx1 = Math.max(...xs),
      by1 = Math.max(...ys);
    let area = 0;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++)
      area += (pts[j][0] + pts[i][0]) * (pts[j][1] - pts[i][1]);
    area = Math.abs(area / 2);
    if (area < (bx1 - bx0) * (by1 - by0) * 0.25) {
      const s = d.start;
      poly = [
        [s[0], s[1]],
        [p[0], s[1]],
        [p[0], p[1]],
        [s[0], p[1]],
      ];
    }
    const words = PageText.inShape(poly);
    if (words.length) {
      Tools.pickWords(words);
      return;
    }
    const px = poly.map((q) => q[0]),
      py = poly.map((q) => q[1]);
    const x0 = U.clamp(Math.floor(Math.min(...px)), 0, Doc.w),
      y0 = U.clamp(Math.floor(Math.min(...py)), 0, Doc.h);
    const x1 = U.clamp(Math.ceil(Math.max(...px)), 0, Doc.w),
      y1 = U.clamp(Math.ceil(Math.max(...py)), 0, Doc.h);
    if ((x1 - x0) * App.zoom < 6 || (y1 - y0) * App.zoom < 6) return;
    Replace.start({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, { poly });
  },
};
// a drag that goes mostly one way (a move), not around in a loop (a circle around text)
Tools.isStraight = (pts) => {
  if (!pts || pts.length < 2) return false;
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  const a = pts[0],
    b = pts[pts.length - 1];
  return len < Math.hypot(b[0] - a[0], b[1] - a[1]) * 1.6 + 4 / App.zoom;
};
Tools.pickWords = (words) => (words.length ? Replace.start(PageText.boxFor(words), { words }) : Promise.resolve());

// ---------- Add text
Tools.list.text = {
  down(p) {
    const hit = Tools.hitLayer(p);
    if (hit && hit.type === 'text') {
      Tools.selectLayer(hit);
      UI.focusText(true);
      return;
    }
    const flat = Doc.flatten();
    const x = U.clamp(Math.floor(p[0]), 0, Doc.w - 1),
      y = U.clamp(Math.floor(p[1]), 0, Doc.h - 1);
    const d = U.ctx(flat).getImageData(x, y, 1, 1).data;
    const size = Math.max(16, Math.round(Math.min(Doc.w, Doc.h) * 0.07));
    Doc.checkpoint();
    const L = Doc.newTextLayer({
      name: 'Text',
      text: 'Your text',
      x: p[0],
      y: p[1] + size * 0.35,
      size,
      color: U.lum(d[0], d[1], d[2]) > 140 ? '#141414' : '#ffffff',
      family: UI.lastFont || 'Inter',
    });
    Doc.addLayer(L);
    App.onDocChanged();
    UI.focusText(true);
  },
  dbl(p) {
    const hit = Tools.hitLayer(p);
    if (hit && hit.type === 'text') {
      Tools.selectLayer(hit);
      UI.focusText(true);
    }
  },
};

// ---------- Brush / eraser
function brushTarget() {
  let L = Doc.active();
  if (!L || L.type !== 'image') {
    const c = U.makeCanvas(Doc.w, Doc.h);
    L = Doc.newImageLayer(c, 'Paint');
    Doc.addLayer(L);
    UI.refreshLayers();
  }
  return L;
}
function dab(ctx, x, y, r, hardness, color) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  const [cr, cg, cb] = U.hexToRgb(color);
  g.addColorStop(0, `rgba(${cr},${cg},${cb},1)`);
  g.addColorStop(U.clamp(hardness, 0, 0.99), `rgba(${cr},${cg},${cb},1)`);
  g.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}
function strokeTo(st, p) {
  const r = Math.max(0.5, st.size / 2),
    step = Math.max(0.5, r * 0.22);
  const [x0, y0] = st.last,
    [x1, y1] = p;
  const dist = Math.hypot(x1 - x0, y1 - y0);
  let t = st.carry;
  while (t <= dist) {
    const k = dist ? t / dist : 0;
    dab(st.sctx, x0 + (x1 - x0) * k - st.ox, y0 + (y1 - y0) * k - st.oy, r, st.hardness, st.color);
    t += step;
  }
  st.carry = t - dist;
  st.last = p;
}
function makeBrushTool(erase) {
  return {
    down(p) {
      Doc.checkpoint();
      const L = brushTarget();
      const base = L.canvas;
      Doc.beginPixelEdit(L);
      const sc = U.makeCanvas(base.width, base.height);
      App._stroke = {
        L,
        base,
        sc,
        sctx: U.ctx(sc),
        last: p,
        carry: 0,
        size: App.brush.size,
        hardness: App.brush.hardness,
        color: erase ? '#000000' : App.brush.color,
        ox: L.x,
        oy: L.y,
      };
      strokeTo(App._stroke, [p[0] + 0.01, p[1]]);
      this.composite();
    },
    move(p) {
      if (!App._stroke) return;
      strokeTo(App._stroke, p);
      this.composite();
    },
    up() {
      App._stroke = null;
      UI.refreshLayers();
    },
    composite() {
      const st = App._stroke,
        ctx = U.ctx(st.L.canvas);
      ctx.globalCompositeOperation = 'copy';
      ctx.drawImage(st.base, 0, 0);
      ctx.globalCompositeOperation = erase ? 'destination-out' : 'source-over';
      ctx.globalAlpha = App.brush.opacity;
      ctx.drawImage(st.sc, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      Doc.touch(st.L);
    },
  };
}
Tools.list.brush = makeBrushTool(false);
Tools.list.eraser = makeBrushTool(true);

// ---------- Remove (content-aware brush)
Tools.list.remove = {
  down(p) {
    if (App.busy) return;
    App.removeMask = U.makeCanvas(Doc.w, Doc.h);
    App._rm = {
      sctx: U.ctx(App.removeMask),
      last: p,
      carry: 0,
      size: App.removeSize,
      hardness: 0.95,
      color: '#ff2d6f',
      ox: 0,
      oy: 0,
    };
    strokeTo(App._rm, [p[0] + 0.01, p[1]]);
    App.render();
  },
  move(p) {
    if (App._rm) {
      strokeTo(App._rm, p);
      App.render();
    }
  },
  async up() {
    if (!App._rm) return;
    App._rm = null;
    await Tools.runRemove();
  },
};
Tools.runRemove = async function () {
  const mc = App.removeMask;
  if (!mc || App.busy) return;
  App.busy = true;
  try {
    const md = U.ctx(mc).getImageData(0, 0, Doc.w, Doc.h).data;
    const full = new Uint8Array(Doc.w * Doc.h);
    for (let i = 0; i < full.length; i++) full[i] = md[i * 4 + 3] > 20 ? 1 : 0;
    const bb = U.maskBBox(full, Doc.w, Doc.h);
    if (!bb) {
      App.removeMask = null;
      return;
    }
    const bw = bb.x1 - bb.x0 + 1,
      bh = bb.y1 - bb.y0 + 1;
    const margin = Math.round(U.clamp(Math.max(bw, bh) * 0.7, 30, 400));
    const x0 = Math.max(0, bb.x0 - margin),
      y0 = Math.max(0, bb.y0 - margin);
    const x1 = Math.min(Doc.w, bb.x1 + 1 + margin),
      y1 = Math.min(Doc.h, bb.y1 + 1 + margin);
    const rw = x1 - x0,
      rh = y1 - y0;
    // fill sits above the top image layer (text layers stay on top) and samples what is under it
    let insert = Doc.layers.length;
    while (insert > 0 && Doc.layers[insert - 1].type === 'text') insert--;
    const flat = Doc.flatten(insert);
    const rgba = U.ctx(flat).getImageData(x0, y0, rw, rh).data;
    let hole = new Uint8Array(rw * rh);
    for (let y = 0; y < rh; y++) for (let x = 0; x < rw; x++) hole[y * rw + x] = full[(y + y0) * Doc.w + x + x0];
    hole = U.dilate(hole, rw, rh, 2);
    App.status('Removing...', true);
    await U.nextFrame();
    const out = await Inpaint.fill(rgba, hole, rw, rh, {
      fineIters: rw * rh > 1.5e6 ? 1 : 2,
      onProgress: (p) => App.status(`Removing... ${Math.round(p * 100)}%`, true),
    });
    const c = U.makeCanvas(rw, rh),
      ctx = U.ctx(c),
      id = ctx.createImageData(rw, rh);
    for (let i = 0; i < rw * rh; i++)
      if (hole[i]) {
        id.data[i * 4] = out[i * 4];
        id.data[i * 4 + 1] = out[i * 4 + 1];
        id.data[i * 4 + 2] = out[i * 4 + 2];
        id.data[i * 4 + 3] = 255;
      }
    ctx.putImageData(id, 0, 0);
    Doc.checkpoint();
    const L = Doc.newImageLayer(c, 'Removed', x0, y0);
    L.isPatch = true;
    Doc.layers.splice(insert, 0, L);
    Doc.activeId = L.id;
    App.onDocChanged();
  } catch (e) {
    console.error(e);
    App.toast('Remove failed: ' + e.message);
  } finally {
    App.removeMask = null;
    App.busy = false;
    App.status('');
    App.render();
  }
};

// ---------- Crop
Tools.cropHandles = (c) => [
  [c.x, c.y],
  [c.x + c.w / 2, c.y],
  [c.x + c.w, c.y],
  [c.x + c.w, c.y + c.h / 2],
  [c.x + c.w, c.y + c.h],
  [c.x + c.w / 2, c.y + c.h],
  [c.x, c.y + c.h],
  [c.x, c.y + c.h / 2],
];
Tools.list.crop = {
  down(p) {
    const c = App.crop,
      d = App.drag;
    if (c) {
      const hs = Tools.cropHandles(c);
      for (let i = 0; i < 8; i++)
        if (near(p, hs[i], 11)) {
          d.mode = 'h';
          d.i = i;
          d.c0 = { ...c };
          return;
        }
      if (p[0] > c.x && p[0] < c.x + c.w && p[1] > c.y && p[1] < c.y + c.h) {
        d.mode = 'm';
        d.c0 = { ...c };
        return;
      }
    }
    d.mode = 'new';
  },
  move(p) {
    const d = App.drag;
    if (d.mode === 'new') {
      const x0 = U.clamp(Math.min(d.start[0], p[0]), 0, Doc.w),
        y0 = U.clamp(Math.min(d.start[1], p[1]), 0, Doc.h);
      const x1 = U.clamp(Math.max(d.start[0], p[0]), 0, Doc.w),
        y1 = U.clamp(Math.max(d.start[1], p[1]), 0, Doc.h);
      App.crop = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    } else if (d.mode === 'm') {
      const c0 = d.c0;
      App.crop = {
        ...c0,
        x: U.clamp(c0.x + p[0] - d.start[0], 0, Doc.w - c0.w),
        y: U.clamp(c0.y + p[1] - d.start[1], 0, Doc.h - c0.h),
      };
    } else if (d.mode === 'h') {
      const c0 = d.c0;
      let x0 = c0.x,
        y0 = c0.y,
        x1 = c0.x + c0.w,
        y1 = c0.y + c0.h;
      const px = U.clamp(p[0], 0, Doc.w),
        py = U.clamp(p[1], 0, Doc.h);
      if ([0, 6, 7].includes(d.i)) x0 = Math.min(px, x1 - 4);
      if ([2, 3, 4].includes(d.i)) x1 = Math.max(px, x0 + 4);
      if ([0, 1, 2].includes(d.i)) y0 = Math.min(py, y1 - 4);
      if ([4, 5, 6].includes(d.i)) y1 = Math.max(py, y0 + 4);
      App.crop = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    }
    UI.refreshOptions();
    App.render();
  },
};
Tools.applyCrop = () => {
  const c = App.crop;
  if (!c) return;
  App.crop = null;
  Doc.crop(c.x, c.y, c.w, c.h);
  App.setTool('move');
};

// ---------- Eyedropper / hand
Tools.list.eyedropper = {
  down(p) {
    Tools.pickColor(p);
  },
};
Tools.list.hand = {};
