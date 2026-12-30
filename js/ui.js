// SwapShop - panels, toolbar, options, layers, export
'use strict';

const UI = { ctrls: [], open: { transform: false, effects: false } };

const I = (d, extra = '') =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
UI.icons = {
  move: I(
    '<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>',
  ),
  replace: I(
    '<path d="M3 6.5V5h10v1.5M8 5v13M6 18h4"/><path d="M15 8.5h6M18.5 6l2.5 2.5-2.5 2.5M21 16h-6M17.5 13.5L15 16l2.5 2.5"/>',
  ),
  text: I('<path d="M5 6.5V4h14v2.5M12 4v16M9 20h6"/>'),
  remove: I(
    '<path d="M4 20L14.5 9.5"/><path d="M14 8l2-2 2 2-2 2z"/><path d="M19 3v2.5M21.5 5.5H19M8 3.5l.6 1.4 1.4.6-1.4.6L8 7.5l-.6-1.4L6 5.5l1.4-.6zM19 13l.5 1 1 .5-1 .5-.5 1-.5-1-1-.5 1-.5z"/>',
  ),
  brush: I(
    '<path d="M19 3.5a2 2 0 0 1 2.5 2.5L11.5 16 8 12.5z"/><path d="M7.5 13.5C5.2 13.5 4 15 4 17c0 1.1-.6 2-1.5 2.5 3.4 1.2 7.6.4 8-3.2"/>',
  ),
  eraser: I(
    '<path d="M7 21h11"/><path d="M5.6 15.4l8.3-8.3a2 2 0 0 1 2.8 0l2.2 2.2a2 2 0 0 1 0 2.8L12 19H9.2z"/><path d="M9.5 11.5l5 5"/>',
  ),
  crop: I('<path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/>'),
  eyedropper: I(
    '<path d="M13 6l5 5"/><path d="M15.5 3.5a2.5 2.5 0 0 1 3.5 0l1.5 1.5a2.5 2.5 0 0 1 0 3.5L18 11l-5-5z"/><path d="M14.5 9.5L6 18l-1 3 3-1 8.5-8.5"/>',
  ),
  hand: I(
    '<path d="M18 11.5V6.5a1.8 1.8 0 0 0-3.6 0v4"/><path d="M14.4 10V4.8a1.8 1.8 0 0 0-3.6 0V10"/><path d="M10.8 10.2V6.6a1.8 1.8 0 0 0-3.6 0v7.9"/><path d="M18 9.5a1.8 1.8 0 0 1 3.6 0V14a8 8 0 0 1-8 8h-1.4a8 8 0 0 1-6.4-3.2L3 15.5a1.8 1.8 0 0 1 2.9-2.2l1.3 1.6"/>',
  ),
  eye: I('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  eyeOff: I(
    '<path d="M3 3l18 18M10.6 5.1A10.6 10.6 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7c1.7 0 3.2-.5 4.5-1.2M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  ),
  undo: I('<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>'),
  redo: I('<path d="M15 14l5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>'),
  rotL: I('<path d="M3 4v5h5"/><path d="M3.5 9A9 9 0 1 1 6 18.4"/>'),
  rotR: I('<path d="M21 4v5h-5"/><path d="M20.5 9A9 9 0 1 0 18 18.4"/>'),
  flip: I('<path d="M12 3v18"/><path d="M8 7L3 17h5zM16 7l5 10h-5z"/>'),
  open: I('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'),
  addImg: I('<rect x="3" y="4" width="14" height="14" rx="2"/><path d="M3 14l4-4 4 4 2-2 4 4M20 15v6M17 18h6"/>'),
  download: I('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'),
  compare: I(
    '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16"/><path d="M12 8h9M12 12h9M12 16h9" opacity=".35"/>',
  ),
  plus: I('<path d="M12 5v14M5 12h14"/>'),
  minus: I('<path d="M5 12h14"/>'),
  trash: I('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
  copy: I(
    '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  ),
  merge: I('<path d="M12 3v9M8 8l4 4 4-4"/><rect x="4" y="15" width="16" height="5" rx="1.5"/>'),
  up: I('<path d="M12 19V5M6 11l6-6 6 6"/>'),
  down: I('<path d="M12 5v14M6 13l6 6 6-6"/>'),
  layerNew: I('<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5" opacity=".5"/><path d="M19 16v6M16 19h6"/>'),
  sparkle: I(
    '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.7 1.8 1.8.7-1.8.7L19 20l-.7-1.8-1.8-.7 1.8-.7z"/>',
  ),
  check: I('<path d="M5 12.5l4.5 4.5L19 7"/>'),
  x: I('<path d="M6 6l12 12M18 6L6 18"/>'),
  fit: I('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  alignL: I('<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>'),
  alignC: I('<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>'),
  alignR: I('<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>'),
  chev: I('<path d="M6 9l6 6 6-6"/>'),
};

const TOOLS = [
  ['replace', 'Change text: click any text, or draw a circle around it', 'R'],
  ['move', 'Move & resize', 'V'],
  ['text', 'Add text', 'T'],
  ['remove', 'Remove anything', 'J'],
  ['brush', 'Brush', 'B'],
  ['eraser', 'Eraser', 'E'],
  ['crop', 'Crop', 'C'],
  ['eyedropper', 'Pick color', 'I'],
  ['hand', 'Pan', 'H'],
];

const $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls, html) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
};

UI.init = function () {
  // toolbar
  const tb = $('#tools');
  for (const [id, name, key] of TOOLS) {
    const b = el('button', 'tool' + (id === 'replace' ? ' star' : ''), UI.icons[id]);
    b.dataset.tool = id;
    b.title = `${name} (${key})`;
    b.onclick = () => {
      if (Doc.has()) App.setTool(id);
    };
    tb.appendChild(b);
    if (id === 'remove' || id === 'eraser') tb.appendChild(el('div', 'tsep'));
  }
  // top bar
  const bind = (id, fn) => {
    const b = document.getElementById(id);
    if (b) b.onclick = fn;
  };
  for (const b of document.querySelectorAll('[data-icon]'))
    b.insertAdjacentHTML('afterbegin', UI.icons[b.dataset.icon]);
  bind('btn-open', () => App.pickFile(false));
  bind('btn-add', () => App.pickFile(Doc.has()));
  bind('btn-export', () => Doc.has() && UI.openExport());
  bind('btn-undo', () => Doc.doUndo());
  bind('btn-redo', () => Doc.doRedo());
  bind('btn-rotl', () => Doc.has() && Doc.rotateDoc(false));
  bind('btn-rotr', () => Doc.has() && Doc.rotateDoc(true));
  bind('btn-flip', () => Doc.has() && Doc.flipDoc());
  bind('btn-zin', () => App.setZoom(App.zoom * 1.25));
  bind('btn-zout', () => App.setZoom(App.zoom / 1.25));
  bind('btn-fit', () => App.fit());
  bind('empty-open', () => App.pickFile(false));
  bind('empty-sample', () => Sample.load());
  const cmp = $('#btn-compare');
  const on = () => {
      App.compare = true;
      App.render();
    },
    off = () => {
      App.compare = false;
      App.render();
    };
  cmp.addEventListener('pointerdown', on);
  cmp.addEventListener('pointerup', off);
  cmp.addEventListener('pointerleave', off);
  // layers footer
  bind('ly-new', () => {
    if (!Doc.has()) return;
    Doc.checkpoint();
    Doc.addLayer(Doc.newImageLayer(U.makeCanvas(Doc.w, Doc.h), 'Layer ' + Doc.layers.length));
    App.onDocChanged();
  });
  bind('ly-dup', () => Doc.duplicate());
  bind('ly-merge', () => Doc.mergeDown());
  bind('ly-up', () => Doc.move(1));
  bind('ly-down', () => Doc.move(-1));
  bind('ly-del', () => Doc.remove());
  bind('ly-flat', () => Doc.flattenAll());
  UI.initFloat();
  UI.refreshTools();
  UI.refreshOptions();
  UI.refreshLayers();
  UI.refreshProps();
};

UI.refreshTools = function () {
  for (const b of document.querySelectorAll('.tool')) b.classList.toggle('on', b.dataset.tool === App.tool);
  document.body.classList.toggle('nodoc', !Doc.has());
};
UI.updateZoom = function () {
  const z = $('#zoom');
  if (z) z.textContent = Math.round(App.zoom * 100) + '%';
};

// ---------- small control builders
function slider(label, min, max, step, get, set, opt = {}) {
  const row = el('div', 'row');
  row.innerHTML = `<label>${label}</label><input type="range" min="${min}" max="${max}" step="${step}"><input class="num" type="number" step="${step}">`;
  const r = row.querySelector('input[type=range]'),
    n = row.querySelector('.num');
  const dec = (String(step).split('.')[1] || '').length;
  const fmt = (v) => (opt.fmt ? opt.fmt(v) : String(Number((Math.round(v / step) * step).toFixed(dec))));
  const upd = () => {
    let v = get();
    if (opt.toUi) v = opt.toUi(v);
    if (opt.grow && v > +r.max) r.max = Math.ceil(v * 1.5);
    r.value = v;
    if (document.activeElement !== n) n.value = fmt(v);
  };
  const push = (v) => set(opt.fromUi ? opt.fromUi(v) : v);
  r.addEventListener('input', () => {
    push(+r.value);
    n.value = fmt(+r.value);
  });
  n.addEventListener('change', () => {
    push(+n.value);
    upd();
  });
  row.querySelector('label').addEventListener('dblclick', () => {
    if (opt.reset != null) {
      push(opt.reset);
      upd();
    }
  });
  if (opt.reset != null) row.querySelector('label').title = 'Double-click to reset';
  UI.ctrls.push(upd);
  upd();
  return row;
}
// click = one step, hold = keep going (preventDefault keeps the typing focus where it is)
function holdToRepeat(button, step) {
  let t = 0;
  const stop = () => clearInterval(t);
  button.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    step();
    stop();
    t = setInterval(step, 140);
  });
  button.addEventListener('pointerup', stop);
  button.addEventListener('pointerleave', stop);
}
// make text a bit smaller / bigger, keeping where it sits
UI.bumpSize = function (T, dir) {
  if (!T || T.type !== 'text') return;
  const k = dir > 0 ? 1.04 : 1 / 1.04;
  const size = Math.max(2, Math.round(T.size * k * 10) / 10);
  Doc.checkpoint('p-size-' + T.id);
  Doc.update(T, {
    size,
    letterSpacing: Math.round(T.letterSpacing * (size / T.size) * 10) / 10,
    strokeW: Math.round(T.strokeW * (size / T.size) * 10) / 10,
  });
  UI.syncProps();
};
// letters closer / farther apart (slot width for fixed-width text, letter spacing otherwise)
UI.bumpSpacing = function (T, dir) {
  if (!T || T.type !== 'text') return;
  Doc.checkpoint('p-space-' + T.id);
  if (T.mono)
    Doc.update(T, { mono: Math.max(T.size * 0.15, Math.round(T.mono * (dir > 0 ? 1.03 : 1 / 1.03) * 100) / 100) });
  else Doc.update(T, { letterSpacing: Math.round((T.letterSpacing + dir * Math.max(0.2, T.size * 0.02)) * 10) / 10 });
  UI.syncProps();
};
function spacingRow(T) {
  const row = el('div', 'row size-row');
  row.innerHTML = `<label title="Space between letters">Space</label><button class="step" title="Letters closer">−</button><input type="range"><button class="step" title="Letters farther apart">+</button><input class="num" type="number" step="0.1">`;
  const [minus, plus] = row.querySelectorAll('.step');
  const r = row.querySelector('input[type=range]'),
    n = row.querySelector('.num');
  const key = () => (T.mono ? 'mono' : 'letterSpacing');
  const upd = () => {
    const v = T[key()];
    if (T.mono) {
      r.min = Math.round(T.size * 0.15);
      r.max = Math.round(T.size * 1.5);
      r.step = 0.1;
    } else {
      r.min = Math.round(-T.size * 0.2);
      r.max = Math.round(T.size * 0.6);
      r.step = 0.1;
    }
    r.value = v;
    if (document.activeElement !== n) n.value = String(Number(v.toFixed(1)));
  };
  const setV = (v) => {
    Doc.checkpoint('p-space-' + T.id);
    Doc.update(T, { [key()]: v });
  };
  r.addEventListener('input', () => {
    setV(+r.value);
    n.value = r.value;
  });
  n.addEventListener('change', () => {
    setV(+n.value);
    upd();
  });
  holdToRepeat(minus, () => UI.bumpSpacing(T, -1));
  holdToRepeat(plus, () => UI.bumpSpacing(T, 1));
  UI.ctrls.push(upd);
  upd();
  return row;
}

