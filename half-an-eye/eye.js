// Half an eye: the optics, the path and the arithmetic behind the page.
// Works in the browser (window.Eye) and in Node (module.exports) for checking.
//
// Shape of the eye, in units of the patch's width (always 1):
//   phi : how far the retina curls round (0 = flat patch, 90° = hemisphere, near 180° = closed ball)
//   n   : central refractive index of a lens in the opening (1.35 = no lens, same as the jelly; 1.52 = the top)
// Up to the hemisphere the opening stays as wide as the patch; after it, the retina keeps its curvature
// and the rim closes in, as in Nilsson & Pelger's sequence.
(function (root) {
  'use strict';
  const N0 = 1.35, NMAX = 1.52;            // vitreous index, top of the lens's central index (Nilsson & Pelger 1994)
  const MATTHIESSEN = 2.55;                 // focal length in lens radii at the top index (their Fig. 1c)
  const FLOOR = 0.02;                       // my floor for blur: receptor width, diffraction and a crude lens, about 1.1°

  function shape(phi) {
    phi = Math.max(0, Math.min(Math.PI - 1e-6, phi));
    let R, a;
    if (phi <= Math.PI / 2) { a = 0.5; R = phi < 1e-9 ? Infinity : 0.5 / Math.sin(phi); }
    else { R = 0.5; a = 0.5 * Math.sin(phi); }
    const P = phi < 1e-9 ? 0 : R * (1 - Math.cos(phi));      // depth: opening to the bottom of the retina
    return { phi, R, a, A: 2 * a, P };
  }

  // Lens power (1/focal length) for a graded lens that fills the opening. Linear in index contrast,
  // pinned so that at the top index the focal length is 2.55 lens radii. My approximation.
  function power(n, a) {
    const k = Math.max(0, Math.min(1, (n - N0) / (NMAX - N0)));
    return k / (MATTHIESSEN * a);
  }

  // Blur: the width (half-width, radians) of the patch of world that one receptor sees.
  // No lens: the opening's angle seen from the retina, A/P, as in their formula. With a lens:
  // the defocus left over, A·|1/P − 1/f|. Plus a small floor for the receptor and diffraction.
  function blur(phi, n) {
    const s = shape(phi);
    if (s.P <= 0) return Infinity;
    const d = s.A * Math.abs(1 / s.P - power(n, s.a));
    return Math.hypot(d, FLOOR);
  }

  // Photons per receptor per integration time, in Nilsson & Pelger's normalised units: the term
  // inside their logarithm is 0.746·A²·√I = √(0.556·A⁴·I). Receptors widen as the opening shrinks,
  // so the catch goes as A⁴.
  function photons(A, I) { return 0.5565 * A * A * A * A * I; }

  // Finest detectable stripes (cycles per radian), Snyder's theory as used in the paper's eq. (1):
  // nu = (0.375/Δρ)·√ln(0.746·A²·√I), with Δρ = A/P for a pit. Zero when light is too poor.
  function nuMax(phi, n, I) {
    const s = shape(phi), b = blur(phi, n);
    if (!isFinite(b)) return 0;
    const L = Math.log(0.746 * s.A * s.A * Math.sqrt(I));
    return L > 0 ? 0.375 / b * Math.sqrt(L) : 0;
  }

  // Picture elements in the hemisphere: 2π steradians divided into squares half a stripe wide.
  // A flat patch still tells light from dark: 1.
  function pixels(phi, n, I) { const v = nuMax(phi, n, I); return 1 + 2 * Math.PI * 4 * v * v; }

  // The eight stages. Step counts are Nilsson & Pelger's (Fig. 2); the shapes are my reading of
  // their drawings in this geometry. Lens stages are set so f = 3P, 2P, P as in their caption.
  const STEPS = [176, 362, 270, 225, 192, 308, 296];
  const deg = Math.PI / 180;
  function lensFor(phi, ratio) {        // index that gives focal length = ratio·P at this shape
    const s = shape(phi), want = 1 / (ratio * s.P);
    return N0 + (NMAX - N0) * want * MATTHIESSEN * s.a;
  }
  const PHI8 = 2 * Math.atan(MATTHIESSEN);   // where a full-index lens filling the opening focuses on the retina
  const STAGES = [
    { phi: 0, n: N0, name: 'Flat patch' },
    { phi: 45 * deg, n: N0, name: 'Shallow cup' },
    { phi: 90 * deg, n: N0, name: 'Hemisphere' },
    { phi: 125 * deg, n: N0, name: 'Deep pit' },
    { phi: 158 * deg, n: N0, name: 'Pinhole' },
    { phi: 150 * deg, n: 0, name: 'A weak lens, f = 3P' },
    { phi: 143 * deg, n: 0, name: 'Stronger lens, f = 2P' },
    { phi: PHI8, n: NMAX, name: 'Focused lens, f = P' }];
  STAGES[5].n = lensFor(STAGES[5].phi, 3);
  STAGES[6].n = lensFor(STAGES[6].phi, 2);
  const TOTAL = STEPS.reduce((a, b) => a + b, 0);     // 1829
  const CUM = [0]; STEPS.forEach((s, i) => CUM.push(CUM[i] + s));

  // Shape at step k (0..1829), interpolated within each stage.
  function atStep(k) {
    k = Math.max(0, Math.min(TOTAL, k));
    let i = 0; while (i < STEPS.length - 1 && k > CUM[i + 1]) i++;
    const t = (k - CUM[i]) / STEPS[i], A = STAGES[i], B = STAGES[i + 1];
    // the lens appears during the pinhole→f=3P stage: index rises from 1.35
    return { phi: A.phi + (B.phi - A.phi) * t, n: A.n + (B.n - A.n) * t, stage: i, t };
  }

  // Quantitative genetics: response per generation R = h²·i·V (as a fraction of the trait).
  function generations(h2, i, V, steps = TOTAL, stepSize = 0.01) {
    const total = steps * Math.log(1 + stepSize);
    return total / Math.log(1 + h2 * i * V);
  }

  root.Eye = { N0, NMAX, FLOOR, MATTHIESSEN, shape, power, blur, photons, nuMax, pixels, STEPS, STAGES, CUM, TOTAL, atStep, generations, lensFor, PHI8 };
  if (typeof module !== 'undefined') module.exports = root.Eye;
})(typeof window !== 'undefined' ? window : globalThis);
