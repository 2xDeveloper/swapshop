// SwapShop - app shell: view, drawing, input, files
'use strict';

const App = {
  tool: 'replace',
  zoom: 1,
  panX: 0,
  panY: 0,
  dpr: 1,
  pending: null,
  busy: false,
  compare: false,
  showMask: false,
  brush: { size: 30, hardness: 0.75, opacity: 1, color: '#ff3b6b' },
  removeSize: 40,
  drag: null,
  lasso: null,
  ghost: null,
  hover: null,
  crop: null,
  removeMask: null,
  cursor: null,
  floatId: null,
  spaceDown: false,
};

App.init = function () {
  App.canvas = document.getElementById('view');
  App.ctx = App.canvas.getContext('2d');
  App.wrap = document.getElementById('stage');
  new ResizeObserver(() => App.resize()).observe(App.wrap);
  App.resize();
  Fonts.injectCss();
  Fonts.loadSaved();
  UI.init();
  App.bindInput();
  App.setTool('replace');
  App.render();
};

App.resize = function () {
  const r = App.wrap.getBoundingClientRect();
  App.dpr = window.devicePixelRatio || 1;
  App.canvas.width = Math.max(1, Math.round(r.width * App.dpr));
  App.canvas.height = Math.max(1, Math.round(r.height * App.dpr));
  App.canvas.style.width = r.width + 'px';
  App.canvas.style.height = r.height + 'px';
  App.vw = r.width;
  App.vh = r.height;
  if (App._needFit) App.fit();
  App.render();
};

App.fit = function () {
  if (!Doc.has()) return;
  const m = 48;
  App.zoom = Math.min((App.vw - m) / Doc.w, (App.vh - m) / Doc.h, 2);
  App._needFit = !(isFinite(App.zoom) && App.zoom > 0); // no room yet: fit again on the next resize
  if (App._needFit) App.zoom = 1;
  App.panX = (App.vw - Doc.w * App.zoom) / 2;
  App.panY = (App.vh - Doc.h * App.zoom) / 2;
  UI.updateZoom();
  App.render();
};
App.setZoom = function (z, cx = App.vw / 2, cy = App.vh / 2) {
  z = U.clamp(z, 0.02, 32);
  const dx = (cx - App.panX) / App.zoom,
    dy = (cy - App.panY) / App.zoom;
  App.zoom = z;
  App.panX = cx - dx * z;
  App.panY = cy - dy * z;
  UI.updateZoom();
  App.render();
};

App.toDoc = (e) => {
  const r = App.canvas.getBoundingClientRect();
  return [(e.clientX - r.left - App.panX) / App.zoom, (e.clientY - r.top - App.panY) / App.zoom];
};
App.toScreen = (x, y) => [x * App.zoom + App.panX, y * App.zoom + App.panY];

App.render = function () {
  if (App._raf) return;
  App._raf = requestAnimationFrame(() => {
    App._raf = 0;
    App.draw();
  });
};

let _checker = null;
App.draw = function () {
  const ctx = App.ctx,
    dpr = App.dpr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, App.canvas.width, App.canvas.height);
  document.getElementById('empty').style.display = Doc.has() ? 'none' : 'flex';
  if (!Doc.has()) return;
  // checkerboard behind the image
  if (!_checker) {
    const c = U.makeCanvas(16, 16),
      x = c.getContext('2d');
    x.fillStyle = '#e9e9ee';
    x.fillRect(0, 0, 16, 16);
    x.fillStyle = '#cfcfd8';
    x.fillRect(0, 0, 8, 8);
    x.fillRect(8, 8, 8, 8);
    _checker = ctx.createPattern(c, 'repeat');
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const [sx, sy] = App.toScreen(0, 0);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(sx + 3, sy + 4, Doc.w * App.zoom, Doc.h * App.zoom);
  ctx.fillStyle = _checker;
  ctx.fillRect(sx, sy, Doc.w * App.zoom, Doc.h * App.zoom);

  ctx.setTransform(dpr * App.zoom, 0, 0, dpr * App.zoom, dpr * App.panX, dpr * App.panY);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, Doc.w, Doc.h);
  ctx.clip();
  ctx.imageSmoothingEnabled = App.zoom < 2;
  ctx.imageSmoothingQuality = 'high';
  if (App.compare && Doc.original) ctx.drawImage(Doc.original, 0, 0);
  else Doc.compositeInto(ctx);
  ctx.restore();
  if (!App.compare) App.drawOverlays(ctx);
  UI.placeFloat();
  UI.thumbsLater();
};