function sizeRow(T) {
  const row = el('div', 'row size-row');
  row.innerHTML = `<label>Size</label><button class="step" title="Smaller">−</button><input type="range" min="4" max="400" step="0.5"><button class="step" title="Bigger">+</button><input class="num" type="number" step="0.5">`;
  const [minus, plus] = row.querySelectorAll('.step');
  const r = row.querySelector('input[type=range]'),
    n = row.querySelector('.num');
  const upd = () => {
    if (T.size > +r.max) r.max = Math.ceil(T.size * 1.5);
    r.value = T.size;
    if (document.activeElement !== n) n.value = String(Number(T.size.toFixed(1)));
  };
  const setSize = (v) => {
    Doc.checkpoint('p-size-' + T.id);
    Doc.update(T, { size: Math.max(2, v) });
  };
  r.addEventListener('input', () => {
    setSize(+r.value);
    n.value = r.value;
  });
  n.addEventListener('change', () => {
    setSize(+n.value);
    upd();
  });
  holdToRepeat(minus, () => UI.bumpSize(T, -1));
  holdToRepeat(plus, () => UI.bumpSize(T, 1));
  UI.ctrls.push(upd);
  upd();
  return row;
}

function colorInput(get, set) {
  const c = el('input', 'swatch');
  c.type = 'color';
  c.addEventListener('input', () => set(c.value));
  UI.ctrls.push(() => {
    if (document.activeElement !== c) c.value = get();
  });
  c.value = get();
  return c;
}
function section(title, key, content, collapsible) {
  const s = el('div', 'sec');
  const h = el(
    'div',
    'sec-h',
    `<span>${title}</span>${collapsible ? `<span class="chev${UI.open[key] ? ' open' : ''}">${UI.icons.chev}</span>` : ''}`,
  );
  s.appendChild(h);
  const body = el('div', 'sec-b');
  if (collapsible && !UI.open[key]) body.style.display = 'none';
  if (collapsible)
    h.onclick = () => {
      UI.open[key] = !UI.open[key];
      body.style.display = UI.open[key] ? '' : 'none';
      h.querySelector('.chev').classList.toggle('open', UI.open[key]);
    };
  for (const c of content) if (c) body.appendChild(c);
  s.appendChild(body);
  return s;
}
function btn(label, cls, fn, icon) {
  const b = el('button', 'btn ' + (cls || ''), (icon ? UI.icons[icon] : '') + `<span>${label}</span>`);
  b.onclick = fn;
  return b;
}

