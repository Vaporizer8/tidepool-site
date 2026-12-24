// Old news: a small music engraver. Turns a movement into SVG sheet music for a given width.
// One unit is a staff space. Only what this score needs: 6/8, one or two voices a staff, beams, ties, dots, words.
(function (root) {
  'use strict';
  const CLEF = { g: { top: 38, glyph: 'gclef', y: 3, key: { 4: 0, 1: 1 } }, f: { top: 26, glyph: 'fclef', y: 1 } };
  const FLATS = { g: [34, 37], f: [20, 23] }; // B flat, E flat: the steps they are printed on
  const mod7 = s => ((s % 7) + 7) % 7;
  const keyAlt = (key, step) => (key <= -1 && mod7(step) === 6) || (key <= -2 && mod7(step) === 2) ? -1 : 0;
  const n2 = v => (Math.round(v * 100) / 100).toString();

  function engrave(m, G, width, scale) {
    const W = width / scale, bars = m.staves[0].parts[0].bars.map((b, i) => ({ i, start: b.start, len: b.len }));
    const glyph = (k, x, y, s = 1, c = '') => `<path${c} transform="translate(${n2(x)} ${n2(y)}) scale(${n2(s * 4) / 1000})" d="${G[k][0]}"/>`;
    const spaceFor = d => 1.95 + 1.25 * Math.log2(d / 0.5);

    // words belong to notes
    m.staves.forEach(st => st.parts.forEach(p => {
      const words = p[3] && p[3].lyr ? p[3].lyr.split(' ') : null; let k = 0, tied = false;
      p.bars.forEach(b => b.notes.forEach(n => { n.word = words && n.ps.length && !tied ? (words[k++] || '') : ''; if (n.word === '_') n.word = ''; tied = n.tie; }));
    }));

    // which accidentals to print
    m.staves.forEach(st => bars.forEach((b, bi) => {
      const seen = {}, list = [];
      st.parts.forEach((p, pi) => p.bars[bi].notes.forEach((n, ni) => { const prev = ni ? p.bars[bi].notes[ni - 1] : bi ? p.bars[bi - 1].notes.slice(-1)[0] : null; list.push({ n, cont: prev && prev.tie }); }));
      list.sort((x, y) => x.n.t - y.n.t).forEach(({ n, cont }) => { n.acc = n.ps.map(q => {
        const now = seen[q.step] !== undefined ? seen[q.step] : keyAlt(m.key, q.step); if (cont) return null;
        seen[q.step] = q.alt; return q.alt === now ? null : q.alt < 0 ? 'flat' : q.alt > 0 ? 'sharp' : 'natural'; }); });
    }));

    // horizontal: every moment something starts gets a column
    bars.forEach((b, bi) => {
      const ts = new Set(); const acc = {}, words = {};
      m.staves.forEach(st => st.parts.forEach(p => p.bars[bi].notes.forEach(n => {
        if (!n.ps.length && p[3] && p[3].hideRests) return;
        ts.add(n.t); if (n.acc && n.acc.some(Boolean)) acc[n.t] = 1; if (n.word) words[n.t] = Math.max(words[n.t] || 0, n.word.length * 0.98 + 0.7);
      })));
      const cols = [...ts].sort((x, y) => x - y); let x = Math.max(1.5, (words[b.start] || 0) / 2 + 0.3); b.cols = [];
      cols.forEach((t, i) => { if (acc[t]) x += 1.0; b.cols.push([t, x]);
        const next = i + 1 < cols.length ? cols[i + 1] : b.start + b.len; x += Math.max(spaceFor(next - t), words[t] || 0); });
      b.w = x + 0.2;
    });

    // break into systems so that the lines come out evenly full
    const head = first => 4 + Math.abs(m.key) * 1.05 + (first ? 2.4 : 0.4);
    const best = [{ c: 0, from: -1 }];
    for (let j = 1; j <= bars.length; j++) { best[j] = { c: Infinity, from: 0 };
      for (let i = j - 1; i >= 0; i--) {
        let w = 0; for (let k = i; k < j; k++) w += bars[k].w; const room = W - 1 - head(i === 0);
        if (w > room && j - i > 1) break;
        const fill = w / room, c = best[i].c + (j === bars.length ? (fill < 0.45 ? 0.6 : 0) : Math.pow(1 - fill, 2) * 4) + 0.15;
        if (c < best[j].c) best[j] = { c, from: i };
      } }
    const cuts = []; for (let j = bars.length; j > 0; j = best[j].from) cuts.unshift([best[j].from, j]);

    let y0 = 0.5, svg = ''; const systems = [], heads = new Map();
    cuts.forEach(([a, z], si) => {
      const mine = bars.slice(a, z), hw = head(si === 0), sum = mine.reduce((s, b) => s + b.w, 0);
      const room = W - 1 - hw, k = Math.min(room / sum, z === bars.length ? 1.45 : 9);
      let x = 0.5 + hw; mine.forEach(b => { b.x = x; b.k = k; x += b.w * k; }); const right = x;
      const X = (b, t) => { const c = b.cols.find(c => Math.abs(c[0] - t) < 1e-6); return b.x + (c ? c[1] : 1.5) * k; };

      // how far notes reach above and below each staff, then stack the staves
      const tops = []; let y = y0;
      m.staves.forEach((st, sti) => {
        let hi = 0, lo = 4, words = false;
        st.parts.forEach((p, pi) => mine.forEach(b => p.bars[b.i].notes.forEach(n => { if (n.word) words = true; n.ps.forEach(q => { const yy = (CLEF[st.clef].top - q.step) / 2; hi = Math.min(hi, yy - (st.parts.length > 1 && pi === 0 ? 3.2 : 1.5)); lo = Math.max(lo, yy + (st.parts.length > 1 && pi > 0 ? 3.2 : 1.5)); }); })));
        y += Math.max(sti ? 2 : 1.6, 0.6 - hi); tops.push(y); st.wordY = y + lo + 2; y += lo + (words ? 3 : 0.8);
      });
      const bottom = tops[tops.length - 1] + 4;
      let s = '';
      m.staves.forEach((st, sti) => {
        const T = tops[sti], C = CLEF[st.clef];
        for (let l = 0; l < 5; l++) s += `<path class="ln" d="M.5 ${n2(T + l)}H${n2(right)}"/>`;
        s += glyph(C.glyph, 1, T + C.y);
        FLATS[st.clef].slice(0, -m.key || 0).forEach((stp, i) => { s += glyph('flat', 4.1 + i * 1.05, T + (C.top - stp) / 2); });
        if (si === 0) { const tx = 4.3 + Math.abs(m.key) * 1.05; s += glyph('t6', tx, T + 1) + glyph('t8', tx, T + 3); }
      });
      s += `<path class="bl" d="M.5 ${n2(tops[0])}V${n2(bottom)}"/>`;
      if (a > 0) s += `<text class="no" x=".5" y="${n2(tops[0] - 1)}">${a}</text>`;
      mine.forEach(b => { const xr = b.x + b.w * k;
        if (b.i === bars.length - 1) s += `<path class="bl" d="M${n2(xr - 0.8)} ${n2(tops[0])}V${n2(bottom)}"/><path class="thick" d="M${n2(xr - 0.25)} ${n2(tops[0])}V${n2(bottom)}"/>`;
        else s += `<path class="bl" d="M${n2(xr)} ${n2(tops[0])}V${n2(bottom)}"/>`; });

      m.staves.forEach((st, sti) => {
        const T = tops[sti], top = CLEF[st.clef].top, Y = stp => T + (top - stp) / 2, multi = st.parts.filter(p => !(p[3] && p[3].hideRests)).length > 1;
        st.parts.forEach((p, pi) => mine.forEach(b => {
          const o = p[3] || {}, ns = p.bars[b.i].notes, cls = o.role ? ' ' + o.role : '';
          const others = st.parts.filter(q => q !== p).flatMap(q => q.bars[b.i].notes).filter(n => n.ps.length);
          // rests
          if (ns.every(n => !n.ps.length)) {
            const silent = !others.length && pi === 0;
            if (silent) s += b.len < 6 ? glyph('rest8', b.x + b.w * k * 0.5 - 0.4, T + 2) : glyph('rest1', b.x + b.w * k / 2 - 0.5, T + 1);
            return;
          }
          ns.filter(n => !n.ps.length).forEach(n => {
            if (o.hideRests) return;
            if (multi && (pi > 0 || others.some(q => q.t < n.t + n.dur && q.t + q.dur > n.t))) return;
            const kind = n.dur >= 6 ? 'rest1' : n.dur >= 4 ? 'rest2' : n.dur >= 2 ? 'rest4' : n.dur >= 1 ? 'rest8' : 'rest16', rx = X(b, n.t);
            s += glyph(kind, rx - 0.5, T + 2); if (n.dur === 3 || n.dur === 1.5) s += `<circle cx="${n2(rx + 1)}" cy="${n2(T + 1.5)}" r=".22"/>`;
          });
          // beams: runs of short notes inside each half bar
          const groups = []; let g = null;
          ns.forEach(n => { const half = Math.floor((n.t - b.start + 6 - b.len + 1e-6) / 3); n.half = half;
            if (n.ps.length && n.dur < 2) { if (!g || g[0].half !== half) groups.push(g = []); g.push(n); } else { g = null; if (n.ps.length) groups.push([n]); } });
          const soloNow = !others.length;
          groups.forEach(gr => {
            const ys = gr.flatMap(n => n.ps.map(q => (top - q.step) / 2)), mid = (Math.max(...ys) + Math.min(...ys)) / 2;
            const up = multi && !soloNow ? pi === 0 : mid >= 2.01 || (mid > 1.99 && gr.length > 1);
            const info = gr.map(n => {
              let hx = X(b, n.t) - 0.59; const st1 = n.ps.map(q => q.step);
              if (multi && !up) { const o2 = others.filter(q => Math.abs(q.t - n.t) < 1e-6).flatMap(q => q.ps.map(r => [r.step, q.dur])); if (o2.some(([r, d]) => st1.some(v => Math.abs(v - r) === 1 || (v === r && (d >= 4) !== (n.dur >= 4))))) hx += st1.some(v => o2.some(([r]) => r - v === -1)) ? 1.25 : -1.18; }
              const yy = n.ps.map(q => Y(q.step)); return { n, hx, sx: up ? hx + 1.1 : hx + 0.08, hi: Math.min(...yy), lo: Math.max(...yy) };
            });
            const beamed = gr.length > 1; let line = null;
            if (beamed) {
              const f = info[0], l = info[info.length - 1], ref = i => up ? i.hi : i.lo, dir = up ? -1 : 1;
              const sl = Math.max(-0.16, Math.min(0.16, (ref(l) - ref(f)) / (l.sx - f.sx) * 0.55)); let c = -Infinity;
              info.forEach(i => { c = Math.max(c, dir * (ref(i) + dir * 2.9 - sl * (i.sx - f.sx))); }); line = xx => dir * c + sl * (xx - f.sx);
            }
            info.forEach(i => {
              const n = i.n, kind = n.dur >= 4 ? 'half' : 'black'; let q = `<g class="n${cls}" data-i="${n.id}">`;
              n.ps.forEach((r, ri) => { const yy = Y(r.step), rel = (top - r.step) / 2;
                q += `<circle class="halo" cx="${n2(i.hx + 0.59)}" cy="${n2(yy)}" r="1.25"/>` + glyph(kind, i.hx, yy);
                for (let l = -1; l >= Math.ceil(rel - 0.01); l--) q += `<path class="lg" d="M${n2(i.hx - 0.4)} ${n2(T + l)}h1.98"/>`;
                for (let l = 5; l <= Math.floor(rel + 0.01); l++) q += `<path class="lg" d="M${n2(i.hx - 0.4)} ${n2(T + l)}h1.98"/>`;
                if (n.acc[ri]) q += glyph(n.acc[ri], i.hx - 1.25, yy);
                if ([1.5, 3, 6].includes(n.dur)) q += `<circle cx="${n2(i.hx + 1.75)}" cy="${n2(yy - (Number.isInteger(rel) ? (multi && !up ? -0.5 : 0.5) : 0))}" r=".22"/>`;
              });
              let end = up ? Math.min(i.hi - 3.4, T + 2) : Math.max(i.lo + 3.4, T + 2); if (multi && !soloNow) end = up ? i.hi - 3.1 : i.lo + 3.1; if (beamed) end = line(i.sx);
              q += `<path class="st" d="M${n2(i.sx)} ${n2(up ? i.lo - 0.15 : i.hi + 0.15)}V${n2(end)}"/>`;
              if (!beamed && n.dur < 2) q += glyph((n.dur < 1 ? 'flag16' : 'flag8') + (up ? 'u' : 'd'), i.sx - 0.05, end);
              if (n.word) q += `<text class="ly" x="${n2(i.hx + 0.59)}" y="${n2(st.wordY)}">${n.word}</text>`;
              s += q + '</g>'; heads.set(n.id, { x: i.hx + 0.59, ys: n.ps.map(r => Y(r.step)), up, si, right, low: multi && pi > 0 });
            });
            if (beamed) {
              const bar = (x1, x2, lv) => { const dy = (up ? 1 : -1) * lv * 0.75, th = up ? 0.5 : -0.5; return `<path class="bm${cls}" d="M${n2(x1)} ${n2(line(x1) + dy)}L${n2(x2)} ${n2(line(x2) + dy)}v${th}L${n2(x1)} ${n2(line(x1) + dy + th)}z"/>`; };
              s += bar(info[0].sx - 0.06, info[info.length - 1].sx + 0.06, 0);
              for (let i = 0; i < info.length; i++) if (info[i].n.dur === 0.5) { let j = i; while (j + 1 < info.length && info[j + 1].n.dur === 0.5) j++;
                if (j > i) s += bar(info[i].sx, info[j].sx, 1); else s += i ? bar(info[i].sx - 1.1, info[i].sx, 1) : bar(info[i].sx, info[i].sx + 1.1, 1); i = j; }
            }
          });
        }));
      });
      const pts = []; mine.forEach(b => b.cols.forEach(c => pts.push([c[0], b.x + c[1] * k]))); pts.push([mine[mine.length - 1].start + mine[mine.length - 1].len, right]);
      systems.push({ y: tops[0] - 1.6, h: bottom - tops[0] + 3.2, from: mine[0].start, to: pts[pts.length - 1][0], pts, right, cy: y0 }); svg += s; y0 = y + 1.4;
    });
    // ties, once every head has a place
    m.staves.forEach(st => st.parts.forEach(p => { const flat = p.bars.flatMap(b => b.notes); flat.forEach((n, i) => { if (!n.tie || !n.ps.length || !flat[i + 1]) return;
      const A = heads.get(n.id), B = heads.get(flat[i + 1].id), c = p[3] && p[3].role ? ' ' + p[3].role : '';
      const arc = (x1, x2, y, d) => `<path class="tie${c}" d="M${n2(x1)} ${n2(y)}Q${n2((x1 + x2) / 2)} ${n2(y + d * 1.3)} ${n2(x2)} ${n2(y)}Q${n2((x1 + x2) / 2)} ${n2(y + d * 1)} ${n2(x1)} ${n2(y)}z"/>`;
      A.ys.forEach((y, j) => { const d = A.ys.length > 1 ? (j ? -1 : 1) : A.up || A.low ? 1 : -1;
        if (A.si === B.si) svg += arc(A.x + 0.7, B.x - 0.7, y + d * 0.65, d); else svg += arc(A.x + 0.7, A.right - 0.2, y + d * 0.65, d) + arc(B.x - 2.4, B.x - 0.7, B.ys[j] + d * 0.65, d); }); }); }));
    return { svg: `<svg viewBox="0 0 ${n2(W)} ${n2(y0)}" width="${n2(width)}" height="${n2(y0 * scale)}" role="img" aria-label="Sheet music: ${m.name}">${svg}<path class="ph" d="M0 0V0"/></svg>`, systems, height: y0 * scale, scale };
  }
  const api = { engrave };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CAROL_ENGRAVE = api;
})(this);
