// Singing stones: a free-free stone bar whose thickness varies along its length.
// Pitch comes from the Rayleigh quotient with the uniform bar's first bending mode:
//   w^2 = (E / rho) * Int t(x)^3/12 * phi''(x)^2 dx  /  Int t(x) * phi(x)^2 dx
// so taking stone off the middle (where phi'' is largest) lowers the note, and
// trimming an end (shorter bar, less mass where phi is largest) raises it.
(function (root) {
  const BL = 4.730040745, SIG = 0.982502215; // first free-free mode: beta*L, sigma
  const N = 80;                               // slices along a stone
  const E = 9e10, RHO = 2700;                 // assumed stone: ~90 GPa, 2700 kg/m3
  function phi(u) { const b = BL * u; return Math.cosh(b) + Math.cos(b) - SIG * (Math.sinh(b) + Math.sin(b)); }
  function phi2(u) { const b = BL * u; return Math.cosh(b) - Math.cos(b) - SIG * (Math.sinh(b) - Math.sin(b)); } // phi'' / beta^2
  const P = [], P2 = [];
  for (let i = 0; i < N; i++) { const u = (i + 0.5) / N; P.push(phi(u) ** 2); P2.push(phi2(u) ** 2); }

  // Stone: { L metres, t: Float64Array(N) metres }
  function freq(s) {
    let num = 0, den = 0;
    for (let i = 0; i < N; i++) { const t = s.t[i]; num += t * t * t / 12 * P2[i]; den += t * P[i]; }
    const k = BL / s.L;
    return Math.sqrt(E / RHO * k ** 4 * num / den) / (2 * Math.PI);
  }
  function make(L, t) { return { L, t: new Float64Array(N).fill(t), t0: t }; }
  function clone(s) { return { L: s.L, t: new Float64Array(s.t), t0: s.t0 }; }
  // Length for a uniform stone of thickness t to ring at f.
  function lengthFor(f, t) { const s = make(1, t); return Math.sqrt(freq(s) / f); }

  // Trim `d` metres off one end (side 0 = left, 1 = right), resampling the profile.
  function trim(s, side, d) {
    const L2 = s.L - d, old = s.t, nt = new Float64Array(N);
    for (let i = 0; i < N; i++) {
      let x = (i + 0.5) / N * L2; if (side === 0) x += d;
      const f = x / s.L * N - 0.5, j = Math.max(0, Math.min(N - 2, Math.floor(f))), a = Math.min(1, Math.max(0, f - j));
      nt[i] = old[j] * (1 - a) + old[j + 1] * a;
    }
    s.L = L2; s.t = nt;
  }
  // Take `depth` metres off a patch of half-width w (metres) centred at u (0..1 along the stone).
  function thin(s, u, depth, w) {
    for (let i = 0; i < N; i++) {
      const x = ((i + 0.5) / N - u) * s.L, g = Math.exp(-0.5 * (x / (w * 0.6)) ** 2);
      s.t[i] = Math.max(0, s.t[i] - depth * g);
    }
  }
  function thinnest(s) { let m = Infinity; for (const t of s.t) m = Math.min(m, t); return m / s.t0; }
  const cents = (f, g) => 1200 * Math.log2(f / g);

  const api = { N, freq, make, clone, lengthFor, trim, thin, thinnest, cents, phi };
  if (typeof module !== 'undefined') module.exports = api; else root.Stones = api;
})(this);
