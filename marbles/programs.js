/* Sixteen drawers each. [what goes in the drawer, what it is for] */
(function(root){
const P=[
 {id:'factor',name:'Smallest factor',say:'Tries 2, then 3, then 4, and takes each away from 91 until it can’t. The first one that leaves nothing over is a factor.',
  rows:[['LDA 14','start again with the big number'],['SUB 15','take the divisor away'],['JC 4','went below zero? then stop taking'],['JMP 1','otherwise take it away again'],
   ['ADD 15','put the last one back: this is what’s left over'],['SUB 13','take 1 away, just to see'],['JC 11','below zero, so nothing was left over: found it'],
   ['LDA 15','otherwise fetch the divisor'],['ADD 13','make it one bigger'],['STA 15','put it back'],['JMP 0','and start again'],
   ['LDA 15','fetch the divisor that worked'],['OUT','play it'],['1','stop. Also the number 1, see below'],['91','the big number'],['2','the divisor, starting at 2']],
  note:'It fits by one drawer, thanks to a trick. An order to stop is the number 0, and the machine never looks at the address on it. So drawer 13 holds a 1: read as an order it says stop, and read as a number it’s the 1 that the sums need.'},
 {id:'fib',name:'Fibonacci’s tune',say:'Each number is the two before it added up. The machine plays every one on its bells, until the next won’t fit in eight switches.',
  rows:[['LDA 13','fetch the older number'],['OUT','play it'],['ADD 14','add the newer one'],['JC 10','too big for eight switches? wrap up'],['STA 15','keep the sum for a moment'],
   ['LDA 14','the newer one'],['STA 13','becomes the older one'],['LDA 15','the sum'],['STA 14','becomes the newer one'],['JMP 0','again'],
   ['LDA 14','fetch the last one that did fit'],['OUT','play it'],['HLT','stop'],['0','the older number'],['1','the newer number'],['0','the sum, for a moment']]},
 {id:'times',name:'6 × 7',say:'The machine can’t multiply, so it adds 7 to nothing, six times, and counts down as it goes.',
  rows:[['LDA 13','how many still to go?'],['SUB 11','one fewer'],['JC 8','below zero? then we’re done'],['STA 13','remember that'],['LDA 14','the total so far'],['ADD 12','plus seven'],['STA 14','remember that'],['JMP 0','again'],
   ['LDA 14','fetch the total'],['OUT','play it'],['HLT','stop'],['1','the number 1'],['7','what to add'],['6','how many times'],['0','the total'],['0','']]},
 {id:'squares',name:'Squares from odd numbers',say:'1, then 1 + 3, then 1 + 3 + 5: add up the odd numbers and every stop on the way is a square.',
  rows:[['LDA 10','the square so far'],['ADD 11','plus the next odd number'],['JC 9','too big? stop'],['STA 10','remember it'],['OUT','play it'],['LDA 11','the odd number'],['ADD 12','plus two'],['STA 11','is the next odd number'],['JMP 0','again'],
   ['HLT','stop'],['0','the square'],['1','the odd number'],['2','the number 2'],['0',''],['0',''],['0','']]},
 {id:'moth',name:'The moth',say:'A program that rewrites its own orders. Each time round it moves the address on its “store” order one drawer along, so it eats a row of holes through the memory.',
  rows:[['LDA 7','fetch the bite'],['STA 8','leave it in this drawer'],['LDA 1','fetch the order above, as if it were a number'],['ADD 6','one more: the same order, one drawer further'],['STA 1','put the order back, changed'],['JMP 0','again'],['1','the number 1'],['0','the bite'],
   ['255','cloth'],['255','cloth'],['255','cloth'],['255','cloth'],['255','cloth'],['255','cloth'],['255','cloth'],['255','cloth']],
  note:'I expected it to come round and eat itself. It doesn’t. After drawer 15 the 1 it adds carries over out of the address and into the order: STA 15 plus one is LDA 0. The moth turns into a loader, then an adder, then a subtractor, then a bell-ringer, sixteen turns each, and then into something the machine reads as stop. I only found out by running it.'},
 {id:'blank',name:'Empty drawers',say:'Sixteen zeros. Zero means stop, so the machine is polite about it.',rows:Array.from({length:16},()=>['0',''])},
];
if(typeof module!=='undefined')module.exports=P;else root.MarblePrograms=P;
})(typeof self!=='undefined'?self:this);
