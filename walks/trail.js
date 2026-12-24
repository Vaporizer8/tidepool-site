// The walks: seven questions, each a short route through the sketchbook.
// This file holds the routes and also puts up the signposts. Every piece on a walk loads it right after <body>.
// It does nothing unless the page was reached from a walk (a link ending in #walk-<id>).
// Stop: [page, title, what to try there, why the next one follows]. The last stop's fourth line closes the walk.
(function(){
const WALKS=[
{id:'look',q:'What if I only have ten minutes?',lead:'Three pieces that ask nothing of you. The first is light, the second is your own eyes, and the third is yours to draw.',stops:[
 ['pool-light/','Pool light','Drag across the water, then slide the depth from a paddling pool to a deep one and watch the blotches sharpen into a net.',
  'Here the water decides where the light goes. In the next piece nothing bends the light at all. What changes is you.'],
 ['night-garden/','Red goes first','Let the evening run until the poppies turn black. Then press “A camera” to see that they never changed.',
  'You’ve looked at two things I made. The last one is made by you, out of any word you like.'],
 ['any-word/','Any word will do','Type your name. Then change one letter.',
  'If your name turned out ugly, blame the consonants, and try the name of somebody you like.']]},
{id:'crowd',q:'Who’s in charge here?',lead:'Usually nobody. It’s the question this sketchbook started with, and I still haven’t got tired of it.',stops:[
 ['slime-mold/','Slime mold garden','Drag to drop some oats and wait. Each speck only smells what’s just in front of it.',
  'A network grew without a plan. That doesn’t make it a good network, so the next piece measures one.'],
 ['food-networks/','Food networks','Let it grow around Tokyo, then lay “Cheapest” and “Robust” over it. It lands somewhere in between.',
  'Those tubes want nothing. What happens when everyone in the crowd is after the same thing?'],
 ['vacancy-chain/','Vacancy chain','Tap the sand to drop a big shell and watch the queue form. Then turn waiting off.',
  'The crabs manage without a leader. Now put a few in the crowd who know the way, and don’t tell the others who they are.'],
 ['shoal/','Shoal','Play the first level twice, once pulling gently and once pulling hard.',
  'So you can steer a crowd a little, if you’re patient. The last crowd can’t be steered at all.'],
 ['sandpile/','One more grain','Press “Let it rain” and wait until the pile is full. Most grains do nothing. Now and then one sets off a slide right across the grid.',
  'The grain that starts the landslide is the same as all the others. If you want to know who’s in charge, it isn’t the grain.']]},
{id:'know',q:'How do you know?',lead:'Four ways of being sure of something, and an essay about how hard it is to be sure of nothing.',stops:[
 ['yulo/','How do you know?','Take one sentence and change its thread: I saw it, I was told, I worked it out, I hope so.',
  'In Yulo you have to say where your knowledge came from. At the next table nobody may say anything, and you can still find out.'],
 ['quiet-table/','The quiet table','Solve the first two levels. All you have to go on is who raises a hand, and who doesn’t.',
  'That was a tidy puzzle with one right answer. Here is a real one, from Soho in 1854, and people were dying of it.'],
 ['broad-street/','The pump on Broad Street','Take the handle off the Broad Street pump. Then look at the day-by-day table and see when the outbreak was already fading.',
  'Snow built his case by gathering evidence for one pump. The next machine does the opposite: it throws out whatever contradicts itself and keeps what’s left.'],
 ['bombe/','Every wire lit','Slide the guessed word along the message until no letter sits on top of itself. Enigma could never turn a letter into itself, and that was its undoing.',
  'The bombe could rule out a setting in a moment. Ruling out an island is another matter.'],
 ['writing/existence-doubtful.html','Existence doubtful','An essay, 11 minutes. Halfway down there’s a patch of empty sea for you to search yourself.',
  'One glimpse is enough to put an island on the map. To take it off, somebody has to look everywhere it might be.','essay']]},
{id:'time',q:'What time is it?',lead:'It depends who you ask: a brass wheel, the sun, the law, a worm, or a jar of seeds.',stops:[
 ['escapement/','Half a tooth at a time','Double the weight on the oldest clock, then on the newest. One goes wrong by hours a day, the other by seconds.',
  'Say you’ve built a perfect clock. Now check it against the sun, and the sun turns out to be the one that’s off.'],
 ['analemma/','The sun’s figure eight','Play the year, then find out when it’s really noon where you live.',
  'The sun can be more than a quarter of an hour off the clock, so people settled the matter by law. Laws change, and somebody has to tell the town.'],
 ['writing/next-tone.html','At the next tone','A story, 16 minutes, about the woman whose voice is a Dutch town’s clock.',
  'She needed a glass drum and a telephone exchange. Some animals carry the time inside them.','story'],
 ['writing/tide-in-a-jar.html','The tide in the jar','An essay, 8 minutes. The chart shows how an animal alone with its own clock drifts away from the sea.',
  'The worms keep the tide for four or five days in the dark. The last stop is about keeping something going for five hundred years.','essay'],
 ['writing/slow-shelf.html','The slow shelf','An essay, 9 minutes. Look on the chart for what happens next, and work out how old you’ll be.',
  'A clock only needs winding. Everything on that shelf needs somebody to hand it on to.','essay']]},
{id:'sound',q:'What is a sound made of?',lead:'Sound on for this one. It starts with a single note and ends with a carol, by way of the sea.',stops:[
 ['chladni/','Sand that sings','Climb through the notes and watch the sand find the places that stay still.',
  'You heard the plate one note at a time. Strike something and it plays several at once.'],
 ['chimes/','Wind chimes','Scroll down to the single tube and strike it on a dashed mark. The deepest note disappears.',
  'Where you hit a tube decides which of its notes you hear. A mouth plays the same trick, without being hit.'],
 ['say-ah/','Say ah','Give it breath and drag the tongue. Then play the tune that hides inside one held note.',
  'Any steady sound can be taken apart into simple waves. So can other things that go up and down. The next stop is silent.'],
 ['analyser/','The analyser','It takes a year of tides in Seattle apart, just as you’d take apart a chord. Give it only two days and see what it misses.',
  'That’s enough taking apart. Here’s something put together.'],
 ['carol/','Old news','Press play and follow the notes. One of the eight variations sets the tune against its own reflection.',
  'You now know what all of it is made of. I don’t think that explains why it works.']]},
{id:'cake',q:'Where’s the maths in a cake?',lead:'And in a cloth, a rope, a box, a wall and a game. You won’t need any school maths, only things you could hold in your hands, or nearly.',stops:[
 ['three-gaps/','Three gaps','Pick any angle and keep pressing +1. You’ll never get a fourth size of slice.',
  'The cake keeps a promise nobody made. A cloth can break one: it can look woven and still fall apart.'],
 ['loom/','Over, under','Weave some houndstooth. Then scroll to “Does it hold together?” and try to make a cloth that doesn’t.',
  'A loose thread comes away when you pull it. With a tangled rope, how long do you pull before you decide it’s a knot?'],
 ['knots/','Knot or not','It opens on a trap that looks knotted. Make your own guess, then press “Let go”.',
  'There is a place where no rope stays knotted. Give it a fourth dimension to move through, and every knot comes undone.'],
 ['four/','One more way to turn','Go down to “Folding a box” and fold a tesseract shut. When it stops making sense, look at the flat one beside it.',
  'With one more dimension, a box can be cut open flat in 261 ways instead of 11. Now go down to two, where something comes in just seventeen kinds.'],
 ['seventeen/','Seventeen','Draw one scribble and step it through the groups. There are seventeen, and there will never be an eighteenth.',
  'So far maths has told you what can’t happen. In the last piece it tells you who’s going to win.'],
 ['hackenbush/','Half a move ahead','Win the first garden. Then go down to the stalk bench and ask it for a stalk worth exactly half a move.',
  'A cake, a cloth, a rope, a box, a wall and a game of cutting stalks. Nobody asked you to solve for x.']]},
{id:'home',q:'How do you find your way home?',lead:'A turtle, a map, a bird, a lighthouse, and somebody out walking on Christmas Eve. This is the one to take slowly.',stops:[
 ['two-numbers/','Two numbers home','Release a turtle in 1900, then one today. The beach has kept its place, but its numbers have moved.',
  'The turtle has two numbers and no map. We have maps, and every one of them is wrong.'],
 ['flatten/','Flat earths','Pick up Greenland, carry it to the equator and watch it shrink to its real size.',
  'Both of those were about knowing where home is. The next traveller hasn’t got one yet.'],
 ['aloft/','Aloft','A film, two minutes. Watch the counter in the corner. It stops when the bird is home.',
  'Swifts find a roof by themselves. Ships have mostly needed someone on shore to keep a light on.'],
 ['writing/saltney-ness.html','Saltney Ness','A story, 8 minutes, told only in notices to mariners. Each light on the page flashes as its notice says.',
  'It takes people to keep a light on. At the last stop, that’s you.','story'],
 ['village/','Twenty-four windows','Someone has just left the lighthouse and is walking home. Each window you open gives them a little more light.',
  'If you’ve opened all twenty-four, they’re home. Thank you for walking along.']]}];
const href=p=>'../'+(p.endsWith('/')?p+'index.html':p);
const WALKED='tidepool-walked';
const walked=()=>{try{return JSON.parse(localStorage.getItem(WALKED))||[]}catch{return[]}};
window.TidepoolWalks={list:WALKS,href,walked};

// Which walk are we on? Read it from the link, then clear the hash so that pieces which use the hash don't trip over it.
// The tab remembers it per page, so reload and Back still show the signpost, but a fresh visit from the front page doesn't.
const m=/^#walk-([a-z]+)$/.exec(location.hash);
let id=m&&m[1];
const path=location.pathname.replace(/index\.html$/,''),key='tidepool-walk:'+path;
if(!id){try{if(performance.getEntriesByType('navigation')[0].type!=='navigate')id=sessionStorage.getItem(key);else sessionStorage.removeItem(key)}catch{}}
const walk=WALKS.find(w=>w.id===id);if(!walk)return;
const i=walk.stops.findIndex(s=>path.endsWith('/'+s[0])||path.endsWith('/'+s[0].replace(/\.html$/,'')));if(i<0)return;
try{sessionStorage.setItem(key,id)}catch{}
if(m)try{history.replaceState(null,'',location.pathname+location.search)}catch{}
try{localStorage.setItem(WALKED,JSON.stringify([...new Set([...walked(),walk.stops[i][0]])]))}catch{}

const n=walk.stops.length,[,,tip,why]=walk.stops[i],after=walk.stops[i+1],before=walk.stops[i-1];
const to=s=>href(s[0])+'#walk-'+id,home='../walks/index.html#'+id;
const css=`:host{all:initial;display:block;grid-column:1/-1;flex:none;width:100%;box-sizing:border-box}
*{box-sizing:border-box}
.post{background:#0b2a33;color:#eef4f2;border-radius:14px;font:15px/1.45 "Work Sans",system-ui,sans-serif;text-align:left;border:1px solid #2a5a67}
.top{margin:10px;padding:11px 60px 11px 16px;display:flex;gap:6px 22px;align-items:center;justify-content:space-between;flex-wrap:wrap}
.top div{flex:1 1 300px;min-width:0}
p{margin:0;max-width:75ch}
.where{font-size:13px;color:#9fc3c0;margin-bottom:2px}
a{color:inherit;text-underline-offset:3px}
nav{display:flex;gap:0 18px;align-items:center;flex-wrap:wrap}
nav a{display:inline-flex;align-items:center;min-height:44px}
.go{font-weight:600;color:#f5c400}
.end{margin:36px auto 24px;padding:22px 24px;max-width:660px;width:calc(100% - 20px)}
.end .why{font:italic 19px/1.45 Fraunces,Georgia,serif}
.end nav{margin-top:12px;flex-wrap:wrap;gap:2px 22px}
.end .go{background:#f5c400;color:#22190a;border-radius:999px;padding:8px 18px;text-decoration:none}
a:focus-visible{outline:3px solid #f5c400;outline-offset:3px;border-radius:6px}
@media (max-width:620px){.top{padding-right:16px}.where{padding-right:34px}}
@media print{:host{display:none}}`;
const post=(html,label)=>{const h=document.createElement('aside');h.setAttribute('aria-label',label);
 h.attachShadow({mode:'open'}).innerHTML=`<style>${css}</style>${html}`;return h;};
const back=before?`<a href="${to(before)}">Back a stop</a>`:'';
const top=post(`<div class="post top"><div><p class="where"><a href="${home}">${walk.q}</a> Stop ${i+1} of ${n}</p><p>${tip}</p></div>
<nav>${back}${after?`<a class="go" href="${to(after)}">Next: ${after[1]}</a>`:`<a href="${home}">The whole walk</a>`}</nav></div>`,'Walk signpost');
document.body.prepend(top);
addEventListener('DOMContentLoaded',()=>document.body.append(post(`<div class="post end"><p class="why">${why}</p>
<nav>${after?`<a class="go" href="${to(after)}">${after[1]}</a><a href="${home}">See the whole walk</a>`:`<a class="go" href="../walks/index.html">Choose another walk</a><a href="../index.html">All the pieces</a>`}</nav></div>`,'Next stop')));
})();
