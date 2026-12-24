// Made by gen.js. cups: row, column, hue. heard: who had a hand up at each bell (1 Rowan, 2 Colette, 4 Hugh), null = missed.
var LEVELS = [
  {"name":"Two guests","n":3,"guests":"RC","cups":"010 020 120 200 210","coin":3,"heard":[2]},
  {"name":"One silence","n":4,"guests":"RC","cups":"030 110 120 200 210 300 330","coin":1,"heard":[0,1]},
  {"name":"Two silences","n":4,"guests":"RC","cups":"000 110 120 210 220 230 300 310","coin":7,"heard":[0,0,1]},
  {"name":"Hugh sits down","n":4,"guests":"RCH","cups":"013 021 031 100 133 211 301 323","coin":4,"heard":[0,1]},
  {"name":"Long pause","n":5,"guests":"RC","cups":"010 100 110 230 240 300 310 330 420 440","coin":7,"heard":[0,0,0,0,2]},
  {"name":"Three at the table","n":4,"guests":"RCH","cups":"000 010 021 033 100 122 233 311 321","coin":1,"heard":[0,0,0,4]},
  {"name":"The tea goes cold","n":5,"guests":"RCH","cups":"002 022 041 112 121 144 232 244 304 402 412 433","coin":4,"heard":[0,0,0,0,0,4]},
  {"name":"You looked away","n":4,"guests":"RCH","cups":"003 010 021 130 210 303 311 330","coin":1,"heard":[0,null,6]},
  {"name":"Someone coughed","n":5,"guests":"RCH","cups":"022 040 103 122 213 224 232 242 312 340 413","coin":7,"heard":[0,0,null,7]},
  {"name":"Nine bells","n":5,"guests":"RCH","cups":"023 032 042 131 142 202 233 322 330 404 412 431 440","coin":3,"heard":[0,0,0,0,0,0,0,0,4]},
  {"name":"The sugar bowl","n":5,"guests":"RCH","cups":"000 021 033 131 141 221 242 311 330 344 402 421 442","coin":10,"heard":[0,0,0,null,7]},
  {"name":"The long evening","n":6,"guests":"RCH","cups":"005 015 023 054 134 154 215 222 250 315 344 421 442 450 523","coin":9,"heard":[0,0,0,0,0,null,7]}
];
if (typeof module !== "undefined") module.exports = LEVELS;