App.drawOverlays = function (ctx) {
  const z = App.zoom,
    px = 1 / z;
  const p = App.pending;
  // cleanup mask preview
  if (p && App.showMask && p.m) {
    if (!p._maskCanvas || p._maskFor !== p.m) {
      const { w, h } = p.A.region;
      const c = U.makeCanvas(w, h),
        cx = U.ctx(c),
        id = cx.createImageData(w, h);
      for (let i = 0; i < w * h; i++)
        if (p.m.hole[i]) {
          id.data[i * 4] = 255;
          id.data[i * 4 + 1] = 40;
          id.data[i * 4 + 2] = 90;
          id.data[i * 4 + 3] = 150;
        }
      cx.putImageData(id, 0, 0);
      p._maskCanvas = c;
      p._maskFor = p.m;
    }
    ctx.drawImage(p._maskCanvas, p.A.region.x, p.A.region.y);
  }
  // hover highlight (change-text tool)
  if (App.tool === 'replace' && App.hover && !App.drag && !App.busy) {
    const h = App.hover;
    let quad = null;
    if (h.layer) {
      const L = Doc.get(h.layer);
      if (L) quad = Text.corners(L, 3);
    } else if (h.words) {
      const b = h.words[0].box,
        pad = Math.max(3 * px, (b.y1 - b.y0) * 0.12);
      quad = [
        [b.x0 - pad, b.y0 - pad],
        [b.x1 + pad, b.y0 - pad],
        [b.x1 + pad, b.y1 + pad],
        [b.x0 - pad, b.y1 + pad],
      ];
    }
    if (quad) {
      ctx.beginPath();
      quad.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.fillStyle = 'rgba(77,163,255,0.16)';
      ctx.fill();
      ctx.lineWidth = 2 * px;
      ctx.strokeStyle = '#4da3ff';
      ctx.stroke();
    }
  }
  // a word being dragged to a new spot
  if (App.ghost) {
    const g = App.ghost,
      b = g.box;
    ctx.fillStyle = 'rgba(77,163,255,0.18)';
    ctx.fillRect(b.x0 + g.dx, b.y0 + g.dy, b.x1 - b.x0, b.y1 - b.y0);
    dashedRect(ctx, b.x0 + g.dx, b.y0 + g.dy, b.x1 - b.x0, b.y1 - b.y0, px, '#4da3ff');
  }
  // circle / box being drawn around text
  if (App.lasso && App.lasso.length > 1) {
    ctx.beginPath();
    App.lasso.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.fillStyle = 'rgba(77,163,255,0.12)';
    ctx.fill();
    ctx.lineWidth = 2 * px;
    ctx.setLineDash([6 * px, 4 * px]);
    ctx.strokeStyle = '#4da3ff';
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // remove-brush mask
  if (App.removeMask) {
    ctx.globalAlpha = 0.55;
    ctx.drawImage(App.removeMask, 0, 0);
    ctx.globalAlpha = 1;
  }
  // crop
  if (App.crop) {
    const c = App.crop;
    ctx.fillStyle = 'rgba(10,10,14,0.6)';
    ctx.beginPath();
    ctx.rect(0, 0, Doc.w, Doc.h);
    ctx.rect(c.x + c.w, c.y, -c.w, c.h);
    ctx.fill('evenodd');
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = px * 1.5;
    ctx.strokeRect(c.x, c.y, c.w, c.h);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = px;
    for (let k = 1; k < 3; k++) {
      ctx.beginPath();
      ctx.moveTo(c.x + (c.w * k) / 3, c.y);
      ctx.lineTo(c.x + (c.w * k) / 3, c.y + c.h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(c.x, c.y + (c.h * k) / 3);
      ctx.lineTo(c.x + c.w, c.y + (c.h * k) / 3);
      ctx.stroke();
    }
    for (const [hx, hy] of Tools.cropHandles(c)) handle(ctx, hx, hy, px);
  }
  // active layer frame + handles
  const L = Doc.active();
  if (L && L.visible && (App.tool === 'move' || App.tool === 'text' || (p && L.id === p.textId)) && !App.crop) {
    if (L.type === 'text' && L.text) {
      const q = Text.corners(L, 2);
      ctx.strokeStyle = '#4da3ff';
      ctx.lineWidth = px * 1.25;
      ctx.beginPath();
      q.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.stroke();
      if (App.tool === 'move') {
        for (const [x, y] of q) handle(ctx, x, y, px, !!L.H);
        if (!L.H) {
          const [kx, ky] = Tools.rotKnob(L);
          const tm = [(q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2];
          ctx.beginPath();
          ctx.moveTo(tm[0], tm[1]);
          ctx.lineTo(kx, ky);
          ctx.stroke();
          ctx.fillStyle = '#4da3ff';
          ctx.beginPath();
          ctx.arc(kx, ky, 5 * px, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#fff';
          ctx.stroke();
        }
      }
    } else if (L.type === 'image' && App.tool === 'move') {
      const b = Tools.imageBox(L);
      ctx.strokeStyle = 'rgba(167,139,250,0.9)';
      ctx.lineWidth = px;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
      if (Doc.layers.length > 1 || L.x || L.y || b.w !== Doc.w)
        for (const [x, y] of Tools.boxCorners(b)) handle(ctx, x, y, px);
    }
  }
  // brush cursor
  if (App.cursor && ['brush', 'eraser', 'remove'].includes(App.tool) && !App.spaceDown) {
    const [x, y] = App.cursor;
    const r = (App.tool === 'remove' ? App.removeSize : App.brush.size) / 2;
    ctx.lineWidth = px;
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.5, r - px), 0, Math.PI * 2);
    ctx.stroke();
  }
};

function dashedRect(ctx, x, y, w, h, px, color) {
  ctx.lineWidth = px * 1.25;
  ctx.setLineDash([5 * px, 4 * px]);
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.strokeRect(x, y, w, h);
  ctx.lineDashOffset = 5 * px;
  ctx.strokeStyle = color;
  ctx.strokeRect(x, y, w, h);
  ctx.setLineDash([]);
  ctx.lineDashOffset = 0;
}
function handle(ctx, x, y, px, round) {
  const s = 4.5 * px;
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#1f7ae0';
  ctx.lineWidth = px * 1.5;
  ctx.beginPath();
  if (round) ctx.arc(x, y, s, 0, Math.PI * 2);
  else ctx.rect(x - s, y - s, s * 2, s * 2);
  ctx.fill();
  ctx.stroke();
}

// ---------------- state hooks
App.onDocChanged = function () {
  UI.refreshLayers();
  UI.refreshProps();
  App.render();
};
App.setTool = function (t) {
  if (App.tool === 'crop' && t !== 'crop') App.crop = null;
  if (App.pending && t !== 'replace' && t !== 'move') Replace.done();
  if (t !== 'replace' && !App.pending) UI.hideFloat();
  App.hover = null;
  App._hoverKey = '';
  App.tool = t;
  if (t === 'crop' && Doc.has()) App.crop = { x: 0, y: 0, w: Doc.w, h: Doc.h };
  UI.refreshTools();
  UI.refreshOptions();
  UI.refreshProps();
  App.canvas.style.cursor = Tools.cursorFor(t);
  App.render();
};

App.status = function (msg, spin) {
  const el = document.getElementById('status');
  if (!msg) {
    el.classList.remove('on');
    return;
  }
  el.innerHTML = (spin ? '<span class="spin"></span>' : '') + U.esc(msg);
  el.classList.add('on');
};
App.toast = function (msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('on');
  clearTimeout(App._toastT);
  App._toastT = setTimeout(() => el.classList.remove('on'), 3800);
};

// ---------------- files
App.openFile = async function (file, asLayer) {
  if (!file || !file.type.startsWith('image/')) {
    App.toast('That file is not an image.');
    return;
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await U.loadImage(url);
    App.openImage(img, file.name.replace(/\.[^.]+$/, ''), asLayer);
  } catch (e) {
    App.toast('Could not open that image.');
  }
  URL.revokeObjectURL(url);
};
App.openImage = function (img, name, asLayer) {
  let w = img.naturalWidth || img.width,
    h = img.naturalHeight || img.height;
  const maxSide = 8000;
  const k = Math.min(1, maxSide / Math.max(w, h));
  w = Math.round(w * k);
  h = Math.round(h * k);
  const c = U.makeCanvas(w, h);
  c.getContext('2d').drawImage(img, 0, 0, w, h);
  if (asLayer && Doc.has()) {
    Doc.checkpoint();
    const s = Math.min(1, (Doc.w * 0.8) / w, (Doc.h * 0.8) / h);
    let lc = c;
    if (s < 1) {
      lc = U.makeCanvas(w * s, h * s);
      const x = lc.getContext('2d');
      x.imageSmoothingQuality = 'high';
      x.drawImage(c, 0, 0, lc.width, lc.height);
    }
    const L = Doc.newImageLayer(
      lc,
      name || 'Pasted',
      Math.round((Doc.w - lc.width) / 2),
      Math.round((Doc.h - lc.height) / 2),
    );
    Doc.addLayer(L);
    App.setTool('move');
    App.onDocChanged();
    return;
  }
  App.pending = null;
  UI.hideFloat();
  Doc.open(c, name);
  App.onDocChanged();
  if (App.tool === 'crop') App.setTool('crop');
  else App.setTool('replace');
  App.resize(); // on a phone the bars appear with the first photo, so the room for it is measured now
  App.fit();
  // find every word in the background, so text can be picked with one click
  PageText.words = [];
  PageText.state = 'scanning';
  PageText.key = null;
  UI.refreshOptions();
  setTimeout(() => PageText.scan(), 50);
};
App.pickFile = function (asLayer) {
  const inp = document.getElementById('file');
  inp.onchange = () => {
    if (inp.files[0]) App.openFile(inp.files[0], asLayer);
    inp.value = '';
  };
  inp.click();
};

// ---------------- input
App.bindInput = function () {
  const cv = App.canvas;
  cv.addEventListener('pointerdown', (e) => {
    if (!Doc.has()) return;
    cv.setPointerCapture(e.pointerId);
    const p = App.toDoc(e);
    if (e.button === 1 || App.spaceDown || App.tool === 'hand') {
      App.drag = { pan: true, sx: e.clientX, sy: e.clientY, px: App.panX, py: App.panY };
      cv.style.cursor = 'grabbing';
      return;
    }
    if (e.button !== 0) return;
    if (e.altKey && ['brush', 'text', 'move'].includes(App.tool)) {
      Tools.pickColor(p);
      return;
    }
    App.drag = { tool: App.tool, start: p, last: p, moved: false };
    Tools.get(App.tool).down?.(p, e);
  });
  cv.addEventListener('pointermove', (e) => {
    if (!Doc.has()) return;
    const p = App.toDoc(e);
    App.cursor = p;
    const d = App.drag;
    if (d && d.pan) {
      App.panX = d.px + (e.clientX - d.sx);
      App.panY = d.py + (e.clientY - d.sy);
      App.render();
      return;
    }
    if (d) {
      d.moved = d.moved || Math.hypot(p[0] - d.start[0], p[1] - d.start[1]) * App.zoom > 2;
      Tools.get(d.tool).move?.(p, e);
      d.last = p;
    } else {
      Tools.get(App.tool).hover?.(p, e);
    }
    if (['brush', 'eraser', 'remove'].includes(App.tool)) App.render();
  });
  const end = (e) => {
    const d = App.drag;
    if (!d) return;
    if (d.pan) {
      App.drag = null;
      cv.style.cursor = Tools.cursorFor(App.tool);
      return;
    }
    try {
      Tools.get(d.tool).up?.(App.toDoc(e), e);
    } finally {
      App.drag = null;
    }
  };
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);
  cv.addEventListener('pointerleave', () => {
    App.cursor = null;
    App.render();
  });
  cv.addEventListener('dblclick', (e) => {
    if (Doc.has()) Tools.get(App.tool).dbl?.(App.toDoc(e), e);
  });
  cv.addEventListener(
    'wheel',
    (e) => {
      if (!Doc.has()) return;
      e.preventDefault();
      const r = cv.getBoundingClientRect();
      const k = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016));
      App.setZoom(App.zoom * k, e.clientX - r.left, e.clientY - r.top);
    },
    { passive: false },
  );

  // drag & drop, paste
  window.addEventListener('dragover', (e) => {
    e.preventDefault();
    document.body.classList.add('dropping');
  });
  window.addEventListener('dragleave', (e) => {
    if (!e.relatedTarget) document.body.classList.remove('dropping');
  });
  window.addEventListener('drop', (e) => {
    e.preventDefault();
    document.body.classList.remove('dropping');
    const f = [...(e.dataTransfer.files || [])].find((x) => x.type.startsWith('image/'));
    if (f) App.openFile(f, Doc.has() && e.shiftKey);
  });
  window.addEventListener('paste', (e) => {
    if (e.target.closest && e.target.closest('input, textarea')) return;
    const it = [...(e.clipboardData.items || [])].find((x) => x.type.startsWith('image/'));
    if (it) {
      e.preventDefault();
      App.openFile(it.getAsFile(), Doc.has());
    }
  });

  window.addEventListener('keydown', (e) => {
    const typing = e.target.closest && e.target.closest('input, textarea, select, [contenteditable]');
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'z' && !typing) {
      e.preventDefault();
      e.shiftKey ? Doc.doRedo() : Doc.doUndo();
      return;
    }
    if (mod && e.key.toLowerCase() === 'y' && !typing) {
      e.preventDefault();
      Doc.doRedo();
      return;
    }
    if (mod && e.key.toLowerCase() === 's') {
      e.preventDefault();
      if (Doc.has()) UI.openExport();
      return;
    }
    if (mod && e.key.toLowerCase() === 'o') {
      e.preventDefault();
      App.pickFile(false);
      return;
    }
    if (mod && e.key === '0') {
      e.preventDefault();
      App.fit();
      return;
    }
    if (mod && e.key === '1') {
      e.preventDefault();
      App.setZoom(1);
      return;
    }
    if (mod && (e.key === '=' || e.key === '+')) {
      e.preventDefault();
      App.setZoom(App.zoom * 1.25);
      return;
    }
    if (mod && e.key === '-') {
      e.preventDefault();
      App.setZoom(App.zoom / 1.25);
      return;
    }
    if (typing) {
      if (e.key === 'Escape') e.target.blur();
      return;
    }
    if (e.key === ' ') {
      if (!App.spaceDown) {
        App.spaceDown = true;
        App.canvas.style.cursor = 'grab';
      }
      e.preventDefault();
      return;
    }
    if (e.key === 'Enter') {
      if (App.crop && App.tool === 'crop') {
        Tools.applyCrop();
        return;
      }
      if (App.pending) {
        Replace.done();
        return;
      }
    }
    if (e.key === 'Escape') {
      if (App.pending) {
        Replace.cancel();
        return;
      }
      if (App.crop) {
        App.setTool('move');
        return;
      }
    }
    if ((e.key === 'Delete' || e.key === 'Backspace') && Doc.active()) {
      e.preventDefault();
      Doc.remove();
      return;
    }
    if (e.key === '\\') {
      App.compare = true;
      App.render();
      return;
    }
    if (e.key === '[') {
      App.adjustSize(-1);
      return;
    }
    if (e.key === ']') {
      App.adjustSize(1);
      return;
    }
    const map = {
      v: 'move',
      r: 'replace',
      t: 'text',
      j: 'remove',
      b: 'brush',
      e: 'eraser',
      c: 'crop',
      i: 'eyedropper',
      h: 'hand',
    };
    const t = map[e.key.toLowerCase()];
    if (t && !mod && Doc.has()) App.setTool(t);
    if (Doc.has() && App.tool === 'move' && e.key.startsWith('Arrow')) Tools.nudge(e.key, e.shiftKey ? 10 : 1);
  });
  window.addEventListener('keyup', (e) => {
    if (e.key === ' ') {
      App.spaceDown = false;
      App.canvas.style.cursor = Tools.cursorFor(App.tool);
    }
    if (e.key === '\\') {
      App.compare = false;
      App.render();
    }
  });
};

App.adjustSize = function (dir) {
  if (App.tool === 'remove') App.removeSize = U.clamp(Math.round(App.removeSize * (dir > 0 ? 1.2 : 1 / 1.2)), 2, 600);
  else App.brush.size = U.clamp(Math.round(App.brush.size * (dir > 0 ? 1.2 : 1 / 1.2)), 1, 600);
  UI.refreshOptions();
  App.render();
};

window.addEventListener('DOMContentLoaded', () => App.init());
