// SwapShop - "Replace Text": erase the old text and put new, matched text in its place
'use strict';

const Replace = {};

Replace.start = async function (sel, opts = {}) {
  if (App.busy) return;
  if (App.pending) Replace.done();
  App.busy = true;
  try {
    App.status('Looking at the text...', true);
    await U.nextFrame();
    const flat = Doc.flatten();
    const A = Analyze.run(flat, sel, opts);
    if (!A) {
      App.status('');
      App.toast('No text found there. Try drawing a circle around the words.');
      return;
    }
    if (opts.words) for (const w of opts.words) w.used = true;
    Doc.checkpoint('replace-' + U.uid());
    const undoLen = Doc.undo.length;
    App.status('Removing the old text...', true);
    const m = Analyze.masks(A);
    const patch = await Analyze.patch(A, m, (p) =>
      App.status(`Removing the old text... ${Math.round(p * 100)}%`, true),
    );
    const P = Doc.newImageLayer(patch, 'Text cleanup', A.region.x, A.region.y);
    P.isPatch = true;
    Doc.layers.push(P);
    // text layer: placeholder until the OCR + font match finish
    const fallback = Analyze.fit(A, 'Inter', 700, false, []);
    const T = Doc.newTextLayer({
      name: 'New text',
      text: '',
      color: A.textHex,
      ...fallback,
      grain: Math.round(A.grain * 10) / 10,
      lighting: 0.5,
      blur: 0.4,
    });
    Doc.layers.push(T);
    Doc.activeId = T.id;
    App.pending = {
      A,
      m,
      patchId: P.id,
      textId: T.id,
      undoLen,
      userTyped: false,
      lines: [],
      matches: null,
      stage: 'ocr',
    };
    App.onDocChanged();
    UI.showFloat(T.id);

    // read the text
    App.status('Reading the text (first time downloads the reader)...', true);
    let lines = [],
      boxes = null;
    try {
      const r = await OCR.readAnalysis(A);
      lines = r.lines;
      boxes = r.boxes;
    } catch (e) {
      console.warn('OCR failed', e);
      App.toast('Could not read the text automatically - just type the new text.');
    }
    if (!App.pending || App.pending.A !== A) return;
    if (!lines.length && opts.words && opts.words.length) lines = [opts.words.map((w) => w.text).join(' ')];
    // stray marks caught in the box (border dashes, pencil) are not text: don't measure or erase them
    if (lines.length && Analyze.keepNearWords(A, boxes)) {
      App.status('Removing the old text...', true);
      const m2 = Analyze.masks(A);
      App.pending.m = m2;
      const patch2 = await Analyze.patch(A, m2);
      if (!App.pending || App.pending.A !== A) return;
      P.canvas = patch2;
      Doc.touch(P);
    }
    // line count from OCR should match the lines we see; otherwise collapse
    if (lines.length && lines.length !== A.bands.length) {
      if (A.bands.length === 1) lines = [lines.join(' ')];
    }
    App.pending.lines = lines;
    App.pending.origText = lines.join('\n');
    if (lines.length) T.lift = Replace.makeLift(A, P, App.pending.origText);
    App.pending.stage = 'match';
    UI.refreshProps();

    if (lines.length) {
      App.status('Matching the font...', true);
      const matches = await Analyze.matchFonts(A, lines, (p) =>
        App.status(`Matching the font... ${Math.round(p * 100)}%`, true),
      );
      if (!App.pending || App.pending.A !== A) return;
      App.pending.matches = matches;
      App.pending.memIdx = Replace.remember(A, matches, matches[0] || { family: 'Inter', weight: 700 }, false);
      // one font per page: combine what every changed text on this page says
      const best = Replace.pageFont(A) || matches[0] || { family: 'Inter', weight: 700 };
      await Fonts.ensure(best.family, best.weight, false, lines.join(''));
      await Replace.useFont(best.family, best.weight, true);
      await Replace.harmonizeOthers(T);
    } else {
      await Replace.useFont('Inter', 700, true);
    }
    App.pending.stage = 'ready';
    UI.refreshProps();
    App.status('');
    const fi = document.getElementById('float-in');
    if (fi && App.floatId === T.id) {
      fi.focus();
      if (!App.pending.userTyped) fi.select();
    }
  } catch (e) {
    console.error(e);
    App.toast('Something went wrong: ' + e.message);
    App.status('');
  } finally {
    App.busy = false;
  }
};