// ---------- options bar
UI.refreshOptions = function () {
  const o = $('#options');
  o.innerHTML = '';
  if (!Doc.has()) {
    o.innerHTML = '<span class="hint">Open an image to start</span>';
    return;
  }
  const hint = (t) => o.appendChild(el('span', 'hint', t));
  const mini = (label, min, max, step, get, set) => {
    const w = el('div', 'mini');
    w.innerHTML = `<label>${label}</label><input type="range" min="${min}" max="${max}" step="${step}"><span class="v"></span>`;
    const r = w.querySelector('input'),
      v = w.querySelector('.v');
    r.value = get();
    v.textContent = Math.round(get() * 100) / 100;
    r.oninput = () => {
      set(+r.value);
      v.textContent = Math.round(+r.value * 100) / 100;
      App.render();
    };
    o.appendChild(w);
  };
  const t = App.tool;
  if (t === 'replace') {
    if (App.pending) {
      const st = {
        ocr: 'Reading the old text...',
        match: 'Matching font, size and color...',
        ready: 'Type the new text in the box on the picture, then press Enter.',
      }[App.pending.stage];
      hint(st);
    } else if (PageText.state === 'scanning') {
      o.appendChild(el('span', 'spin'));
      hint('Finding the text in your photo... You can already draw a circle around any text.');
    } else hint('Click any text to change it. Or draw a circle or box around it.');
  } else if (t === 'move')
    hint('Drag to move. Corners resize, the top dot rotates. Arrow keys nudge. Hold \\ to see the original.');
  else if (t === 'text') hint('Click anywhere to add text. Click existing text to edit it.');
  else if (t === 'remove') {
    mini(
      'Size',
      2,
      400,
      1,
      () => App.removeSize,
      (v) => (App.removeSize = v),
    );
    hint("Paint over anything to erase it. It fills in with what's around it.");
  } else if (t === 'brush' || t === 'eraser') {
    if (t === 'brush') {
      const c = el('input', 'swatch');
      c.type = 'color';
      c.value = App.brush.color;
      c.oninput = () => (App.brush.color = c.value);
      o.appendChild(c);
    }
    mini(
      'Size',
      1,
      400,
      1,
      () => App.brush.size,
      (v) => (App.brush.size = v),
    );
    mini(
      'Hardness',
      0,
      1,
      0.01,
      () => App.brush.hardness,
      (v) => (App.brush.hardness = v),
    );
    mini(
      'Opacity',
      0.05,
      1,
      0.01,
      () => App.brush.opacity,
      (v) => (App.brush.opacity = v),
    );
    hint('Alt-click picks a color. [ and ] change size.');
  } else if (t === 'crop') {
    const c = App.crop || { w: Doc.w, h: Doc.h };
    hint(`${Math.round(c.w)} × ${Math.round(c.h)} px`);
    o.appendChild(btn('Apply crop', 'primary sm', () => Tools.applyCrop(), 'check'));
    o.appendChild(
      btn('Reset', 'sm', () => {
        App.crop = { x: 0, y: 0, w: Doc.w, h: Doc.h };
        UI.refreshOptions();
        App.render();
      }),
    );
    o.appendChild(btn('Cancel', 'sm', () => App.setTool('move'), 'x'));
  } else if (t === 'eyedropper') hint('Click to pick a color for the selected text or the brush.');
  else if (t === 'hand') hint('Drag to pan. Scroll to zoom.');
};

