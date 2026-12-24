// g: the garden, in the notation of game.js. first: 1 you start, -1 red starts, 0 you choose.
(function(root){
const L=[
 {t:'One to spare',first:1,g:'BBB@1.5|RR@3.5',say:'Tap a blue segment to pick it, tap again to cut. Whatever loses its grip on the ground falls. Run out of blue before Red runs out of red and you lose.'},
 {t:'Something in the way',first:1,g:'BBR@1.5|R@3.5',say:'Red’s segment at the top of your stalk falls if you cut below it. That sounds good for you. Is it?'},
 {t:'Two halves',first:0,g:'BR@1|BR@2.5|R@4',say:'Look before you choose: would you rather start, or let Red start?'},
 {t:'Four stalks',first:1,g:'BRB@1|BBR@2.5|BB@4|RRRR@5.5',say:'Six segments you could cut. Only one of them wins.'},
 {t:'Candlestick',first:1,g:'3,0>3,1>3,2:RR;3,2>2,3>1,4:BR;3,2>4,3>5,4:RR;3,2>3,3>3,4:BB|BB@7',say:'Your branches grow on Red’s stem. Red can take them all in one cut, but should they?'},
 {t:'The table',first:1,g:'2,0>2,1>2,2:BR;7,0>7,1>7,2:RR;2,2>4,2>5,2>7,2:BBB;4,2>4,3>4,4:BB;5,2>5,3:R|BR@9',say:'A tabletop stays up as long as one leg does.'},
 {t:'Scarecrow',first:0,g:'3,0>4,2>5,0:RR;4,2>4,3>4,4:BR;4,3>2,4:B;4,3>6,4:B;4,4>3,5>4,6>5,5>4,4:RRBB|RB@8|B@1',say:'Your choice again: start, or let Red start?'},
 {t:'Lighthouse',first:1,g:'3,0>3.5,2>4,4:BR;6,0>5.5,2>5,4:RB;3.5,2>5.5,2:R;4,4>5,4:R;4,4>4,5>4.5,6>5,5>5,4:BBRB;5,5>7,6:B',say:'One building, nothing beside it. Four of your six first cuts lose.'},
 {t:'The dog',first:1,g:'2,0>2,1>2,2:BB;3,0>3,1>3,2:BB;6,0>6,1>6,2:RB;7,0>7,1>7,2:RB;2,2>3,2>6,2>7,2:RRR;2,2>1,3:R;7,2>8,3>9,3:RB|RB@10.5',say:'An eighth of a move to spare, and one good cut out of eight.'},
 {t:'Christmas tree',first:1,g:'5,0>5,1:R;5,1>2,1>5,3:RB;5,1>8,1>5,3:BB;5,3>3,3>5,5:RB;5,3>7,3>5,5:RB;5,5>5,6:B|RB@9.5|B@0.8',say:'It stands on Red’s trunk. Once more, a single cut wins.'},
 {t:'Beanstalk',first:1,g:'~(B)@1.5|RRRRR@3.5',say:'This stalk never ends. The segments get smaller only so that they fit in the picture. Cut it anywhere you like and what is left is finite.'},
 {t:'Three thirds',first:0,g:'~(BR)@1|~(BR)@2.5|~(BR)@4|RR@5.5',say:'Blue, red, blue, red, forever, three times over. Start, or let Red start?'},
 {t:'One less than endless',first:1,g:'~(B)R@1|~(R)@3|BBR@5',say:'The first stalk is endless too, and then has one red segment on top of all that. The second is endless and red.'},
 {t:'A hair',first:1,g:'~B(R)@1|BR@3|BR@4.5|R@6',say:'Your lead is smaller than a half, a hundredth or a millionth of a move. It is still a lead.'}
];
if(typeof module!=='undefined')module.exports=L;else root.LEVELS=L;
})(this);
