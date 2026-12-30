// SwapShop - finds every word in the photo once, so text can be picked with one click
'use strict';

const PageText = { words: [], state: 'idle', key: null };
const PUNCTUATION = /^[:;,.!|'"`~_\-\u2013\u2014()[\]]$/;

PageText.scan = async function () {
  if (!Doc.has() || !Doc.original) return;
  const src = Doc.original;
  const key = src._uid;
  if (PageText.key === key && PageText.state !== 'error') return;
  PageText.key = key;
  PageText.state = 'scanning';
  PageText.words = [];
  UI.refreshOptions();
  try {
    const k = Math.min(1, 2400 / Math.max(src.width, src.height));
    let c = src;
    if (k < 1) {
      c = U.makeCanvas(src.width * k, src.height * k);
      const x = c.getContext('2d');
      x.imageSmoothingQuality = 'high';
      x.drawImage(src, 0, 0, c.width, c.height);
    }
    const w = await OCR.load();
    await w.setParameters({ tessedit_pageseg_mode: '11', preserve_interword_spaces: '0' });
    const { data } = await w.recognize(c);
    if (PageText.key !== key) return;
    const words = [];
    for (const wd of data.words || []) {
      let t = (wd.text || '').trim();
      if (!t || wd.confidence < 40 || !/[\p{L}\p{N}$#%&@€£]/u.test(t)) continue;
      // drawings read as short junk words ("mE", "XE)") - skip unless it has a digit or is confident
      if (t.length <= 3 && !/\d/.test(t) && wd.confidence < 62) continue;
      let b = wd.bbox;
      // a shaky punctuation mark at the start/end is usually a stray line or dash next to the word
      const sy = (wd.symbols || []).filter((s) => (s.text || '').trim());
      if (sy.length > 1) {
        const real = sy.filter((s) => !PUNCTUATION.test(s.text.trim()));
        const hs = real.map((s) => s.bbox.y1 - s.bbox.y0);
        const mh = hs.length ? U.median(hs) : 0;
        const top = real.length ? Math.min(...real.map((s) => s.bbox.y0)) : 0,
          bot = real.length ? Math.max(...real.map((s) => s.bbox.y1)) : 0;
        // punctuation that is much taller than the letters or sticks out past them = a stray line/dash
        const junk = (s) =>
          PUNCTUATION.test(s.text.trim()) &&
          (s.confidence < 80 ||
            !mh ||
            s.bbox.y1 - s.bbox.y0 > mh * 1.2 ||
            s.bbox.y0 < top - mh * 0.3 ||
            s.bbox.y1 > bot + mh * 0.3);
        let a = 0,
          z = sy.length;
        while (a < z - 1 && junk(sy[a])) a++;
        while (z - 1 > a && junk(sy[z - 1])) z--;
        if (a > 0 || z < sy.length) {
          const keep = sy.slice(a, z);
          t = keep.map((s) => s.text).join('');
          b = {
            x0: Math.min(...keep.map((s) => s.bbox.x0)),
            y0: Math.min(...keep.map((s) => s.bbox.y0)),
            x1: Math.max(...keep.map((s) => s.bbox.x1)),
            y1: Math.max(...keep.map((s) => s.bbox.y1)),
          };
        }
      }
      const box = { x0: b.x0 / k, y0: b.y0 / k, x1: b.x1 / k, y1: b.y1 / k };
      const h = box.y1 - box.y0,
        wdt = box.x1 - box.x0;
      if (h < 5 || wdt < 3 || h > src.height * 0.5) continue;
      words.push({ text: t, box, id: words.length });
    }
    PageText.words = words;
    PageText.state = 'ready';
  } catch (e) {
    console.warn('page scan failed', e);
    PageText.state = 'error';
  }
  UI.refreshOptions();
  App.render();
};

PageText.at = function (p) {
  let best = null;
  for (const w of PageText.words) {
    if (w.used) continue;
    const pad = Math.max(3, (w.box.y1 - w.box.y0) * 0.15);
    if (p[0] < w.box.x0 - pad || p[0] > w.box.x1 + pad || p[1] < w.box.y0 - pad || p[1] > w.box.y1 + pad) continue;
    const area = (w.box.x1 - w.box.x0) * (w.box.y1 - w.box.y0);
    if (!best || area < best.area) best = { w, area };
  }
  return best ? best.w : null;
};

// words whose middle is inside a drawn shape
PageText.inShape = function (poly) {
  return PageText.words.filter(
    (w) => !w.used && U.pointInPoly(poly, (w.box.x0 + w.box.x1) / 2, (w.box.y0 + w.box.y1) / 2),
  );
};

// Click anywhere on text (even styled/colored text the reader missed): split the colors right
// around the click into "letters" and "background", find the letter shapes there, and grow
// along the line to the whole word. Returns a doc-space box, or null.
PageText.detectAt = function (p) {
  const flat = Doc.flatten();
  const W = Doc.w,
    H = Doc.h;
  const cx = Math.round(p[0]),
    cy = Math.round(p[1]);
  if (cx < 0 || cy < 0 || cx >= W || cy >= H) return null;
  const ctx = U.ctx(flat);
  const r0 = Math.round(U.clamp(Math.min(W, H) * 0.03, 10, 60));
  let hx = Math.round(U.clamp(Math.max(W, H) * 0.45, 160, 2000)),
    hy = Math.round(U.clamp(Math.min(W, H) * 0.15, 60, 400));
  for (let pass = 0; pass < 2; pass++) {
    const x0 = Math.max(0, cx - hx),
      y0 = Math.max(0, cy - hy),
      x1 = Math.min(W, cx + hx),
      y1 = Math.min(H, cy + hy);
    const d = ctx.getImageData(x0, y0, x1 - x0, y1 - y0).data;
    // try a few neighborhood sizes and both "which color is the text" choices;
    // keep the answer that looks most like a row of letters (a letter's hole is just 1 shape)
    let found = null;
    for (const r of [r0, r0 * 2, r0 * 3.5]) {
      for (const flip of [false, true]) {
        const f = detectOnce(d, x0, y0, x1 - x0, y1 - y0, cx, cy, Math.round(r), flip);
        if (f && (!found || f.n > found.n || (f.n === found.n && f.area > found.area))) found = f;
      }
      if (found && found.n >= 2) break;
    }
    if (!found) return null;
    // ran into the edge of the search area: look again with a wider area
    const hitEdge = (found.x0 <= x0 + 1 && x0 > 0) || (found.x1 >= x1 - 1 && x1 < W);
    if (!hitEdge || pass === 1) return found;
    hx *= 2.2;
  }
  return null;
};

function detectOnce(d, x0, y0, ww, wh, cx, cy, r0, flip) {
  // two colors near the click (k-means, k=2)
  const px = [];
  for (let y = Math.max(0, cy - r0 - y0); y < Math.min(wh, cy + r0 - y0); y++)
    for (let x = Math.max(0, cx - r0 - x0); x < Math.min(ww, cx + r0 - x0); x++) {
      const i = (y * ww + x) * 4;
      px.push([d[i], d[i + 1], d[i + 2]]);
    }
  if (px.length < 20) return null;
  const lum = (c) => U.lum(c[0], c[1], c[2]);
  let A = px.reduce((a, c) => (lum(c) < lum(a) ? c : a)),
    B = px.reduce((a, c) => (lum(c) > lum(a) ? c : a));
  let na = 0,
    nb = 0;
  for (let it = 0; it < 10; it++) {
    const sa = [0, 0, 0],
      sb = [0, 0, 0];
    na = 0;
    nb = 0;
    for (const c of px) {
      const da = (c[0] - A[0]) ** 2 + (c[1] - A[1]) ** 2 + (c[2] - A[2]) ** 2,
        db = (c[0] - B[0]) ** 2 + (c[1] - B[1]) ** 2 + (c[2] - B[2]) ** 2;
      if (da < db) {
        sa[0] += c[0];
        sa[1] += c[1];
        sa[2] += c[2];
        na++;
      } else {
        sb[0] += c[0];
        sb[1] += c[1];
        sb[2] += c[2];
        nb++;
      }
    }
    if (na) A = sa.map((v) => v / na);
    if (nb) B = sb.map((v) => v / nb);
  }
  if (Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]) < 45 || !na || !nb) return null;
  let [tc, bg] = na < nb ? [A, B] : [B, A]; // letters are usually the smaller group
  if (flip) [tc, bg] = [bg, tc];
  const v = [tc[0] - bg[0], tc[1] - bg[1], tc[2] - bg[2]],
    vv = v[0] ** 2 + v[1] ** 2 + v[2] ** 2,
    vl = Math.sqrt(vv);
  const ink = new Uint8Array(ww * wh);
  for (let i = 0; i < ww * wh; i++) {
    const p0 = d[i * 4] - bg[0],
      p1 = d[i * 4 + 1] - bg[1],
      p2 = d[i * 4 + 2] - bg[2];
    const a = (p0 * v[0] + p1 * v[1] + p2 * v[2]) / vv;
    if (a <= 0.5) continue;
    // must be the letters' color, not just "different from the background"
    const e = Math.hypot(p0 - a * v[0], p1 - a * v[1], p2 - a * v[2]);
    if (e < Math.max(30, vl * 0.5) * Math.max(1, a * 0.8)) ink[i] = 1;
  }
  // label shapes
  const lab = new Int32Array(ww * wh),
    comps = [];
  for (let s = 0; s < ww * wh; s++) {
    if (!ink[s] || lab[s]) continue;
    const c = { x0: ww, y0: wh, x1: 0, y1: 0, area: 0 };
    const st = [s];
    lab[s] = comps.length + 1;
    while (st.length) {
      const i = st.pop(),
        x = i % ww,
        y = (i / ww) | 0;
      c.area++;
      if (x < c.x0) c.x0 = x;
      if (x > c.x1) c.x1 = x;
      if (y < c.y0) c.y0 = y;
      if (y > c.y1) c.y1 = y;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx,
            ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= ww || ny >= wh) continue;
          const j = ny * ww + nx;
          if (ink[j] && !lab[j]) {
            lab[j] = lab[s];
            st.push(j);
          }
        }
    }
    comps.push(c);
  }
  // frames, borders, big blobs and specks are not letters
  const big = (c) => {
    const bw = c.x1 - c.x0 + 1,
      bh = c.y1 - c.y0 + 1;
    if (bw > ww * 0.8 || bh > wh * 0.8 || c.area < 4) return true;
    if (bh > r0 * 8) return true; // far taller than the area clicked: a panel/sheet, not a letter
    return c.area / (bw * bh) < (Math.max(bw, bh) > r0 * 8 ? 0.25 : 0.06) && Math.max(bw, bh) > r0 * 4; // outlines, frames
  };
  const lx = cx - x0,
    ly = cy - y0;
  // shapes that actually have pixels near the click, and how close
  const near = new Map();
  for (let y = Math.max(0, ly - r0); y < Math.min(wh, ly + r0); y++)
    for (let x = Math.max(0, lx - r0); x < Math.min(ww, lx + r0); x++) {
      const id = lab[y * ww + x];
      if (!id) continue;
      const dd = Math.hypot(x - lx, y - ly);
      if (!near.has(id) || dd < near.get(id)) near.set(id, dd);
    }
  const seeds = [...near.keys()].map((id) => comps[id - 1]).filter((c) => !big(c));
  if (!seeds.length) return null;
  const dist = (c) => near.get(comps.indexOf(c) + 1);
  // start from a real letter near the click (not a speck)
  const maxS = Math.max(...seeds.map((c) => c.area));
  const seed = seeds.filter((c) => c.area >= maxS * 0.3).sort((a, b) => dist(a) - dist(b))[0];
  if (seed.y1 - seed.y0 < 4) return null;
  const group = [seed];
  // band = the letters' line (only letter-sized shapes change it); box = everything picked
  let band = { x0: seed.x0, y0: seed.y0, x1: seed.x1, y1: seed.y1 };
  let box = { ...band };
  let grew = true;
  while (grew) {
    grew = false;
    const gh = band.y1 - band.y0 + 1;
    for (const c of comps) {
      if (group.includes(c) || big(c)) continue;
      const ch = c.y1 - c.y0 + 1;
      const overlap = Math.min(band.y1, c.y1) - Math.max(band.y0, c.y0) + 1;
      const gap = Math.max(c.x0 - box.x1, box.x0 - c.x1, 0);
      const small = ch < gh * 0.35;
      if (small) {
        // dots, accents, punctuation: right next to / over the letters, inside the line
        if (gap > gh * 0.15 || c.y0 < band.y0 - gh * 0.45 || c.y1 > band.y1 + gh * 0.35) continue;
      } else {
        if (overlap < Math.min(gh, ch) * 0.6) continue; // same line
        if (ch > gh * 1.9 || ch < gh * 0.45) continue; // letter-sized
        if (gap > gh * 0.42) continue; // letter gap, not the gap to the next word
      }
      group.push(c);
      box = {
        x0: Math.min(box.x0, c.x0),
        y0: Math.min(box.y0, c.y0),
        x1: Math.max(box.x1, c.x1),
        y1: Math.max(box.y1, c.y1),
      };
      if (!small)
        band = {
          x0: Math.min(band.x0, c.x0),
          y0: Math.min(band.y0, c.y0),
          x1: Math.max(band.x1, c.x1),
          y1: Math.max(band.y1, c.y1),
        };
      grew = true;
    }
  }
  const sh = seed.y1 - seed.y0 + 1,
    bh = band.y1 - band.y0 + 1;
  if (bh < 5 || bh > sh * 2.6 || box.y1 - box.y0 + 1 > bh * 2.2) return null; // not a line of letters
  const letters = group.filter((c) => c.y1 - c.y0 + 1 >= bh * 0.35).length;
  return {
    x0: box.x0 + x0,
    y0: box.y0 + y0,
    x1: box.x1 + x0 + 1,
    y1: box.y1 + y0 + 1,
    n: letters,
    area: group.reduce((s, c) => s + c.area, 0),
    band: { x0: band.x0 + x0, y0: band.y0 + y0, x1: band.x1 + x0 + 1, y1: band.y1 + y0 + 1 },
  };
}