// ---------- layers
UI.refreshLayers = function () {
  const list = $('#layers');
  list.innerHTML = '';
  UI.refreshTools();
  if (!Doc.has()) return;
  for (let i = Doc.layers.length - 1; i >= 0; i--) {
    const L = Doc.layers[i];
    const row = el('div', 'layer' + (L.id === Doc.activeId ? ' on' : '') + (L.visible ? '' : ' hidden'));
    row.dataset.id = L.id;
    const eye = el('button', 'eye', L.visible ? UI.icons.eye : UI.icons.eyeOff);
    eye.onclick = (e) => {
      e.stopPropagation();
      Doc.checkpoint();
      L.visible = !L.visible;
      Doc.touch(L);
      UI.refreshLayers();
    };
    const th = el('canvas', 'thumb');
    th.width = 44;
    th.height = 32;
    th.dataset.id = L.id;
    const nm = el('div', 'lname', U.esc(L.name));
    const badge = el('span', 'ltype', L.type === 'text' ? 'T' : L.isPatch ? 'fill' : '');
    row.append(eye, th, nm, badge);
    row.onclick = () => {
      if (App.pending && L.id !== App.pending.textId) Replace.done();
      Doc.activeId = L.id;
      UI.refreshLayers();
      UI.refreshProps();
      App.render();
    };
    nm.ondblclick = (e) => {
      e.stopPropagation();
      const inp = el('input', 'lname-in');
      inp.value = L.name;
      nm.replaceWith(inp);
      inp.focus();
      inp.select();
      const fin = () => {
        L.name = inp.value.trim() || L.name;
        UI.refreshLayers();
      };
      inp.onblur = fin;
      inp.onkeydown = (ev) => {
        if (ev.key === 'Enter') inp.blur();
      };
    };
    list.appendChild(row);
  }
  UI.drawThumbs();
};
UI.drawThumbs = function () {
  for (const th of document.querySelectorAll('canvas.thumb')) {
    const L = Doc.get(+th.dataset.id);
    if (!L) continue;
    const ctx = th.getContext('2d');
    ctx.clearRect(0, 0, th.width, th.height);
    const k = Math.min(th.width / Doc.w, th.height / Doc.h);
    const ox = (th.width - Doc.w * k) / 2,
      oy = (th.height - Doc.h * k) / 2;
    ctx.fillStyle = '#2b2b33';
    ctx.fillRect(ox, oy, Doc.w * k, Doc.h * k);
    const r = Doc.layerDraw(L, Doc.index(L.id));
    if (r)
      ctx.drawImage(r.canvas, ox + r.x * k, oy + r.y * k, (r.w || r.canvas.width) * k, (r.h || r.canvas.height) * k);
  }
};
let _thumbT = 0;
UI.thumbsLater = () => {
  clearTimeout(_thumbT);
  _thumbT = setTimeout(UI.drawThumbs, 350);
};

// ---------- properties
UI.syncProps = () => {
  for (const f of UI.ctrls) f();
  UI.syncFloat();
};
UI.focusText = (select) => {
  setTimeout(() => {
    const t = $('#txt');
    if (t) {
      t.focus();
      if (select) t.select();
      else t.setSelectionRange(t.value.length, t.value.length);
    }
  }, 30);
};

