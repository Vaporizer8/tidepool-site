// Ivo's tower: a V-fold. Shut, its crease lies at 90° - a from the spine, so the tip lands at s + h·sin(a) along the page.
(function (root) { const A = 72 * Math.PI / 180, t = { a: A, s: -.33, h: 1.31, half: .707 }; t.out = t.s + t.h * Math.sin(A) - t.half; if (typeof module !== 'undefined') module.exports = t; else root.Tower = t; })(this);
