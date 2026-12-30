/* Boards for the workshop. See draw() in workshop.js for the alphabet. */
self.MarbleBoards=draw=>({
mine:[
 {name:'Music box',say:'Eight ways down, and every marble takes the next one. Change the bells for another tune.',
  board:draw(`7,1,t 6,1,/ 5,1,/ 4,1,/ 8,1,\\ 9,1,\\ 10,1,\\ 3,3,t 2,3,/ 4,3,\\ 11,3,t 10,3,/ 12,3,\\ 1,5,t 5,5,t 9,5,t 13,5,t
   0,7,1 8,7,3 4,7,5 12,7,3 2,7,6 10,7,5 6,7,3 14,7,2`,7)},
 {name:'Call and answer',say:'Odd marbles ring a low bell and leave a note on the blue rod about which one it was. Even marbles read the note and answer.',
  board:draw(`7,1,t 6,1,/ 5,1,/ 4,1,/ 8,1,\\ 9,1,\\ 10,1,\\ 3,3,t 2,5,<b 4,5,>b 2,7,1 4,7,3 11,3,{b 10,7,4 12,7,6`,7)},
 {name:'Counting in threes',say:'The adding strip. The rods hold a 3 and every marble adds it to the loose switches in the middle. The bell rings when they pass a multiple of 8. Flip the gates to add another number.',
  board:draw(`6,1,{b 8,1,{b 7,2,t 5,2,\\ 9,2,/ 6,4,{c 8,4,{c 7,5,t 5,5,\\ 9,5,/ 6,7,{d 8,7,{d 7,8,t 5,8,\\ 9,8,/ 8,11,8`,6,'bc')},
],
tasks:[
 {name:'Every second marble',n:12,say:'Ring bell 1 for every second marble: not the first, but the second, the fourth, the sixth.',want:i=>i%2?'':'1',
  yes:'One switch divides by two.',board:draw('7,1,t 8,4,1',7)},
 {name:'Every fourth',n:16,say:'Ring bell 1 for every fourth marble.',want:i=>i%4?'':'1',
  yes:'Two switches in a row are a counter that goes up to four.',board:draw('7,1,t 8,3,t 9,6,1',7)},
 {name:'Up the stairs',n:12,say:'Four marbles ring 1, 2, 3, 4, and then it starts again.',want:i=>String((i-1)%4+1),
  yes:'The computer up there uses the same three switches to tell its four marbles apart.',
  board:draw('7,1,t 6,1,/ 5,1,/ 8,1,\\ 9,1,\\ 4,3,t 10,3,t 3,6,1 5,6,3 9,6,2 11,6,4',7)},
 {name:'Every third',n:15,say:'Ring bell 1 for every third marble. Switches like to count in twos, so this one needs a rod.',want:i=>i%3?'':'1',
  yes:'Counting to four and skipping one is still counting to three.',board:draw('7,1,sa 8,3,t 7,5,>a 9,5,1',7)},
 {name:'Stop at seven',n:9,say:'Let six marbles through and catch the seventh in a cup.',want:i=>i<7?'':'cup',
  yes:'A counter that starts at 1 is full one marble early.',board:draw('7,1,u 8,3,t 9,5,t 10,7,U',7)},
]});