UI.refreshProps = function () {
  const P = $('#props');
  const keep = P.scrollTop;
  UI.ctrls = [];
  P.innerHTML = '';
  UI.refreshOptions();
  requestAnimationFrame(() => (P.scrollTop = keep));
  const L = Doc.active();
  if (!Doc.has()) {
    P.appendChild(el('div', 'empty-props', 'No image open'));
    return;
  }
  if (!L) {
    P.appendChild(el('div', 'empty-props', 'Select a layer'));
    return;
  }
  if (L.type === 'text') UI.textProps(P, L);
  else UI.imageProps(P, L);
  UI.syncFloat();
};

UI.textProps = function (P, T) {
  const p = App.pending && App.pending.textId === T.id ? App.pending : null;
  const set = (k) => (v) => {
    Doc.checkpoint('p-' + k + '-' + T.id);
    Doc.update(T, { [k]: v });
  };
  const main = [];
  if (p) {
    const stage = {
      ocr: 'Reading the old text...',
      match: 'Matching font, size and color...',
      ready: 'Matched. Type your new text.',
    }[p.stage];
    main.push(
      el(
        'div',
        'banner' + (p.stage === 'ready' ? ' ok' : ''),
        (p.stage !== 'ready' ? '<span class="spin"></span>' : UI.icons.check) + `<span>${stage}</span>`,
      ),
    );
  }
  const ta = el('textarea', 'txt');
  ta.id = 'txt';
  ta.rows = 2;
  ta.spellcheck = false;
  ta.value = T.text;
  ta.placeholder = p && p.stage === 'ocr' ? 'Reading the text... (you can type now)' : 'Type your text';
  ta.addEventListener('input', () => {
    if (p) p.userTyped = true;
    Doc.checkpoint('p-text-' + T.id);
    Doc.update(T, { text: ta.value });
    UI.syncFloat();
  });
  UI.ctrls.push(() => {
    if (document.activeElement !== ta && ta.value !== T.text) ta.value = T.text;
  });
  main.push(ta);

  // what the old text said (fixing it gives a better font match)
  const orig = p ? p.origText : T.match && T.match.lines && T.match.lines.join('\n');
  if (T.match || p) {
    const f = el(
      'div',
      'found orig',
      orig
        ? `Old text: <b>${U.esc(orig).replace(/\n/g, ' / ')}</b> <button class="link">wrong?</button>`
        : p && p.stage === 'ocr'
          ? ''
          : 'Could not read the old text. <button class="link">type it</button>',
    );
    const lb = f.querySelector('.link');
    if (lb)
      lb.onclick = () => {
        const inp = el('textarea', 'txt small');
        inp.rows = 1;
        inp.value = orig || '';
        inp.placeholder = 'What the old text says';
        f.replaceWith(inp);
        inp.focus();
        inp.select();
        const go = async () => {
          const v = inp.value.trim();
          if (!v) {
            UI.refreshProps();
            return;
          }
          const A = p ? p.A : T.match.A;
          let lines = v
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean);
          if (lines.length !== A.bands.length && A.bands.length === 1) lines = [lines.join(' ')];
          if (p) {
            p.lines = lines;
            p.origText = lines.join('\n');
          }
          T.match = { ...(T.match || {}), A, lines };
          await Replace.rematch(T);
        };
        inp.onkeydown = (e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            inp.onblur = null;
            go();
          }
          if (e.key === 'Escape') {
            inp.onblur = null;
            UI.refreshProps();
          }
        };
        inp.onblur = () => {
          inp.onblur = null;
          go();
        };
      };
    main.push(f);
  }

  // font
  const fr = el('div', 'fontrow');
  const fb = el(
    'button',
    'font-btn',
    `<span style="font-family:'${U.esc(T.family)}';font-weight:${T.weight}">${U.esc(T.family)}</span>${UI.icons.chev}`,
  );
  const matches = (p && p.matches) || (T.match && T.match.matches) || null;
  fb.title = 'Font (picked automatically). Click to choose another.';
  fb.onclick = () =>
    Fonts.openPicker(
      fb,
      T.family,
      async (f, w) => {
        UI.lastFont = f;
        const wt = w || Fonts.snapWeight(f, T.weight);
        if (T.match) await Replace.useFont(f, wt);
        else {
          await Fonts.ensure(f, wt, T.italic, T.text);
          Doc.checkpoint('font');
          Doc.update(T, { family: f, weight: wt });
          UI.refreshProps();
        }
      },
      matches,
    );
  fr.appendChild(fb);
  fr.appendChild(colorInput(() => T.color, set('color')));
  main.push(fr);
  if (matches && matches.length > 1) {
    const chips = el('div', 'chips');
    for (const m of matches.slice(0, 4)) {
      const c = el(
        'button',
        'chip' + (m.family === T.family ? ' on' : ''),
        `<span style="font-family:'${U.esc(m.family)}';font-weight:${m.weight}">${U.esc(m.family)}</span>`,
      );
      c.title = `${Math.round(m.score * 100)}% match`;
      c.onclick = () => Replace.useFont(m.family, m.weight);
      chips.appendChild(c);
    }
    main.push(chips);
  }
  if (T.match && !Fonts.list.some((f) => f.cat === 'This PC')) {
    const tip = el('div', 'tipbox', '<span>Font not exact? Let it check the fonts on your PC too.</span>');
    const b = btn('Use my PC fonts', 'sm', async () => {
      const n = await Fonts.addPcFonts(false);
      if (n) {
        App.toast(`Checking ${n} fonts from your PC...`);
        await Fonts.onAdded([]);
      }
    });
    tip.appendChild(b);
    main.push(tip);
  }
  main.push(sizeRow(T));
  main.push(spacingRow(T));
  if (p) {
    const act = el('div', 'actions inline');
    act.append(
      btn('Done', 'primary', () => Replace.done(), 'check'),
      btn('Undo', '', () => Replace.cancel(), 'x'),
    );
    main.push(act);
  }
  P.appendChild(section(p ? 'Change text' : 'Text', 'text', main));

  // ---- everything else, folded away
  const more = [];
  const wr = el('div', 'row3');
  const ws = el('select', 'sel');
  const f = Fonts.byName[T.family];
  for (const w of f ? f.weights : [400, 700])
    ws.appendChild(
      new Option(
        {
          100: 'Thin',
          200: 'Extra light',
          300: 'Light',
          400: 'Regular',
          500: 'Medium',
          600: 'Semibold',
          700: 'Bold',
          800: 'Extra bold',
          900: 'Black',
        }[w] || w,
        w,
      ),
    );
  ws.value = Fonts.snapWeight(T.family, T.weight);
  ws.onchange = async () => {
    const w = +ws.value;
    await Fonts.ensure(T.family, w, T.italic, T.text);
    if (T.match) await Replace.useFont(T.family, w);
    else set('weight')(w);
  };
  const it = el('button', 'tog' + (T.italic ? ' on' : ''), '<i>I</i>');
  it.title = 'Italic';
  it.onclick = async () => {
    await Fonts.ensure(T.family, T.weight, !T.italic, T.text);
    set('italic')(!T.italic);
    it.classList.toggle('on', T.italic);
  };
  wr.append(ws, it);
  more.push(wr);
  const monoBtn = btn(
    T.mono ? 'Fixed letter width: on' : 'Fixed letter width: off',
    'sm' + (T.mono ? ' on' : ''),
    () => {
      Doc.checkpoint();
      if (T.mono) Doc.update(T, { mono: 0 });
      else {
        // start from the font's widest digit so nothing overlaps
        const c = Text._m;
        Text.setFont(c, T);
        const w = Math.max(...'0123456789MW'.split('').map((ch) => c.measureText(ch).width));
        Doc.update(T, { mono: Math.round(w * 100) / 100, letterSpacing: 0 });
      }
      UI.refreshProps();
    },
  );
  monoBtn.title = 'Every character gets the same width, like on a typewriter';
  more.push(monoBtn);
  if (String(T.text).includes('\n') || T.lineHeight !== 1.2)
    more.push(slider('Line height', 0.6, 3, 0.01, () => T.lineHeight, set('lineHeight'), { reset: 1.2 }));
  const ar = el('div', 'row3');
  const seg = el('div', 'seg');
  for (const a of ['left', 'center', 'right']) {
    const b = el('button', T.align === a ? 'on' : '', UI.icons['align' + a[0].toUpperCase()]);
    b.title = 'Align ' + a;
    b.onclick = () => {
      Doc.checkpoint();
      Doc.update(T, Text.setAlign(T, a));
      UI.refreshProps();
    };
    seg.appendChild(b);
  }
  ar.appendChild(seg);
  if (T.match) {
    const fw = btn('Fit old width', 'sm ghost', () => Replace.fitWidth());
    fw.title = 'Resize so the new text is as wide as the old text';
    ar.appendChild(fw);
  }
  more.push(ar);
  if (T.match && Doc.layers.some((l) => l.type === 'text' && l.id !== T.id && l.match)) {
    const fa = btn('Use this font for all changed text', 'sm ghost', () => Replace.fontToAll(), 'sparkle');
    fa.title = 'Every replaced text of about this size gets this font, so the page looks consistent';
    more.push(fa);
  }
  more.push(el('div', 'subh', 'Blend in'));
  more.push(slider('Softness', 0, 5, 0.05, () => T.blur, set('blur'), { reset: 0 }));
  more.push(slider('Grain', 0, 30, 0.5, () => T.grain, set('grain'), { reset: 0 }));
  more.push(slider('Lighting', 0, 1, 0.05, () => T.lighting, set('lighting'), { reset: 0 }));
  more.push(
    slider(
      'Opacity',
      0,
      100,
      1,
      () => T.opacity * 100,
      (v) => set('opacity')(v / 100),
      { reset: 100 },
    ),
  );
  more.push(blendSelect(T));
  if (p) {
    const A = p.A;
    more.push(el('div', 'subh', 'Old text cleanup'));
    more.push(
      slider(
        'Catch',
        0,
        100,
        1,
        () => A.sens,
        (v) => {
          A.sens = v;
          Replace.remask();
        },
      ),
    );
    more.push(
      slider(
        'Grow',
        0,
        16,
        1,
        () => A.expand,
        (v) => {
          A.expand = v;
          Replace.remask();
        },
      ),
    );
    more.push(el('div', 'found', 'Bits of the old letters still showing? Raise Catch or Grow.'));
    more.push(
      btn(App.showMask ? 'Hide erase area' : 'Show erase area', 'sm' + (App.showMask ? ' on' : ''), () => {
        App.showMask = !App.showMask;
        UI.refreshProps();
        App.render();
      }),
    );
  }
  more.push(el('div', 'subh', 'Shape'));
  const perspBtn = btn(T.H ? 'Perspective: on' : 'Perspective: off', 'sm' + (T.H ? ' on' : ''), () => {
    Doc.checkpoint();
    if (T.H) {
      const [x, y] = U.hApply(T.H, 0, 0),
        [x2, y2] = U.hApply(T.H, 100, 0);
      Doc.update(T, {
        H: null,
        x,
        y,
        rotation: Math.round((Math.atan2(y2 - y, x2 - x) * 1800) / Math.PI) / 10,
        skewX: 0,
        scaleX: 1,
      });
    } else Doc.update(T, { H: Text.H(T) });
    App.setTool('move');
    UI.refreshProps();
  });
  perspBtn.title = 'Drag each corner to put the text on an angled surface';
  if (T.H) more.push(el('div', 'found', 'Drag the 4 corners on the image (Move tool).'));
  else {
    more.push(slider('Rotate', -180, 180, 0.1, () => T.rotation, set('rotation'), { reset: 0 }));
    more.push(slider('Slant', -45, 45, 0.5, () => T.skewX, set('skewX'), { reset: 0 }));
    more.push(
      slider(
        'Width',
        40,
        200,
        1,
        () => T.scaleX * 100,
        (v) => set('scaleX')(v / 100),
        { reset: 100 },
      ),
    );
  }
  more.push(perspBtn);
  more.push(el('div', 'subh', 'Outline & shadow'));
  const oc = el('div', 'row3');
  oc.append(
    el('label', 'lbl', 'Outline color'),
    colorInput(() => T.strokeColor, set('strokeColor')),
  );
  const sc = el('div', 'row3');
  sc.append(
    el('label', 'lbl', 'Shadow color'),
    colorInput(() => T.shadowColor, set('shadowColor')),
  );
  more.push(
    slider('Outline', 0, 40, 0.5, () => T.strokeW, set('strokeW'), { reset: 0 }),
    oc,
  );
  more.push(
    slider(
      'Shadow',
      0,
      100,
      1,
      () => T.shadowOpacity * 100,
      (v) => set('shadowOpacity')(v / 100),
      { reset: 0 },
    ),
  );
  more.push(slider('Sh. blur', 0, 60, 0.5, () => T.shadowBlur, set('shadowBlur')));
  more.push(slider('Sh. X', -60, 60, 0.5, () => T.shadowX, set('shadowX')));
  more.push(
    slider('Sh. Y', -60, 60, 0.5, () => T.shadowY, set('shadowY')),
    sc,
  );
  P.appendChild(section('More options', 'more', more, true));
};