// apply a font (re-fit size/spacing/position to the original text)
Replace.useFont = async function (family, weight, first) {
  const p = App.pending;
  const T = p ? Doc.get(p.textId) : Doc.active();
  if (!T) return;
  const A = p ? p.A : T.match && T.match.A;
  const lines = p ? p.lines : (T.match && T.match.lines) || [];
  weight = weight || Fonts.snapWeight(family, T.weight);
  await Fonts.ensure(family, weight, T.italic, (lines.join('') || 'Abc') + (T.text || ''));
  if (!A) {
    Doc.update(T, { family, weight });
    return;
  }
  const fit = Analyze.fit(A, family, weight, T.italic, lines);
  // same font + size elsewhere on this page -> share one letter spacing (looks consistent)
  if (p && p.memIdx != null && Doc.fontMemory && Doc.fontMemory[p.memIdx] && lines.length) {
    const own = Doc.fontMemory[p.memIdx];
    own.lsr = fit.letterSpacing / fit.size;
    own.fam = family;
    const peers = Doc.fontMemory.filter(
      (e) => e && e !== own && e.fam === family && e.lsr != null && e.h / own.h < 1.6 && own.h / e.h < 1.6,
    );
    if (peers.length && fit.align === 'left' && !fit.mono) {
      const lsr = U.median([own.lsr, ...peers.map((e) => e.lsr)]);
      fit.letterSpacing = Math.round(lsr * fit.size * 10) / 10;
    }
  }
  const text = p && !p.userTyped ? p.origText || '' : T.text;
  const props = { ...fit, text };
  const tmp = { ...T, ...props, text: p ? p.origText || T.text || 'Text' : T.text };
  props.blur = Analyze.estimateBlur(A, tmp);
  if (!first) {
    Doc.checkpoint('font');
    // a font picked by hand wins for the rest of this picture
    if (p && p.matches) Replace.remember(A, p.matches, { family, weight }, true, p.memIdx);
  }
  Doc.update(T, props);
  // the real letters are shown while the text is unchanged; remember where they belong
  if (T.lift) {
    if (p) T.lift.text = p.origText;
    if (first && (!p || !p.userTyped)) T.lift.ref = Replace.liftRef(T);
  }
  T.match = { ...(T.match || {}), A, lines, matches: p ? p.matches : T.match && T.match.matches };
  // a font picked by hand goes to the other changed text of this size too
  if (!first) await Replace.harmonizeOthers(T);
  UI.refreshProps();
};

// ---- one font per picture: text of similar size on the same page should share a font
const bandHeight = (A) => {
  const b = A.bands[Analyze.mainBand(A)];
  return b.y1 - b.y0;
};
// best font for text of this size on this page, from every changed text so far
Replace.pageFont = function (A) {
  const h = bandHeight(A);
  const mem = (Doc.fontMemory || []).filter((e) => e && e.h / h < 1.6 && h / e.h < 1.6);
  if (!mem.length) return null;
  const manual = [...mem].reverse().find((e) => e.manual);
  if (manual) return { ...manual.pick };
  const tot = {};
  for (const e of mem) for (const [f, s] of Object.entries(e.scores)) tot[f] = (tot[f] || 0) + s;
  let fam = null;
  for (const f of Object.keys(tot)) if (mem.every((e) => f in e.scores) && (!fam || tot[f] > tot[fam])) fam = f;
  if (!fam) return null;
  const ws = mem.map((e) => (e.weights || {})[fam]).filter(Boolean);
  const count = {};
  for (const w of ws) count[w] = (count[w] || 0) + 1;
  const weight = +Object.keys(count).sort((a, b) => count[b] - count[a])[0] || Fonts.snapWeight(fam, 500);
  return { family: fam, weight };
};

// give the other changed texts of the same size the same font + spacing as `src`
Replace.harmonizeOthers = async function (src) {
  if (!src || !src.match || !src.match.A) return;
  const h = bandHeight(src.match.A);
  const peers = Doc.layers.filter(
    (l) =>
      l.type === 'text' &&
      l.match &&
      l.match.A &&
      l.text &&
      bandHeight(l.match.A) / h < 1.6 &&
      h / bandHeight(l.match.A) < 1.6,
  );
  if (peers.length < 2) return;
  for (const T of peers) {
    if (T === src || (T.family === src.family && T.weight === src.weight)) continue;
    await Replace.refitLayer(T, src.family, src.weight, src.italic);
  }
  // shared letter spacing (median), so the lines on a page look evenly set
  const prop = peers.filter((T) => !T.mono);
  const lsr = prop.length ? U.median(prop.map((T) => T.letterSpacing / T.size)) : 0;
  for (const T of prop) {
    if (T.align !== 'left') continue;
    const ls = Math.round(lsr * T.size * 10) / 10;
    if (ls !== T.letterSpacing) Doc.update(T, { letterSpacing: ls });
  }
  UI.syncProps();
};

