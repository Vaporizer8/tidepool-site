// Offline runs of measure.js with the final lbm.js (20 December 2026). St = 0 means a steady wake.
window.RESULTS = {
 "runs": [
  {
   "Re": 40,
   "H": 240,
   "st": 0,
   "cd": 1.751,
   "amp": 0.0014
  },
  {
   "Re": 45,
   "H": 240,
   "st": 0.1298,
   "cd": 1.673,
   "amp": 0.0102
  },
  {
   "Re": 50,
   "H": 240,
   "st": 0.137,
   "cd": 1.638,
   "amp": 0.0824
  },
  {
   "Re": 55,
   "H": 240,
   "st": 0.1429,
   "cd": 1.609,
   "amp": 0.1262
  },
  {
   "Re": 60,
   "H": 240,
   "st": 0.1481,
   "cd": 1.585,
   "amp": 0.1648
  },
  {
   "Re": 80,
   "H": 240,
   "st": 0.1648,
   "cd": 1.527,
   "amp": 0.2996
  },
  {
   "Re": 100,
   "H": 240,
   "st": 0.1758,
   "cd": 1.5,
   "amp": 0.4245
  },
  {
   "Re": 130,
   "H": 240,
   "st": 0.1879,
   "cd": 1.492,
   "amp": 0.5897
  },
  {
   "Re": 160,
   "H": 240,
   "st": 0.1965,
   "cd": 1.503,
   "amp": 0.744
  },
  {
   "Re": 190,
   "H": 240,
   "st": 0.2029,
   "cd": 1.522,
   "amp": 0.8948
  },
  {
   "Re": 100,
   "H": 480,
   "st": 0.1729,
   "cd": 1.471,
   "amp": 0.4091
  }
 ],
 "caption": "Gold dots: this tunnel (600 × 240 cells, post 20 cells wide, so the post fills 1/12 of the tunnel's height). Hollow dot: the same run in a tunnel twice as tall (1/24). Lines: the fits to Williamson's and Roshko's measurements of real cylinders; Williamson's is drawn dotted past Re 178, the end of his data. Re 40 is left out because the wake there is steady.",
 "verdict": "The tunnel gets the shape right: no street at Re 40, a weak one at 45, then a rhythm that climbs and flattens the way the real one does. But it sheds <b>too fast</b>, by 11% at Re 50 and 4% at Re 190. Some of that is the walls, which squeeze the air past the post: in a tunnel twice as tall the gap at Re 100 drops from 7.0% to 5.2%. The rest is most likely the coarse post (20 cells across, its edge a staircase) and the air being slightly compressible at this speed; I didn't run a finer grid to prove it. The street also starts a little early here, between Re 40 and 45 rather than 47. Drag and the sideways swing are too big for the same reasons: at Re 100 this tunnel gives a drag coefficient of 1.50 and a lift swing of ±0.42, where careful simulations of an unconfined post give about 1.33 and ±0.3 (source 6)."
};