// ---------- the little typing box on the picture
UI.showFloat = function (id) {
  App.floatId = id;
  const f = $('#float'),
    inp = $('#float-in');
  const T = Doc.get(id);
  if (!T) return UI.hideFloat();
  f.classList.add('on');
  inp.value = T.text;
  UI.placeFloat();
  setTimeout(() => {
    inp.focus();
    inp.select();
  }, 20);
};
UI.hideFloat = function () {
  App.floatId = null;
  const f = $('#float');
  if (f) f.classList.remove('on');
};
UI.syncFloat = function () {
  const inp = $('#float-in');
  if (!inp || !App.floatId) return;
  const T = Doc.get(App.floatId);
  if (!T) return UI.hideFloat();
  const p = App.pending && App.pending.textId === T.id ? App.pending : null;
  const typing = document.activeElement === inp && (!p || p.userTyped);
  if (!typing && inp.value !== T.text) {
    inp.value = T.text;
    if (document.activeElement === inp) inp.select();
  }
  inp.placeholder =
    p && p.stage !== 'ready' && !T.text ? 'Reading the old text... (you can type)' : 'Type the new text';
};
UI.placeFloat = function () {
  const f = $('#float');
  if (!f || !App.floatId) return;
  const T = Doc.get(App.floatId);
  if (!T) return UI.hideFloat();
  const p = App.pending && App.pending.textId === T.id ? App.pending : null;
  let x0, y0, x1, y1;
  if (p && !T.text) {
    const r = p.A.region,
      s = p.A.sel;
    x0 = r.x + s.x0;
    y0 = r.y + s.y0;
    x1 = r.x + s.x1;
    y1 = r.y + s.y1;
  } else {
    const q = Text.corners(T, 2);
    x0 = Math.min(...q.map((v) => v[0]));
    x1 = Math.max(...q.map((v) => v[0]));
    y0 = Math.min(...q.map((v) => v[1]));
    y1 = Math.max(...q.map((v) => v[1]));
  }
  const [sx0, sy0] = App.toScreen(x0, y0),
    [sx1, sy1] = App.toScreen(x1, y1);
  const fw = f.offsetWidth || 310,
    fh = f.offsetHeight || 48;
  let left = (sx0 + sx1) / 2 - fw / 2,
    top = sy0 - fh - 10;
  if (top < 8) top = sy1 + 10;
  left = U.clamp(left, 8, Math.max(8, App.vw - fw - 8));
  top = U.clamp(top, 8, Math.max(8, App.vh - fh - 8));
  f.style.left = left + 'px';
  f.style.top = top + 'px';
};
UI.initFloat = function () {
  const inp = $('#float-in');
  $('#float-ok').innerHTML = UI.icons.check;
  $('#float-x').innerHTML = UI.icons.x;
  inp.addEventListener('input', () => {
    const T = Doc.get(App.floatId);
    if (!T) return;
    if (App.pending && App.pending.textId === T.id) App.pending.userTyped = true;
    Doc.checkpoint('p-text-' + T.id);
    Doc.update(T, { text: inp.value });
    UI.syncProps();
  });
  const finish = () => {
    if (App.pending && App.pending.textId === App.floatId) Replace.done();
    UI.hideFloat();
    App.render();
  };
  const undo = () => {
    if (App.pending && App.pending.textId === App.floatId) Replace.cancel();
    UI.hideFloat();
  };
  inp.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') {
      e.preventDefault();
      finish();
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      undo();
    }
  });
  $('#float-ok').onclick = finish;
  $('#float-x').onclick = undo;
  $('#float-tight').innerHTML = I('<path d="M3 12h6M6.5 9l3 3-3 3M21 12h-6M17.5 9l-3 3 3 3"/>');
  $('#float-loose').innerHTML = I('<path d="M3 12h6M6 9l-3 3 3 3M21 12h-6M18 9l3 3-3 3"/>');
  holdToRepeat($('#float-minus'), () => UI.bumpSize(Doc.get(App.floatId), -1));
  holdToRepeat($('#float-plus'), () => UI.bumpSize(Doc.get(App.floatId), 1));
  holdToRepeat($('#float-tight'), () => UI.bumpSpacing(Doc.get(App.floatId), -1));
  holdToRepeat($('#float-loose'), () => UI.bumpSpacing(Doc.get(App.floatId), 1));
};
function blendSelect(L) {
  const r = el('div', 'row');
  r.innerHTML = '<label>Blend</label>';
  const s = el('select', 'sel');
  for (const [v, n] of [
    ['source-over', 'Normal'],
    ['multiply', 'Multiply'],
    ['screen', 'Screen'],
    ['overlay', 'Overlay'],
    ['soft-light', 'Soft light'],
    ['hard-light', 'Hard light'],
    ['darken', 'Darken'],
    ['lighten', 'Lighten'],
    ['color-burn', 'Color burn'],
    ['color-dodge', 'Color dodge'],
    ['difference', 'Difference'],
    ['luminosity', 'Luminosity'],
    ['color', 'Color'],
  ])
    s.appendChild(new Option(n, v));
  s.value = L.blend;
  s.onchange = () => {
    Doc.checkpoint();
    Doc.update(L, { blend: s.value });
  };
  r.appendChild(s);
  return r;
}

