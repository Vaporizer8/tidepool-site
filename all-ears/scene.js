// scene.js: draws the circle from above. One metre is `ppm` pixels, so spreading out is a real zoom; people have a smallest size.
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;
  const mix = (a, b, k) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const x = p(a), y = p(b); return 'rgb(' + x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(',') + ')'; };
  class Scene {
    constructor(cv, players) { this.cv = cv; this.g = cv.getContext('2d'); this.players = players; this.rings = []; this.ground = document.createElement('canvas'); this.key = ''; this.level = .15; this.calm = matchMedia('(prefers-reduced-motion:reduce)').matches; this.glow = this.sprite(); }
    sprite() { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,196,112,.9)'); r.addColorStop(.3, 'rgba(255,140,50,.62)'); r.addColorStop(.65, 'rgba(214,66,22,.2)'); r.addColorStop(1, 'rgba(160,30,10,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return c; }
    size() { const r = this.cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d)); if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; } this.d = d; this.w = w; this.h = h; this.R = Math.min(w, h) * .365; }
    ppm(across) { return this.R / (across / 2); }
    bodyScale(across) { return Math.max(this.R * .145, Math.min(this.R * .4, this.ppm(across) * 1.15)); }
    seat(i, seats) { const a = Math.PI / 2 + i * TAU / seats; return { x: this.w / 2 + this.R * Math.cos(a), y: this.h / 2 + this.R * Math.sin(a), a }; }
    paintGround(across) {
      const key = this.w + ',' + this.h + ',' + across.toFixed(2); if (key === this.key) return; this.key = key;
      const c = this.ground; c.width = this.w; c.height = this.h; const g = c.getContext('2d'), p = this.ppm(across), cx = this.w / 2, cy = this.h / 2;
      g.fillStyle = '#1b1a2a'; g.fillRect(0, 0, this.w, this.h);
      let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
      // grass tufts at fixed places in the world, in rings of coarser and coarser patches so any zoom has some
      for (const cell of [.35, 1.4, 5.6]) { const px = cell * p; if (px < this.w * .018 || px > this.w * .35) continue;
        for (let k = 0; k < 900; k++) { const u = (rnd() - .5) * 46 * cell, v = (rnd() - .5) * 46 * cell, x = cx + u * p, y = cy + v * p; const t = rnd(); if (x < 0 || y < 0 || x > this.w || y > this.h) continue; g.strokeStyle = t < .5 ? 'rgba(86,96,84,.34)' : 'rgba(12,12,24,.4)'; g.lineWidth = Math.max(1, this.d * .9); const l = this.d * (3 + 5 * rnd()); g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - .5) * l, y - l); g.stroke(); } }
      // a ring of trees 34 m out, seen only when the circle is wide
      if (across > 22) for (let k = 0; k < 70; k++) { const a = rnd() * TAU, r = 35 + rnd() * 26, z = (1.6 + rnd() * 2) * p, x = cx + Math.cos(a) * r * p, y = cy + Math.sin(a) * r * p; for (const [q, col] of [[1, '#10131d'], [.72, '#18212a'], [.4, '#22303a']]) { g.fillStyle = col; g.beginPath(); for (let j = 0; j <= 14; j++) { const b = j / 14 * TAU, m = z * q * (j % 2 ? .78 : 1.05); g.lineTo(x + Math.cos(b + k) * m, y + Math.sin(b + k) * m); } g.fill(); } }
    }
    ring(t, i, v) { this.rings.push({ t, i, v }); if (this.rings.length > 90) this.rings.shift(); }
    // s: {now, across, seats, n, perBeat, agree, live, me:{hit,edge}, p:[{on, at, deaf, rest, hits, lastHit, v, picked}]}
    draw(s) {
      this.size(); const g = this.g, { w, h, R, d } = this, cx = w / 2, cy = h / 2, p = this.ppm(s.across), B = this.bodyScale(s.across);
      this.paintGround(s.across); g.drawImage(this.ground, 0, 0);
      this.level += ((s.live ? .22 + .78 * s.agree : .16) - this.level) * .03;
      const T = this.calm ? 0 : s.now, fl = 1 + .05 * Math.sin(T * 9.1) + .04 * Math.sin(T * 14.7 + 1), L = this.level * fl;
      let gr = g.createRadialGradient(cx, cy, 0, cx, cy, R * (1.05 + .5 * L)); gr.addColorStop(0, `rgba(255,150,70,${.5 * Math.min(1, .35 + L)})`); gr.addColorStop(.45, `rgba(190,90,50,${.3 * Math.min(1, .3 + L)})`); gr.addColorStop(1, 'rgba(90,40,60,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      // shadows, long and pointing away from the fire
      const seats = s.p.map((q, i) => this.seat(i + 1, s.seats)), me = this.seat(0, s.seats);
      const shade = (o, wide) => { const len = B * (1.6 + .35 * Math.sin(T * 7 + o.x)) * (.55 + .5 * L); g.save(); g.translate(o.x, o.y); g.rotate(o.a); const q = g.createLinearGradient(0, 0, len, 0); q.addColorStop(0, `rgba(8,6,18,${.62 * Math.min(1, .4 + L)})`); q.addColorStop(1, 'rgba(8,6,18,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(0, -wide); g.lineTo(len, -wide * 1.7); g.lineTo(len, wide * 1.7); g.lineTo(0, wide); g.fill(); g.restore(); };
      seats.forEach((o, i) => { if (s.p[i].on) shade(o, B * .27); }); 
      // sound on the grass, at the speed of sound
      g.lineWidth = 1.5 * d;
      this.rings = this.rings.filter(r => (s.now - r.t) * 343 * p < w * 1.2);
      if (s.across >= 9) for (const r of this.rings) { const q = (s.now - r.t) * 343 * p; if (q < 0) continue; const o = r.i < 0 ? me : seats[r.i], a = .85 * r.v * Math.max(0, 1 - q / (w * 1.1)) * Math.min(1, (s.across - 9) / 8); g.strokeStyle = r.i < 0 ? '#ffe3b8' : this.players[r.i].shawl; g.globalAlpha = a; g.beginPath(); g.arc(o.x, o.y, q, 0, TAU); g.stroke(); } g.globalAlpha = 1;
      this.fire(cx, cy, R, L, T);
      // pebbles: one per step of the bar
      const pr = R * .37;
      for (let k = 0; k < s.n; k++) { const a = -Math.PI / 2 + k / s.n * TAU, one = k === 0, beat = k % s.perBeat === 0, z = R * (one ? .037 : beat ? .025 : .016); g.fillStyle = one ? '#f6e7cf' : beat ? '#a58d82' : '#6f5f63'; g.beginPath(); g.ellipse(cx + Math.cos(a) * pr, cy + Math.sin(a) * pr, z * 1.15, z, a, 0, TAU); g.fill(); }
      // beads: where each drummer thinks we are
      const on = s.p.filter(q => q.on && !q.rest);
      s.p.forEach((q, i) => { if (!q.on || q.rest) return; const br = pr + R * .075, v = q.at / s.n * TAU - Math.PI / 2;
        g.strokeStyle = this.players[i].shawl; g.lineCap = 'round'; g.lineWidth = R * .03; g.globalAlpha = .3; g.beginPath(); g.arc(cx, cy, br, v - .17, v); g.stroke(); g.globalAlpha = 1;
        g.fillStyle = this.players[i].shawl; g.beginPath(); g.arc(cx + Math.cos(v) * br, cy + Math.sin(v) * br, R * .027, 0, TAU); g.fill(); g.lineWidth = 1.5 * d; g.strokeStyle = '#1b1a2a'; g.stroke(); });
      seats.forEach((o, i) => this.person(o, B, this.players[i], s.p[i], s, L));
      this.mine(me, s, L);
      this.scaleBar(s.across, p);
    }
    fire(x, y, R, L, T) {
      const g = this.g; g.save(); g.translate(x, y); g.lineCap = 'round';
      for (let k = 0; k < 5; k++) { const a = k * TAU / 5 + .3; g.strokeStyle = k % 2 ? '#2b1a18' : '#3a231c'; g.lineWidth = R * .05; g.beginPath(); g.moveTo(Math.cos(a) * R * .05, Math.sin(a) * R * .05); g.lineTo(Math.cos(a) * R * .23, Math.sin(a) * R * .23); g.stroke(); }
      g.globalCompositeOperation = 'lighter';
      const q = R * (.2 + .34 * L); g.globalAlpha = .9; g.drawImage(this.glow, -q, -q, 2 * q, 2 * q);
      for (let k = 0; k < 16; k++) { const u = (T * (.55 + .07 * (k % 5)) + k * .377) % 1, a = k * 2.4 + Math.sin(T * 1.3 + k) * .5, r = R * (.03 + .2 * L * u), z = R * (.05 + .13 * L) * (1 - u) * 1.3; g.globalAlpha = .55 * Math.sin(Math.PI * Math.min(1, u + .12)); g.drawImage(this.glow, Math.cos(a) * r - z, Math.sin(a) * r - z, 2 * z, 2 * z); }
      g.restore(); g.globalAlpha = 1;
    }
    person(o, B, look, q, s, L) {
      const g = this.g, live = q.on && !q.rest; g.save(); g.translate(o.x, o.y); g.rotate(o.a + Math.PI); g.scale(B, B);
      const beat = live ? Math.cos(q.at / s.perBeat * TAU) : 0, sway = live ? Math.sin(q.at / s.perBeat * Math.PI) : 0;
      g.globalAlpha = q.on ? (q.rest ? .6 : 1) : .28;
      if (q.picked) { g.strokeStyle = '#ffd9a0'; g.lineWidth = .025; g.beginPath(); g.arc(.13, 0, .56, 0, TAU); g.stroke(); }
      const since = s.now - q.lastHit, k = live && since >= 0 ? Math.exp(-since / .085) * (q.v || .5) : 0, flash = live && since >= 0 ? Math.exp(-since / .16) * (q.v || .5) : 0;
      // what they play
      const drum = { deep: .27, mid: .215, hand: .165 }[look.voice], X = .44;
      if (drum) { g.fillStyle = '#4a2a1e'; g.beginPath(); g.arc(X, 0, drum, 0, TAU); g.fill(); g.fillStyle = mix('#d8b58c', '#fff3d6', flash); g.beginPath(); g.arc(X, 0, drum * .84, 0, TAU); g.fill(); g.strokeStyle = 'rgba(80,40,20,.35)'; g.lineWidth = .012; g.beginPath(); g.arc(X, 0, drum * .5, 0, TAU); g.stroke(); }
      // shawl and arms
      const alt = q.hits % 2 ? 1 : -1, lean = .02 * beat;
      const hand = side => { const act = side === alt ? k : 0; if (drum) return [X - drum * .15 - (1 - act) * .05, side * drum * (.55 + .5 * (1 - act))]; if (look.voice === 'clap') return [.36 + .02 * k, side * (.03 + .15 * (1 - k))]; if (look.voice === 'shaker') return [.34 + .05 * sway + (side > 0 ? .03 * k : 0), side * .15 + .07 * sway]; return [.36, side * (.05 + (side > 0 ? .13 * (1 - k) : 0))]; };
      g.lineCap = 'round'; g.lineWidth = .1; g.strokeStyle = mix(look.shawl, '#1b1a2a', .28);
      const hl = hand(-1), hr = hand(1); for (const [m, side] of [[hl, -1], [hr, 1]]) { g.beginPath(); g.moveTo(.02, side * .26); g.quadraticCurveTo(.2, side * .34, m[0] - .03, m[1]); g.stroke(); }
      g.fillStyle = look.shawl; g.beginPath(); g.ellipse(-.03 + lean, 0, .19, .34, 0, 0, TAU); g.fill();
      g.strokeStyle = mix(look.shawl, '#ffe0a8', .55); g.globalAlpha *= 1; g.lineWidth = .025; g.beginPath(); g.ellipse(-.03 + lean, 0, .165, .315, 0, -1.2, 1.2); g.stroke();
      g.strokeStyle = mix(look.shawl, '#1b1a2a', .35); g.lineWidth = .02; for (const u of [-.2, -.07, .07, .2]) { g.beginPath(); g.moveTo(-.19 + Math.abs(u) * .2 + lean, u); g.lineTo(-.12 + lean, u * .92); g.stroke(); }
      for (const m of [hl, hr]) { g.fillStyle = look.skin; g.beginPath(); g.arc(m[0], m[1], .052, 0, TAU); g.fill(); }
      if (look.voice === 'shaker') for (const m of [hl, hr]) { g.fillStyle = '#c8843a'; g.beginPath(); g.ellipse(m[0] + .07, m[1], .065, .045, 0, 0, TAU); g.fill(); }
      if (look.voice === 'bell') { g.fillStyle = mix('#c9a24a', '#fff6cf', flash); g.beginPath(); g.moveTo(.4, -.12); g.lineTo(.58, -.17); g.lineTo(.58, .03); g.lineTo(.4, -.02); g.fill(); g.strokeStyle = '#8a5a34'; g.lineWidth = .03; g.beginPath(); g.moveTo(hr[0], hr[1]); g.lineTo(hr[0] + .13, hr[1] - .05); g.stroke(); }
      if (look.voice === 'wood') { g.fillStyle = mix('#9a5f35', '#ffe0ac', flash); g.fillRect(.4, -.17, .1, .2); g.strokeStyle = '#e0bd8a'; g.lineWidth = .028; g.beginPath(); g.moveTo(hr[0], hr[1]); g.lineTo(hr[0] + .12, hr[1] - .06); g.stroke(); }
      if (look.voice === 'jingle') { g.strokeStyle = '#a8703c'; g.lineWidth = .035; g.beginPath(); g.arc(.46, -.04, .13, 0, TAU); g.stroke(); g.fillStyle = mix('#cfc9b8', '#ffffff', flash); for (let j = 0; j < 6; j++) { const a = j * TAU / 6 + .5 * k; g.beginPath(); g.arc(.46 + .13 * Math.cos(a), -.04 + .13 * Math.sin(a), .03, 0, TAU); g.fill(); } }
      // head, seen from above: hair, a nose towards the fire, and red muffs when the ears are covered
      const hx = .03 + lean * 2, hy = .025 * sway; g.fillStyle = look.skin; g.beginPath(); g.ellipse(hx + .125, hy, .035, .028, 0, 0, TAU); g.fill(); g.beginPath(); g.arc(hx + .01, hy, .128, 0, TAU); g.fill();
      for (const u of [-1, 1]) { g.beginPath(); g.ellipse(hx, hy + u * .13, .03, .025, 0, 0, TAU); g.fill(); }
      g.fillStyle = look.hair; g.beginPath(); g.arc(hx - .012, hy, .127, .62, TAU - .62); g.quadraticCurveTo(hx + .05, hy, hx - .012 + .127 * Math.cos(.62), hy + .127 * Math.sin(.62)); g.fill();
      if (q.deaf) { g.strokeStyle = '#f4efe6'; g.lineWidth = .035; g.beginPath(); g.moveTo(hx, hy - .13); g.lineTo(hx, hy + .13); g.stroke(); for (const u of [-1, 1]) { g.fillStyle = '#e23b2e'; g.beginPath(); g.ellipse(hx, hy + u * .155, .075, .05, 0, 0, TAU); g.fill(); g.strokeStyle = '#fff4e4'; g.lineWidth = .014; g.stroke(); } }
      g.restore();
    }
    mine(o, s, L) {
      const g = this.g, r = this.R * .235, since = s.now - s.me.hit, k = since >= 0 ? Math.exp(-since / .13) : 0; o.y -= this.R * .01; this.drumAt = { x: o.x / this.d, y: o.y / this.d, r: r / this.d };
      g.save(); g.translate(o.x, o.y); g.fillStyle = 'rgba(8,6,18,.5)'; g.beginPath(); g.arc(0, r * .14, r * 1.05, 0, TAU); g.fill();
      g.fillStyle = '#6b3520'; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
      for (let i = 0; i < 16; i++) { const a = i * TAU / 16; g.strokeStyle = '#e9c48f'; g.lineWidth = r * .045; g.beginPath(); g.moveTo(Math.cos(a) * r * .98, Math.sin(a) * r * .98); g.lineTo(Math.cos(a + .19) * r * .84, Math.sin(a + .19) * r * .84); g.lineTo(Math.cos(a + .39) * r * .98, Math.sin(a + .39) * r * .98); g.stroke(); }
      const z = r * .86 * (1 - .025 * k), f = g.createRadialGradient(0, -r * .5, 0, 0, 0, r); f.addColorStop(0, mix('#f3d9ae', '#fffbe8', k)); f.addColorStop(1, mix('#cf9f6c', '#ffe2ad', k)); g.fillStyle = f; g.beginPath(); g.arc(0, 0, z, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(110,56,28,.4)'; g.lineWidth = r * .02; g.beginPath(); g.arc(0, 0, r * .56, 0, TAU); g.stroke();
      if (k > .02 && !this.calm) { g.strokeStyle = `rgba(150,70,30,${.6 * k})`; g.lineWidth = r * .04; g.beginPath(); g.arc(0, 0, z * (s.me.edge ? .9 : 1 - k * .8), 0, TAU); g.stroke(); }
      if (!s.live) { const u = this.calm ? .5 : (s.now * .8) % 1; g.strokeStyle = `rgba(255,217,160,${.8 * (1 - u)})`; g.lineWidth = 3 * this.d; g.beginPath(); g.arc(0, 0, r * (1.02 + .3 * u), 0, TAU); g.stroke(); }
      g.restore();
    }
    scaleBar(across, p) {
      const g = this.g, d = this.d, m = [.5, 1, 2, 5, 10, 20].reduce((a, b) => b * p < this.w * .24 ? b : a, .5), x = 14 * d, y = 22 * d; g.strokeStyle = g.fillStyle = 'rgba(240,228,210,.8)'; g.lineWidth = 1.5 * d; g.beginPath(); g.moveTo(x, y - 4 * d); g.lineTo(x, y); g.lineTo(x + m * p, y); g.lineTo(x + m * p, y - 4 * d); g.stroke(); g.font = `600 ${13 * d}px Figtree,sans-serif`; g.fillText(m + ' m', x, y + 16 * d);
    }
  }
  root.Scene = Scene;
})(window);
