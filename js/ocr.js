// SwapShop - reading text with Tesseract.js (loaded from a CDN on first use)
'use strict';

const OCR = { worker: null, loading: null };
OCR.load = function () {
  if (OCR.loading) return OCR.loading;
  OCR.loading = (async () => {
    if (!window.Tesseract) {
      await new Promise((res, rej) => {
        const s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
        s.onload = res;
        s.onerror = rej;
        document.head.appendChild(s);
      });
    }
    OCR.worker = await Tesseract.createWorker('eng', 1);
    return OCR.worker;
  })();
  OCR.loading.catch(() => {
    OCR.loading = null;
  });
  return OCR.loading;
};
// Reads the text at a few sizes and keeps the answer the reader is most sure of overall
// (Tesseract's answer changes with letter size, e.g. "48" vs "43").
OCR.readAnalysis = async function (A) {
  const w = await Promise.race([
    OCR.load(),
    new Promise((_, rej) => setTimeout(() => rej(new Error('ocr timeout')), 45000)),
  ]);
  await w.setParameters({ tessedit_pageseg_mode: A.bands.length > 1 ? '6' : '7', preserve_interword_spaces: '1' });
  const votes = new Map();
  for (const target of [34, 46, 58]) {
    const r = await OCR.readOnce(A, w, target);
    if (!r.text) continue;
    const v = votes.get(r.text) || { r, score: 0 };
    v.score += Math.max(1, r.confidence || 0);
    if ((r.confidence || 0) > (v.r.confidence || 0)) v.r = r;
    votes.set(r.text, v);
  }
  let best = null;
  for (const v of votes.values()) if (!best || v.score > best.score) best = v;
  return best ? best.r : { lines: [], text: '', confidence: 0 };
};
OCR.readOnce = async function (A, w, target) {
  const bh = U.median(A.bands.map((b) => b.y1 - b.y0));
  const sc = U.clamp(target / Math.max(4, bh), 0.3, 5);
  const pad = 24;
  const cw = Math.round(A.dw * sc) + pad * 2,
    ch = Math.round(A.dh * sc) + pad * 2;
  const small = U.makeCanvas(A.dw, A.dh),
    sctx = U.ctx(small);
  const id = sctx.createImageData(A.dw, A.dh);
  for (let i = 0; i < A.dw * A.dh; i++) {
    const g = 255 - Math.round(U.smoothstep(0.2, 0.8, A.D[i]) * 255);
    id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = g;
    id.data[i * 4 + 3] = 255;
  }
  sctx.putImageData(id, 0, 0);
  const c = U.makeCanvas(cw, ch),
    ctx = U.ctx(c);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, cw, ch);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(small, pad, pad, cw - pad * 2, ch - pad * 2);
  const { data } = await w.recognize(c);
  const clean = (s) => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+$/g, '').replace(/^\s+/g, '');
  let lines = (data.lines || []).map((l) => clean(l.text)).filter(Boolean);
  if (!lines.length)
    lines = clean(data.text || '')
      .split('\n')
      .map(clean)
      .filter(Boolean);
  // word boxes back in region pixel coords (OCR canvas -> deskewed -> photo)
  const kx = (cw - pad * 2) / A.dw,
    ky = (ch - pad * 2) / A.dh;
  const boxes = [];
  for (const wd of data.words || []) {
    if (!wd.bbox || !clean(wd.text || '')) continue;
    const { x0, y0, x1, y1 } = wd.bbox;
    const pts = [
      [x0, y0],
      [x1, y0],
      [x1, y1],
      [x0, y1],
    ].map(([x, y]) => A.dToDoc((x - pad) / kx, (y - pad) / ky));
    const xs = pts.map((p) => p[0] - A.region.x),
      ys = pts.map((p) => p[1] - A.region.y);
    boxes.push({ x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) });
  }
  return { lines, text: lines.join('\n'), confidence: data.confidence, boxes };
};