const PRESETS = {
  Vivid: { contrast: 12, saturation: 30, sharpen: 15 },
  Warm: { warmth: 35, saturation: 8 },
  Cool: { warmth: -35 },
  'B&W': { saturation: -100, contrast: 15 },
  Film: { contrast: -8, saturation: -15, warmth: 15, grain: 12, vignette: 30 },
  Bright: { brightness: 15, contrast: 5 },
};
UI.imageProps = function (P, L) {
  const setA = (k) => (v) => {
    Doc.checkpoint('a-' + k + '-' + L.id);
    Doc.update(L, { adj: { ...L.adj, [k]: v } });
  };
  P.appendChild(
    section('Layer', 'layer', [
      slider(
        'Opacity',
        0,
        100,
        1,
        () => L.opacity * 100,
        (v) => {
          Doc.checkpoint('op-' + L.id);
          Doc.update(L, { opacity: v / 100 });
        },
        { reset: 100 },
      ),
      blendSelect(L),
      L.isPatch
        ? el('div', 'found', 'This layer holds the filled-in background. Hide it to see what was there.')
        : null,
    ]),
  );
  const pr = el('div', 'chips');
  for (const name of Object.keys(PRESETS)) {
    const c = el('button', 'chip', name);
    c.onclick = () => {
      Doc.checkpoint();
      Doc.update(L, { adj: { ...Doc.defaultAdj(), ...PRESETS[name] } });
      UI.syncProps();
    };
    pr.appendChild(c);
  }
  const rs = el('button', 'chip', 'Reset');
  rs.onclick = () => {
    Doc.checkpoint();
    Doc.update(L, { adj: Doc.defaultAdj() });
    UI.syncProps();
  };
  pr.appendChild(rs);
  const a = (k, lab, min, max) => slider(lab, min, max, 1, () => (L.adj ? L.adj[k] : 0), setA(k), { reset: 0 });
  P.appendChild(
    section('Adjust', 'adjust', [
      pr,
      a('brightness', 'Brightness', -100, 100),
      a('contrast', 'Contrast', -100, 100),
      a('saturation', 'Saturation', -100, 100),
      a('warmth', 'Warmth', -100, 100),
      a('hue', 'Hue', -180, 180),
      a('sharpen', 'Sharpen', 0, 100),
      a('blur', 'Blur', 0, 100),
      a('vignette', 'Vignette', -100, 100),
      a('grain', 'Grain', 0, 100),
    ]),
  );
};

