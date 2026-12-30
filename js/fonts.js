// SwapShop - font list, loading and the font picker
'use strict';

const Fonts = {};

// [family, category, weights available, google css spec or null for system fonts]
const G = (name, cat, weights, spec) => ({
  name,
  cat,
  weights,
  spec: spec === undefined ? weights.join(';') : spec,
  google: true,
});
const S = (name, cat, weights) => ({ name, cat, weights, google: false });

Fonts.list = [
  // sans
  G('Inter', 'Sans', [300, 400, 500, 600, 700, 800, 900], '300..900'),
  G('Roboto', 'Sans', [300, 400, 500, 700, 900]),
  G('Open Sans', 'Sans', [300, 400, 600, 700, 800], '300..800'),
  G('Montserrat', 'Sans', [300, 400, 500, 600, 700, 800, 900], '300..900'),
  G('Poppins', 'Sans', [300, 400, 500, 600, 700, 800, 900]),
  G('Lato', 'Sans', [300, 400, 700, 900]),
  G('Oswald', 'Condensed', [300, 400, 500, 600, 700], '300..700'),
  G('Bebas Neue', 'Condensed', [400]),
  G('Anton', 'Condensed', [400]),
  G('Roboto Condensed', 'Condensed', [300, 400, 700, 900], '300..900'),
  G('Barlow Condensed', 'Condensed', [400, 500, 600, 700, 800, 900]),
  G('Teko', 'Condensed', [300, 400, 500, 600, 700], '300..700'),
  G('Raleway', 'Sans', [300, 400, 500, 600, 700, 800, 900], '300..900'),
  G('Nunito', 'Sans', [300, 400, 600, 700, 800, 900], '300..900'),
  G('Work Sans', 'Sans', [300, 400, 500, 600, 700, 800, 900], '300..900'),
  G('Barlow', 'Sans', [400, 500, 600, 700, 800, 900]),
  G('DM Sans', 'Sans', [400, 500, 700], '400..700'),
  G('Rubik', 'Sans', [300, 400, 500, 700, 900], '300..900'),
  G('Fira Sans', 'Sans', [300, 400, 500, 700, 900]),
  G('PT Sans', 'Sans', [400, 700]),
  G('Noto Sans', 'Sans', [400, 700]),
  G('Josefin Sans', 'Sans', [300, 400, 600, 700], '300..700'),
  G('League Spartan', 'Sans', [400, 600, 700, 900], '300..900'),
  G('Kanit', 'Sans', [300, 400, 500, 700, 900]),
  G('Archivo Black', 'Display', [400]),
  // serif
  G('Playfair Display', 'Serif', [400, 700, 900], '400..900'),
  G('Merriweather', 'Serif', [400, 700, 900]),
  G('Lora', 'Serif', [400, 500, 600, 700], '400..700'),
  G('Roboto Slab', 'Serif', [300, 400, 700, 900], '300..900'),
  G('PT Serif', 'Serif', [400, 700]),
  G('Libre Baskerville', 'Serif', [400, 700]),
  G('EB Garamond', 'Serif', [400, 500, 600, 700, 800], '400..800'),
  G('Crimson Text', 'Serif', [400, 600, 700]),
  G('Zilla Slab', 'Serif', [400, 500, 600, 700]),
  G('Bitter', 'Serif', [400, 700, 900], '300..900'),
  G('Abril Fatface', 'Display', [400]),
  G('DM Serif Display', 'Display', [400]),
  G('Alfa Slab One', 'Display', [400]),
  // mono
  G('Roboto Mono', 'Mono', [400, 500, 700], '300..700'),
  G('Courier Prime', 'Mono', [400, 700]),
  G('IBM Plex Mono', 'Mono', [400, 500, 700]),
  G('Space Mono', 'Mono', [400, 700]),
  G('Source Code Pro', 'Mono', [400, 600, 700, 900], '300..900'),
  // handwriting / script
  G('Caveat', 'Hand', [400, 700], '400..700'),
  G('Permanent Marker', 'Hand', [400]),
  G('Kalam', 'Hand', [300, 400, 700]),
  G('Indie Flower', 'Hand', [400]),
  G('Shadows Into Light', 'Hand', [400]),
  G('Pacifico', 'Script', [400]),
  G('Dancing Script', 'Script', [400, 700], '400..700'),
  G('Lobster', 'Script', [400]),
  G('Great Vibes', 'Script', [400]),
  G('Satisfy', 'Script', [400]),
  // fixed width and narrow
  G('Inconsolata', 'Fixed width', [300, 400, 500, 600, 700, 800, 900], '200..900'),
  G('Ubuntu Mono', 'Fixed width', [400, 700]),
  G('Share Tech Mono', 'Fixed width', [400]),
  G('Cutive Mono', 'Fixed width', [400]),
  G('Sometype Mono', 'Fixed width', [400, 500, 600, 700], '400..700'),
  G('Fira Mono', 'Fixed width', [400, 500, 700]),
  G('PT Mono', 'Fixed width', [400]),
  G('Anonymous Pro', 'Fixed width', [400, 700]),
  G('Nova Mono', 'Fixed width', [400]),
  G('Red Hat Mono', 'Fixed width', [300, 400, 500, 600, 700], '300..700'),
  G('Overpass Mono', 'Fixed width', [300, 400, 500, 600, 700], '300..700'),
  G('JetBrains Mono', 'Fixed width', [300, 400, 500, 600, 700, 800], '300..800'),
  G('VT323', 'Fixed width', [400]),
  G('DotGothic16', 'Fixed width', [400]),
  G('Antonio', 'Narrow', [300, 400, 500, 600, 700], '300..700'),
  G('Pathway Gothic One', 'Narrow', [400]),
  G('Fjalla One', 'Narrow', [400]),
  G('Archivo Narrow', 'Narrow', [400, 500, 600, 700], '400..700'),
  G('PT Sans Narrow', 'Narrow', [400, 700]),
  G('Saira Condensed', 'Narrow', [400, 500, 600, 700, 800]),
  G('Saira Extra Condensed', 'Narrow', [400, 500, 600, 700, 800]),
  G('Sofia Sans Extra Condensed', 'Narrow', [300, 400, 500, 600, 700, 800, 900], '300..900'),
  G('Encode Sans Condensed', 'Narrow', [400, 500, 600, 700, 800]),
  G('IBM Plex Sans Condensed', 'Narrow', [400, 500, 600, 700]),
  G('Asap Condensed', 'Narrow', [400, 500, 600, 700, 800]),
  G('League Gothic', 'Narrow', [400]),
  G('Big Shoulders Text', 'Narrow', [300, 400, 500, 600, 700, 800, 900], '300..900'),
  // rounded and handwritten
  G('Quicksand', 'Rounded', [300, 400, 500, 600, 700], '300..700'),
  G('Varela Round', 'Rounded', [400]),
  G('Fredoka', 'Rounded', [300, 400, 500, 600, 700], '300..700'),
  G('Comfortaa', 'Rounded', [300, 400, 500, 600, 700], '300..700'),
  G('M PLUS Rounded 1c', 'Rounded', [300, 400, 500, 700, 800, 900]),
  G('Baloo 2', 'Rounded', [400, 500, 600, 700, 800], '400..800'),
  G('Andika', 'Rounded', [400, 700]),
  G('Lexend', 'Rounded', [300, 400, 500, 600, 700, 800], '300..800'),
  G('Sniglet', 'Rounded', [400, 800]),
  G('Mali', 'Hand', [300, 400, 500, 600, 700]),
  G('Itim', 'Hand', [400]),
  G('Patrick Hand', 'Hand', [400]),
  G('Schoolbell', 'Hand', [400]),
  G('Short Stack', 'Hand', [400]),
  G('Delius', 'Hand', [400]),
  G('Gochi Hand', 'Hand', [400]),
  G('Coming Soon', 'Hand', [400]),
  G('Architects Daughter', 'Hand', [400]),
  // display
  G('Bangers', 'Display', [400]),
  G('Russo One', 'Display', [400]),
  G('Black Ops One', 'Display', [400]),
  G('Righteous', 'Display', [400]),
  G('Staatliches', 'Display', [400]),
  G('Orbitron', 'Display', [400, 700, 900], '400..900'),
  G('Press Start 2P', 'Display', [400]),
  // Windows system fonts (only shown if installed)
  S('Arial', 'System', [400, 700]),
  S('Arial Black', 'System', [900]),
  S('Segoe UI', 'System', [300, 400, 600, 700, 900]),
  S('Calibri', 'System', [300, 400, 700]),
  S('Cambria', 'System', [400, 700]),
  S('Candara', 'System', [400, 700]),
  S('Bahnschrift', 'System', [300, 400, 600, 700]),
  S('Verdana', 'System', [400, 700]),
  S('Tahoma', 'System', [400, 700]),
  S('Trebuchet MS', 'System', [400, 700]),
  S('Georgia', 'System', [400, 700]),
  S('Times New Roman', 'System', [400, 700]),
  S('Palatino Linotype', 'System', [400, 700]),
  S('Garamond', 'System', [400, 700]),
  S('Century Gothic', 'System', [400, 700]),
  S('Franklin Gothic Medium', 'System', [400]),
  S('Impact', 'System', [400]),
  S('Courier New', 'System', [400, 700]),
  S('Consolas', 'System', [400, 700]),
  S('Lucida Console', 'System', [400]),
  S('Comic Sans MS', 'System', [400, 700]),
  S('Segoe Print', 'System', [400, 700]),
  S('Segoe Script', 'System', [400, 700]),
  S('Ink Free', 'System', [400]),
  // Mac fonts if present
  S('SF Pro Display', 'System', [400, 700]),
  S('Avenir Next', 'System', [400, 700]),
  S('Futura', 'System', [400, 700]),
  S('Gill Sans', 'System', [400, 700]),
];