// box (doc coords) -> selection with breathing room for the background
PageText.padBox = function (b) {
  const h = b.y1 - b.y0,
    pad = Math.max(5, h * 0.3);
  const bx0 = Math.max(0, Math.floor(b.x0 - pad)),
    by0 = Math.max(0, Math.floor(b.y0 - pad));
  const bx1 = Math.min(Doc.w, Math.ceil(b.x1 + pad)),
    by1 = Math.min(Doc.h, Math.ceil(b.y1 + pad));
  return { x: bx0, y: by0, w: bx1 - bx0, h: by1 - by0 };
};

// selection box for some words: their union plus breathing room for the background
PageText.boxFor = function (words) {
  const x0 = Math.min(...words.map((w) => w.box.x0)),
    y0 = Math.min(...words.map((w) => w.box.y0));
  const x1 = Math.max(...words.map((w) => w.box.x1)),
    y1 = Math.max(...words.map((w) => w.box.y1));
  const h = Math.max(...words.map((w) => w.box.y1 - w.box.y0));
  const pad = Math.max(5, h * 0.3);
  const bx0 = Math.max(0, Math.floor(x0 - pad)),
    by0 = Math.max(0, Math.floor(y0 - pad));
  const bx1 = Math.min(Doc.w, Math.ceil(x1 + pad)),
    by1 = Math.min(Doc.h, Math.ceil(y1 + pad));
  return { x: bx0, y: by0, w: bx1 - bx0, h: by1 - by0 };
};