// ---------- export
UI.openExport = function () {
  const m = $('#export');
  m.classList.add('on');
  const name = $('#ex-name'),
    fmt = $('#ex-fmt'),
    q = $('#ex-q'),
    qv = $('#ex-qv'),
    info = $('#ex-info');
  name.value = (Doc.name || 'image') + '-edited';
  const upd = () => {
    qv.textContent = Math.round(q.value * 100) + '%';
    $('#ex-qrow').style.display = fmt.value === 'png' ? 'none' : '';
    info.textContent = `${Doc.w} × ${Doc.h} px`;
  };
  fmt.onchange = upd;
  q.oninput = upd;
  upd();
  $('#ex-cancel').onclick = () => m.classList.remove('on');
  $('#ex-go').onclick = () => {
    if (App.pending) Replace.done();
    const c = Doc.flatten();
    let out = c;
    if (fmt.value !== 'png') {
      // flatten onto white for formats without transparency
      out = U.makeCanvas(c.width, c.height);
      const x = out.getContext('2d');
      x.fillStyle = '#fff';
      x.fillRect(0, 0, c.width, c.height);
      x.drawImage(c, 0, 0);
    }
    const type = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' }[fmt.value];
    out.toBlob(
      (b) => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(b);
        a.download = (name.value.trim() || 'image') + '.' + fmt.value;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        m.classList.remove('on');
        App.toast('Saved ' + a.download);
      },
      type,
      +q.value,
    );
  };
};