Replace.refitLayer = async function (T, family, weight, italic) {
  const A = T.match.A,
    lines = T.match.lines || [];
  await Fonts.ensure(family, weight, italic, (lines.join('') || '') + T.text);
  const fit = Analyze.fit(A, family, weight, italic, lines);
  const tmp = { ...T, ...fit };
  const aligned = T.align !== fit.align ? { ...fit, ...Text.setAlign(tmp, T.align) } : fit;
  const blur = Analyze.estimateBlur(A, { ...T, ...aligned, text: lines.join('\n') || T.text });
  Doc.update(T, { ...aligned, blur });
};

Replace.remember = function (A, matches, pick, manual, idx) {
  const scores = {},
    weights = {};
  for (const m of matches) {
    scores[m.family] = m.score;
    weights[m.family] = m.weight;
  }
  if (manual) scores[pick.family] = (scores[pick.family] || 0) + 1;
  if (manual) weights[pick.family] = pick.weight;
  const entry = { h: bandHeight(A), scores, weights, pick: { family: pick.family, weight: pick.weight }, manual };
  Doc.fontMemory = Doc.fontMemory || [];
  if (idx != null && Doc.fontMemory[idx]) {
    Doc.fontMemory[idx] = entry;
    return idx;
  }
  Doc.fontMemory.push(entry);
  return Doc.fontMemory.length - 1;
};

Replace.remask = U.debounce(async function () {
  const p = App.pending;
  if (!p) return;
  App.status('Updating the cleanup...', true);
  const m = Analyze.masks(p.A);
  p.m = m;
  const patch = await Analyze.patch(p.A, m);
  const P = Doc.get(p.patchId);
  if (P) {
    P.canvas = patch;
    Doc.touch(P);
  }
  const T = Doc.get(p.textId);
  if (T && T.lift && P) {
    const ref = T.lift.ref;
    T.lift = { ...Replace.makeLift(p.A, P, T.lift.text), ref };
    Doc.touch(T);
  }
  App.status('');
}, 250);

function wordInRegion(w, A) {
  const s = A.sel,
    r = A.region;
  const cx = (w.box.x0 + w.box.x1) / 2,
    cy = (w.box.y0 + w.box.y1) / 2;
  return cx >= r.x + s.x0 && cx <= r.x + s.x1 && cy >= r.y + s.y0 && cy <= r.y + s.y1;
}

// The original letters cut out of the photo (soft edges, background color removed using the
// filled-in background), so a word you only move keeps its real look.
Replace.makeLift = function (A, P, text) {
  const { region, rgba, alpha, tc } = A,
    rw = region.w,
    rh = region.h;
  const pd = U.ctx(P.canvas).getImageData(0, 0, rw, rh).data;
  const c = U.makeCanvas(rw, rh),
    ctx = U.ctx(c),
    out = ctx.createImageData(rw, rh),
    o = out.data;
  for (let i = 0; i < rw * rh; i++) {
    let a = alpha[i];
    if (a < 0.06 || !pd[i * 4 + 3]) continue;
    a = Math.min(1, a * 1.1);
    for (let ch = 0; ch < 3; ch++) {
      const bgc = pd[i * 4 + ch];
      o[i * 4 + ch] = a > 0.3 ? (rgba[i * 4 + ch] - (1 - a) * bgc) / a : tc[ch];
    }
    o[i * 4 + 3] = Math.round(a * 255);
  }
  ctx.putImageData(out, 0, 0);
  return { canvas: c, x: region.x, y: region.y, text, ref: null };
};
Replace.liftRef = (T) => ({
  x: T.x,
  y: T.y,
  size: T.size,
  rotation: T.rotation,
  family: T.family,
  weight: T.weight,
  color: T.color,
});