Fonts.byName = {};
for (const f of Fonts.list) Fonts.byName[f.name] = f;

Fonts.injectCss = function () {
  // one link per family so a single bad request can't break the rest
  for (const f of Fonts.list) {
    if (!f.google) continue;
    const fam = f.name.replace(/ /g, '+');
    const spec = f.weights.length === 1 && f.weights[0] === 400 ? '' : ':wght@' + f.spec;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?family=${fam}${spec}&display=swap`;
    document.head.appendChild(link);
  }
};

const _avail = {};
Fonts.isInstalled = function (name) {
  if (name in _avail) return _avail[name];
  const c = U.makeCanvas(10, 10).getContext('2d');
  const test = 'mmmmmmmmmlliWW@#0123';
  let differs = false;
  for (const base of ['monospace', 'serif', 'sans-serif']) {
    c.font = `72px ${base}`;
    const w0 = c.measureText(test).width;
    c.font = `72px "${name}", ${base}`;
    if (Math.abs(c.measureText(test).width - w0) > 0.5) {
      differs = true;
      break;
    }
  }
  _avail[name] = differs;
  return differs;
};

Fonts.available = function () {
  const rank = (f) => (f.cat === 'Your fonts' ? 0 : f.cat === 'This PC' ? 1 : 2);
  return Fonts.list
    .filter((f) => f.google || f.custom || Fonts.isInstalled(f.name))
    .map((f, i) => [f, i])
    .sort((a, b) => rank(a[0]) - rank(b[0]) || (rank(a[0]) < 2 ? a[0].name.localeCompare(b[0].name) : a[1] - b[1]))
    .map((x) => x[0]);
};

Fonts.cssFont = (family, weight, italic, size) =>
  `${italic ? 'italic ' : ''}${weight} ${size}px "${family}", sans-serif`;

// nearest available weight
Fonts.snapWeight = function (family, weight) {
  const f = Fonts.byName[family];
  if (!f) return weight;
  let best = f.weights[0];
  for (const w of f.weights) if (Math.abs(w - weight) < Math.abs(best - weight)) best = w;
  return best;
};

const _loaded = new Set();
Fonts.ensure = async function (family, weight, italic, text) {
  const key = family + '|' + weight + '|' + (italic ? 1 : 0);
  if (_loaded.has(key)) return;
  try {
    await Promise.race([
      document.fonts.load(Fonts.cssFont(family, weight, italic, 40), text || 'AaBbGg0123'),
      new Promise((r) => setTimeout(r, 4000)),
    ]);
  } catch (e) {
    /* ignore */
  }
  _loaded.add(key);
};

// ---------------- your own fonts (exact 1:1 matches)
Fonts.register = function (name, cat, weights) {
  const f = Fonts.byName[name];
  if (f) {
    if (!f.google) f.weights = [...new Set([...f.weights, ...weights])].sort((a, b) => a - b);
    _avail[name] = true;
    return f;
  }
  const nf = { name, cat, weights: [...new Set(weights)].sort((a, b) => a - b), google: false, custom: true };
  Fonts.list.unshift(nf);
  Fonts.byName[name] = nf;
  _avail[name] = true;
  return nf;
};

const styleWeight = (s) => {
  s = (s || '').toLowerCase().replace(/[\s_-]/g, '');
  if (/thin|hairline/.test(s)) return 100;
  if (/extralight|ultralight/.test(s)) return 200;
  if (/semibold|demibold/.test(s)) return 600;
  if (/extrabold|ultrabold/.test(s)) return 800;
  if (/black|heavy/.test(s)) return 900;
  if (/light/.test(s)) return 300;
  if (/medium/.test(s)) return 500;
  if (/bold/.test(s)) return 700;
  return 400;
};

// font files kept between visits (IndexedDB; failures just mean they aren't remembered)
const FontStore = {
  open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('swapshop-fonts', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('fonts', { keyPath: 'name' });
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  },
  async put(rec) {
    const db = await FontStore.open();
    await new Promise((res, rej) => {
      const t = db.transaction('fonts', 'readwrite');
      t.objectStore('fonts').put(rec);
      t.oncomplete = res;
      t.onerror = () => rej(t.error);
    });
  },
  async all() {
    const db = await FontStore.open();
    return new Promise((res, rej) => {
      const q = db.transaction('fonts').objectStore('fonts').getAll();
      q.onsuccess = () => res(q.result || []);
      q.onerror = () => rej(q.error);
    });
  },
};

Fonts.addFace = async function (family, buf, weight, style) {
  const face = new FontFace(family, buf, { weight: String(weight), style: style || 'normal' });
  await face.load();
  document.fonts.add(face);
};

// "MyFont-Bold.otf" -> family "MyFont", weight 700
const parseFileName = (fn) => {
  const base = fn.replace(/\.(ttf|otf|woff2?|ttc)$/i, '');
  const m = base.match(
    /^(.*?)[-_ ]?(thin|hairline|extralight|ultralight|light|regular|book|normal|medium|semibold|demibold|bold|extrabold|ultrabold|black|heavy)?(italic|oblique)?$/i,
  );
  const family =
    (m && m[1] ? m[1] : base)
      .replace(/[-_]+/g, ' ')
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .trim() || base;
  return { family, weight: styleWeight(m && m[2]), italic: !!(m && m[3]) };
};

Fonts.addFiles = async function (files) {
  const added = [];
  for (const file of files) {
    if (!/\.(ttf|otf|woff2?)$/i.test(file.name)) continue;
    try {
      const buf = await file.arrayBuffer();
      const { family, weight, italic } = parseFileName(file.name);
      await Fonts.addFace(family, buf, weight, italic ? 'italic' : 'normal');
      if (!italic) Fonts.register(family, 'Your fonts', [weight]);
      added.push(family);
      try {
        await FontStore.put({ name: file.name, family, weight, italic, buf });
      } catch (e) {
        /* not remembered */
      }
    } catch (e) {
      console.warn('font load failed', file.name, e);
    }
  }
  return [...new Set(added)];
};

Fonts.loadSaved = async function () {
  try {
    for (const r of await FontStore.all()) {
      await Fonts.addFace(r.family, r.buf, r.weight, r.italic ? 'italic' : 'normal');
      if (!r.italic) Fonts.register(r.family, 'Your fonts', [r.weight]);
    }
  } catch (e) {
    /* no saved fonts */
  }
  try {
    if (localStorage.getItem('swapshop.pcFonts') === '1' && window.queryLocalFonts) await Fonts.addPcFonts(true);
  } catch (e) {
    /* ignore */
  }
};

const JUNK_FONT =
  /wingding|webding|symbol|mdl2|fluent|marlett|emoji|holo ?lens|dings|bookshelf|ms outlook|reference specialty|extra$|mt extra|segoe ui historic/i;
Fonts.addPcFonts = async function (quiet) {
  if (!window.queryLocalFonts) {
    if (!quiet) App.toast("This browser can't read your PC's fonts. Use Chrome or Edge, or upload the font file.");
    return 0;
  }
  let list;
  try {
    list = await window.queryLocalFonts();
  } catch (e) {
    if (!quiet) App.toast('Font access was not allowed.');
    return 0;
  }
  const fams = new Map();
  for (const f of list) {
    if (/italic|oblique/i.test(f.style) || JUNK_FONT.test(f.family)) continue;
    if (!fams.has(f.family)) fams.set(f.family, new Set());
    fams.get(f.family).add(styleWeight(f.style));
  }
  let n = 0;
  for (const [fam, ws] of fams) {
    const ex = Fonts.byName[fam];
    if (ex && ex.google) continue;
    Fonts.register(fam, 'This PC', [...ws]);
    n++;
  }
  try {
    localStorage.setItem('swapshop.pcFonts', '1');
  } catch (e) {
    /* ignore */
  }
  return n;
};

// ---------------- picker popover
Fonts.openPicker = function (anchor, current, onPick, matches) {
  Fonts.closePicker();
  const pop = document.createElement('div');
  pop.className = 'font-pop';
  pop.innerHTML = `<input class="font-search" placeholder="Search fonts..." spellcheck="false">
    <div class="font-add"><button class="fa-up" title="Have the exact font? Add its .ttf / .otf / .woff file for a 1:1 match">+ Font file</button><button class="fa-pc" title="Let SwapShop use every font installed on this PC">Use PC fonts</button></div>
    <div class="font-list"></div>`;
  document.body.appendChild(pop);
  const r = anchor.getBoundingClientRect();
  const top = Math.min(r.bottom + 4, window.innerHeight - 420);
  pop.style.left = Math.max(8, Math.min(r.left, window.innerWidth - 290)) + 'px';
  pop.style.top = Math.max(8, top) + 'px';
  const list = pop.querySelector('.font-list');
  const search = pop.querySelector('.font-search');
  const all = Fonts.available();
  const draw = () => {
    const q = search.value.trim().toLowerCase();
    let html = '';
    if (matches && matches.length && !q) {
      html += `<div class="font-cat">Best matches for the original</div>`;
      for (const m of matches.slice(0, 5)) {
        html += `<div class="font-item${m.family === current ? ' on' : ''}" data-f="${U.esc(m.family)}" data-w="${m.weight}" style="font-family:'${U.esc(m.family)}';font-weight:${m.weight}">${U.esc(m.family)} <span class="font-w">${m.weight}</span><span class="font-score">${Math.round(m.score * 100)}%</span></div>`;
      }
    }
    let cat = '';
    for (const f of all) {
      if (q && !f.name.toLowerCase().includes(q)) continue;
      if (f.cat !== cat && !q) {
        cat = f.cat;
        html += `<div class="font-cat">${cat}</div>`;
      }
      html += `<div class="font-item${f.name === current ? ' on' : ''}" data-f="${U.esc(f.name)}" style="font-family:'${U.esc(f.name)}'">${U.esc(f.name)}</div>`;
    }
    list.innerHTML = html || '<div class="font-cat">No fonts found</div>';
  };
  draw();
  search.addEventListener('input', draw);
  pop.querySelector('.fa-up').onclick = () => {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.ttf,.otf,.woff,.woff2';
    inp.multiple = true;
    inp.onchange = async () => {
      const fams = await Fonts.addFiles([...inp.files]);
      if (!fams.length) {
        App.toast('That file could not be used as a font.');
        return;
      }
      Fonts.closePicker();
      App.toast(`Added ${fams.join(', ')}`);
      if (Fonts.onAdded) Fonts.onAdded(fams);
    };
    inp.click();
  };
  pop.querySelector('.fa-pc').onclick = async () => {
    const n = await Fonts.addPcFonts(false);
    if (!n) return;
    Fonts.closePicker();
    App.toast(`Added ${n} fonts from this PC`);
    if (Fonts.onAdded) Fonts.onAdded([]);
  };
  list.addEventListener('click', (e) => {
    const it = e.target.closest('.font-item');
    if (!it) return;
    onPick(it.dataset.f, it.dataset.w ? +it.dataset.w : null);
    Fonts.closePicker();
  });
  setTimeout(() => search.focus(), 0);
  Fonts._pop = pop;
  Fonts._outside = (e) => {
    if (!pop.contains(e.target) && e.target !== anchor) Fonts.closePicker();
  };
  setTimeout(() => document.addEventListener('pointerdown', Fonts._outside), 0);
};
Fonts.closePicker = function () {
  if (Fonts._pop) {
    Fonts._pop.remove();
    Fonts._pop = null;
  }
  if (Fonts._outside) document.removeEventListener('pointerdown', Fonts._outside);
};