// find the closest font again (e.g. after adding fonts) and apply it
Replace.rematch = async function (T) {
  if (!T || !T.match || !T.match.A || !(T.match.lines || []).length) return;
  const p = App.pending && App.pending.textId === T.id ? App.pending : null;
  App.status('Matching the font...', true);
  const ms = await Analyze.matchFonts(T.match.A, T.match.lines, (q) =>
    App.status(`Matching the font... ${Math.round(q * 100)}%`, true),
  );
  T.match.matches = ms;
  if (p) p.matches = ms;
  App.status('');
  if (ms[0]) await Replace.useFont(ms[0].family, ms[0].weight);
  else UI.refreshProps();
};
Fonts.onAdded = async () => {
  const T = Doc.active();
  if (T && T.type === 'text' && T.match) await Replace.rematch(T);
  else UI.refreshProps();
};

// use the current text's font on every other replaced text of similar size (keeps a page consistent)
Replace.fontToAll = async function () {
  const src = Doc.active();
  if (!src || src.type !== 'text' || !src.match) return;
  const h = bandHeight(src.match.A);
  const others = Doc.layers.filter(
    (l) =>
      l.type === 'text' &&
      l.id !== src.id &&
      l.match &&
      l.match.A &&
      bandHeight(l.match.A) / h < 1.6 &&
      h / bandHeight(l.match.A) < 1.6,
  );
  if (!others.length) {
    App.toast('No other replaced text of this size yet.');
    return;
  }
  Doc.checkpoint();
  const lsr = src.letterSpacing / src.size;
  for (const T of others) {
    const A = T.match.A,
      lines = T.match.lines || [];
    await Fonts.ensure(src.family, src.weight, src.italic, (lines.join('') || '') + T.text);
    const fit = Analyze.fit(A, src.family, src.weight, src.italic, lines);
    fit.letterSpacing = Math.round(lsr * fit.size * 10) / 10;
    // keep each text's own alignment choice
    const tmp = { ...T, ...fit };
    const aligned = T.align !== fit.align ? { ...fit, ...Text.setAlign(tmp, T.align) } : fit;
    const blur = Analyze.estimateBlur(A, { ...T, ...aligned, text: lines.join('\n') || T.text });
    Doc.update(T, { ...aligned, blur, lighting: src.lighting, grain: T.grain });
  }
  Doc.fontMemory = (Doc.fontMemory || []).map((e) =>
    e
      ? {
          ...e,
          pick: { family: src.family, weight: src.weight },
          scores: { ...e.scores, [src.family]: (e.scores[src.family] || 0) + 1 },
          manual: true,
        }
      : e,
  );
  App.toast(`Using ${src.family} on ${others.length + 1} texts.`);
  UI.refreshLayers();
};

Replace.fitWidth = function () {
  const T = Doc.active();
  if (!T || T.type !== 'text' || !T.match) return;
  const A = T.match.A;
  const b = A.bands[Analyze.mainBand(A)];
  const ow = b.x1 - b.x0;
  const lay = Text.layout(T);
  const nw = Math.max(...lay.lines.map((l) => l.w)) * (T.scaleX || 1);
  if (!nw) return;
  const k = ow / nw;
  Doc.checkpoint('fitw');
  // scale around the anchor: keeps baseline + left/center/right position
  Doc.update(T, { size: Math.round(T.size * k * 10) / 10, letterSpacing: Math.round(T.letterSpacing * k * 10) / 10 });
  UI.syncProps();
};

Replace.done = function () {
  const p = App.pending;
  UI.hideFloat();
  if (!p) return;
  const T = Doc.get(p.textId);
  if (T && !T.text.trim()) {
    // nothing typed: keep just the cleanup (text removed)
    Doc.layers.splice(Doc.index(T.id), 1);
    Doc.activeId = p.patchId;
  } else if (T) {
    T.name = 'Text: ' + T.text.split('\n')[0].slice(0, 24);
  }
  App.pending = null;
  App.onDocChanged();
};

Replace.cancel = function () {
  const p = App.pending;
  UI.hideFloat();
  if (!p) return;
  // the words become clickable again
  for (const w of PageText.words) if (w.used && p.A && wordInRegion(w, p.A)) w.used = false;
  App.pending = null;
  const snap = Doc.undo[p.undoLen - 1];
  Doc.undo.length = p.undoLen - 1;
  Doc.redo = [];
  if (snap) Doc.restore(snap);
  else App.onDocChanged();
  App.status('');
};
