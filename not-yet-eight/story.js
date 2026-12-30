// It isn't eight yet: the town, its people, its sounds and the rules. No drawing and no audio in here,
// so the whole game can be played in Node (see check.js, which spoils everything).
(function(root){
'use strict';

// Every sound there is. `word` is what's lettered on the screen, `name` fits after "Out comes".
const SOUNDS={
 SEA:{word:'hushhh',name:'the sea, all of it',fam:'water',loud:1,ear:'Surf, coming in and thinking better of it. What everybody hears in a shell.'},
 DRIP:{word:'plip',name:'one small drip',fam:'water',ear:'Plip. You wait for the next one longer than you meant to. Plip.'},
 A:{word:'laaa',name:'a clear, round A',fam:'music',ear:'An A, the one above middle C. You’d know it anywhere. It’s your job.'},
 BARK:{word:'WUFF',name:'a bark',fam:'beast',loud:1,ear:'Barking. It tickles.'},
 SCREECH:{word:'KYAAA',name:'the screech of a gull',fam:'beast',loud:1,ear:'You take the shell away from your ear again quite quickly.'},
 TINK:{word:'tink tink',name:'the tink of a loose rope on a mast',fam:'metal',loud:1,ear:'Tink, tink, tink. Every harbour in the world.'},
 CHUG:{word:'chugga',name:'a ferry engine, ticking over',fam:'metal',loud:1,ear:'A whole ferry engine. The shell is trembling slightly.'},
 WHISTLE:{word:'fwee-oo',name:'somebody whistling a waltz',fam:'music',ear:'A man whistling a waltz, slowly, like somebody who has been at it for a long time and doesn’t mean to stop.'},
 CROW:{word:'KOOKAROO',name:'cockcrow',fam:'beast',loud:1,ear:'Sunrise, very loud and very small.'},
 PURR:{word:'prrrr',name:'a purr',fam:'beast',ear:'Purring. You’d like to keep this one.'},
 KETTLE:{word:'wheeeee',name:'a kettle coming to the boil',fam:'metal',loud:1,ear:'A kettle. You want tea now.'},
 WALTZ:{word:'oom-pa-pa',name:'a waltz on the accordion',fam:'music',loud:1,ear:'An accordion, playing a waltz to the inside of a shell.'},
 CREAK:{word:'crrreak',name:'the creak of a stair',fam:'wood',ear:'Somebody on the stairs, late, hoping not to be heard.'},
 TICK:{word:'tick',name:'the tick of a clock',fam:'wood',ear:'Tick. Tick. It doesn’t seem to be getting anywhere.'},
 KNOCK:{word:'knock knock',name:'two solid knocks',fam:'wood',loud:1,ear:'Knock knock. You very nearly say “come in”.'},
 CLINK:{word:'clink',name:'the clink of a cup on its saucer',fam:'metal',ear:'A cup being put down on a saucer. A small, finished sort of sound.'},
 BELL:{word:'DONG',name:'the great bell',fam:'metal',loud:1,ear:'You can feel it in your teeth. How does it all fit in there?'},
 SQUEAK:{word:'eek',name:'the squeak of a weathercock',fam:'metal',ear:'Eek. Wind’s in the west. Eek. No, it isn’t.'}
};

// What each thing sounds like by rights, and what it sounds like when you arrive.
const THINGS={
 sea:{own:'SEA',start:'DRIP',act:'The water heaps up, leans over and falls on the stones.',ever:s=>`The sea goes on saying ${s}.`},
 pump:{own:'DRIP',start:'A',act:'A drop gathers under the spout, lets go, and lands in the trough.',ever:s=>`The pump in the square gives a bucket of water and ${s}.`},
 piano:{own:'A',start:null,act:'You press the A above middle C.',ever:s=>`Every tune at the school has ${s} in it wherever there should be an A. The children think all pianos do.`},
 dog:{own:'BARK',start:'BARK',act:'The dog fills its chest and opens its mouth.',ever:s=>`The dog on the quay greets strangers with ${s}. It works just as well.`},
 gull:{own:'SCREECH',start:'SCREECH',act:'The gull throws its head back and opens its beak.',ever:s=>`The gull has ${s}, and is insufferable about it.`},
 mast:{own:'TINK',start:'TINK',act:'The rope swings against the mast.',ever:s=>`Whenever the wind gets up, the boats in the harbour make the sound of ${s}.`},
 ferry:{own:'CHUG',start:'CHUG',act:'The ferry sits at its ropes with its engine turning.',ever:s=>`People waiting on the quay know the ferry is coming when they hear ${s}.`},
 fog:{own:'WHISTLE',start:'WHISTLE',act:'Out in the fog somebody purses his lips.',ever:s=>`When Tam rows home he purses his lips and out comes ${s}. Nele knows it’s him.`},
 cock:{own:'CROW',start:'CROW',act:'The cock puffs himself up on his perch.',ever:s=>`The day in Sund begins with ${s}.`},
 cat:{own:'PURR',start:'PURR',act:'You scratch the cat behind the ear.',ever:s=>`If you stroke the baker’s cat in the right place, you get ${s}.`},
 kettle:{own:'KETTLE',start:'KETTLE',act:'The kettle rattles its lid and steam stands up out of the spout.',ever:s=>`At the bakery, tea is ready when you hear ${s}.`},
 box:{own:'WALTZ',start:'WALTZ',act:'Jory leans into the accordion and squeezes.',ever:s=>`Jory’s accordion plays only ${s}. They still dance to it at the Patient Eel.`},
 stair:{own:'CREAK',start:'CREAK',act:'You put one foot on the third stair.',ever:s=>`The third stair at Dorthe’s gives ${s}, and nobody has ever got past it.`},
 clock:{own:'TICK',start:'TICK',act:'The pendulum goes over to one side, and comes back.',ever:s=>`Dorthe’s clock keeps good time. It counts it in ${s}.`},
 knocker:{own:'KNOCK',start:'KNOCK',act:'You lift the iron ring on the tower door and let it fall.',ever:s=>`Visitors to the bell tower announce themselves with ${s}.`},
 cup:{own:'CLINK',start:'BELL',act:'Marit sets the cup down on its saucer.',ever:s=>`Marit has one good cup, and when she puts it down it makes the sound of ${s}.`},
 bell:{own:'BELL',start:'CLINK',act:'The rope comes down, and high in the dark two tons of bronze lean over.',ever:s=>`The hours in Sund are struck with ${s}.`},
 vane:{own:'SQUEAK',start:'SQUEAK',act:'The tin cock on the gatehouse turns in the wind.',ever:s=>`The weathercock on the gatehouse turns with ${s}.`}
};

const SCENES={quay:{w:4300},bakery:{w:820},inn:{w:940},house:{w:900},attic:{w:620},school:{w:820},tower:{w:700}};

function newGame(){
 const holds={};for(const k in THINGS)holds[k]=THINGS[k].start;
 return {v:1,scene:'quay',x:690,shell:'SEA',holds,f:{phase:'eve'},n:{},swaps:0};
}
const L=(...a)=>a.map(t=>typeof t==='string'?{t}:t);
const say=(who,t,o)=>Object.assign({who,t},o);
const nth=(g,k)=>{g.n[k]=(g.n[k]||0)+1;return g.n[k]};
const turn=(g,k,list)=>list[Math.min(nth(g,k),list.length)-1];
const cap=s=>s[0].toUpperCase()+s.slice(1);

const HARBOUR=['ferry','gull','mast','sea'];
const NOISE={ferry:'the ferry',gull:'the gull',mast:'the rope on the mast',sea:'the sea'};
const drowning=g=>HARBOUR.filter(t=>g.holds[t]&&SOUNDS[g.holds[t]].loud&&!(t==='ferry'&&g.f.tea));
const quiet=g=>drowning(g).length===0;
const asleep=g=>g.holds.clock==='SEA'||g.holds.stair==='SEA';
const HUSH=['TICK','PURR','DRIP'];
const stairSafe=g=>asleep(g)||g.holds.stair===null||HUSH.includes(g.holds.stair);
const list=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1];
// does a thing keep making its sound by itself, or only when it's asked?
const sounding=(g,t)=>{
 if(!g.holds[t])return false;
 if(t==='fog')return g.f.phase==='night'||g.holds.fog!=='WHISTLE'||quiet(g);
 if(t==='cock')return g.holds.cock!=='CROW';
 if(t==='ferry')return !g.f.tea||g.f.phase==='night';
 return !['piano','stair','knocker','cup','bell'].includes(t);
};

// ---- places to stand ------------------------------------------------------------------------------
// {id,x,label,verb,act(g)->lines, thing?, kind}. Built afresh every time, since who is where changes.
function spots(g){
 const p=g.f.phase,night=p==='night',seven=p==='seven',out=[];
 const add=(id,x,label,verb,act,o)=>out.push(Object.assign({id,x,label,verb,act},o));
 const door=(id,x,label,to,tx,o)=>add(id,x,label,(o&&o.verb)||'Go in',g=>[{go:[to,tx]}],Object.assign({kind:'door'},o));
 switch(g.scene){
 case 'quay':
  if(!night)add('fog',130,'The fog',"Listen",listenFog,{thing:'fog'});
  add('sea',330,'The sea','Look',lookSea,{thing:'sea'});
  if(!g.f.tea||night||seven)add('osk',610,'Osk, the ferryman','Talk',talkOsk,{kind:'who'});
  add('ferry',770,'The ferry','Look',lookFerry,{thing:'ferry'});
  add('notice',925,'A notice','Read',()=>L('SUND FERRY. Last sailing 8 o’clock, on the bell. Not before. Passengers who are late have only themselves to blame.',night?'Somebody has crossed out “Not before”.':'Your watch says ten to eight.'),{kind:'sight'});
  add('gull',1060,'A gull','Look',lookThing('gull'),{thing:'gull'});
  add('mast',1200,'A mast','Look',lookThing('mast'),{thing:'mast'});
  if(!night)add('berth',1340,'An empty berth','Look',()=>L('A space between two boats, and WREN painted on the wall above it. The rope has been left coiled, very neatly, by somebody who was coming back.'),{kind:'sight'});
  if(night){
   add('fog',1335,'Tam','Talk',talkTam,{thing:'fog',kind:'who'});
   add('cup',1250+165,'Marit','Talk',talkMaritNight,{thing:'cup',kind:'who'});
   add('nele',1255,'Nele','Talk',talkNeleNight,{kind:'who'});
   out.find(s=>s.id==='mast').x=1165;
  }
  if(seven)add('nele',1395,'Nele','Talk',talkNeleSeven,{kind:'who'});
  add('dog',1530,'A large dog','Look',lookDog,{thing:'dog'});
  door('bakery',1770,'The bakery','bakery',110);
  door('inn',2170,'The Patient Eel','inn',110);
  add('pump',2480,'The pump','Look',lookPump,{thing:'pump'});
  add('cock',2670,'A cock','Look',lookCock,{thing:'cock'});
  door('house',2930,'A narrow house','house',110);
  add('vane',3180,'A weathercock','Look',lookThing('vane'),{thing:'vane'});
  if(!g.f.dawn||night)add('fenn',night?3420:3290,'Fenn, the lamplighter','Talk',talkFenn,{kind:'who'});
  door('school',3650,'The school','school',110);
  add('knocker',3960,'The tower door','Knock',knock,{thing:'knocker'});
  if(g.f.open)door('tower',4080,'The way up','tower',100,{verb:'Climb'});
  break;
 case 'bakery':
  door('out',60,'The quay','quay',1770,{verb:'Go out'});
  add('cat',250,'A cat on a flour sack','Stroke',lookThing('cat'),{thing:'cat'});
  add('berit',430,'Berit, the baker','Talk',talkBerit,{kind:'who'});
  add('kettle',590,'A kettle','Look',lookThing('kettle'),{thing:'kettle'});
  if(g.f.tea&&p==='eve')add('osk',725,'Osk, with a mug','Talk',talkOskTea,{kind:'who'});
  break;
 case 'inn':
  door('out',60,'The quay','quay',2170,{verb:'Go out'});
  add('box',250,'Jory and an accordion','Listen',talkJory,{thing:'box'});
  add('beam',420,'Words cut in a beam','Read',()=>{g.f.rhyme=1;return L('Cut deep, a long time ago, and polished since by people reading it with their thumbs:','“Fog on the water and no land in sight: / bell dead ahead, and the surf on your right.”')},{kind:'sight'});
  add('pell',610,'Pell','Talk',talkPell,{kind:'who'});
  add('hanne',790,'Hanne','Talk',talkHanne,{kind:'who'});
  break;
 case 'house':
  door('out',60,'The square','quay',2930,{verb:'Go out'});
  add('clock',230,'A tall clock','Look',lookClock,{thing:'clock'});
  if(!seven)add('dorthe',430,asleep(g)&&!night?'Dorthe, asleep':'Dorthe','Talk',talkDorthe,{kind:'who'});
  add('stair',690,'The stairs','Go up',climb,{thing:'stair'});
  break;
 case 'attic':
  door('out',70,'The stairs','house',690,{verb:'Go down'});
  if(p==='eve')add('nele',360,'A child, wide awake','Talk',talkNele,{kind:'who'});
  else add('bed',360,'An empty bed','Look',()=>L('Still warm. The window is open, and from here you can see all the way to the end of the pier.'),{kind:'sight'});
  break;
 case 'school':
  door('out',60,'The lane','quay',3650,{verb:'Go out'});
  add('amsel',330,'Miss Amsel','Talk',talkAmsel,{kind:'who'});
  add('piano',580,'The piano','Play',playPiano,{thing:'piano'});
  break;
 case 'tower':
  door('out',60,'The way down','quay',4080,{verb:'Go down'});
  if(!night)add('cup',seven?560:250,'Marit','Talk',talkMarit,{thing:'cup',kind:'who'});
  add('bell',470,'The bell rope','Pull',pull,{thing:'bell'});
  break;
 }
 return out;
}

// ---- things that stop you --------------------------------------------------------------------------
function walls(g){
 if(g.scene!=='quay')return [];
 const w=[];
 if(g.holds.dog==='BARK'&&g.f.phase!=='night')w.push({x:1510,from:'dog'});
 if(!g.f.dawn&&g.f.phase==='eve')w.push({x:3275,from:'fenn'});
 return w;
}
function bump(g,from){
 if(from==='dog')return L(turn(g,'bumpdog',['A very large dog stands across the whole width of the quay and barks at you. It isn’t angry. It has a job.','The dog barks. You take a step back. The dog looks pleased with both of you.']));
 return L(turn(g,'bumpfenn',['A ladder fills the archway from side to side, with a lamplighter at the top of it.','There’s no way past the ladder.']));
}

// ---- looking --------------------------------------------------------------------------------------
const plain={
 gull:'A gull on a bollard, telling the harbour about itself. KYAAA. You can’t hear yourself think.',
 mast:'A sailing boat with its sail put away. A loose rope swings against the mast. Tink, tink, tink.',
 cat:'You scratch the cat behind the ear. It purrs like a small, contented mill.',
 kettle:'The kettle is boiling. Berit takes it off, pours, fills it and puts it back. She seems to have been doing this for some time.',
 clock:'A tall clock with a painted moon. It ticks, and the pendulum swings. The hands say ten to eight.',
 vane:'A tin cock on top of the gatehouse. It turns this way and that, and squeaks. It has everything a cock needs except the crow.',
 ferry:'The ferry, tied up at both ends, with its engine ticking over so as to be ready.',
 pump:'The town pump, dripping into its trough. Plip.'
};
const odd=(g,t)=>g.holds[t]?`${THINGS[t].act} Out comes ${SOUNDS[g.holds[t]].name}.`:`${THINGS[t].act} Nothing. Not a thing.`;
const lookThing=t=>g=>{
 const own=g.holds[t]===THINGS[t].own;
 return [{t:own&&plain[t]?plain[t]:odd(g,t),play:t}];
};
function lookClock(g){
 if(g.f.phase==='night')return [{t:(g.holds.clock==='TICK'?'Tick, tick, tick. ':odd(g,'clock')+' ')+'The hands say a few minutes past eight, and as you watch, one of them moves.',play:'clock'}];
 const l=lookThing('clock')(g);
 if(nth(g,'clock')>1)l.push({t:'You watch the big hand for a while. It trembles at every swing, like something straining against a string.'});
 return l;
}
function lookFerry(g){
 if(g.f.tea&&g.f.phase!=='night')return L('The ferry lies at its ropes. Osk has shut the engine off.');
 return lookThing('ferry')(g);
}
function lookSea(g){
 if(g.holds.sea==='SEA')return [{t:g.f.phase==='night'?'The sea comes in, and goes out, and says so.':'Surf, all along the stones. How did you not notice it was missing?',play:'sea'}];
 if(g.holds.sea==='DRIP')return [{t:turn(g,'sea',['A slow grey swell comes in out of the fog, rises, topples over and breaks along the whole length of the shore. It goes “plip”.','Another wave, taller than you are, falls down on the rocks. Plip.']),play:'sea'}];
 return [{t:odd(g,'sea'),play:'sea'}];
}
function lookPump(g){
 if(g.holds.pump==='A')return [{t:turn(g,'pump',['A drop falls from the spout into the trough, and sings. A clear, round A, the one above middle C. You are a piano tuner, and you have never met a pump in tune before.','Laaa, says the pump. Dead on pitch.']),play:'pump'}];
 return lookThing('pump')(g);
}
function lookCock(g){
 if(g.holds.cock==='CROW')return [{t:g.f.phase==='night'?'The cock is asleep. Hours to go yet.':'A cock on his perch with his head under his wing. There’s a crow in there somewhere, folded up until morning.'}];
 return [{t:'The cock mutters in his sleep. '+(g.holds.cock?`Out comes ${SOUNDS[g.holds.cock].name}.`:'Nothing comes out.'),play:'cock'}];
}
function lookDog(g){
 const s=g.holds.dog;
 if(s==='BARK')return [{t:g.f.phase==='night'?'The dog barks once, to show it still can, and leans on your leg.':'A very large dog. It barks, and means every word.',play:'dog'}];
 if(s==='SEA')return [{t:'The dog is fast asleep. With every breath, the tide goes out of it and comes back in.',play:'dog'}];
 return [{t:odd(g,'dog')+' The dog looks behind it to see who that was.',play:'dog'}];
}
function listenFog(g){
 const d=drowning(g);
 if(d.length&&g.holds.fog==='WHISTLE'){
  const l=[{t:`You stand at the very end of the pier and listen, out past everything. All you can hear is ${list(d.map(k=>NOISE[k]))}.`}];
  if(g.f.nele)l.push({t:'If all that would only stop, you think. Or be something smaller.'});
  return l;
 }
 if(g.holds.fog==='WHISTLE'){g.f.heard=1;return [{t:turn(g,'whistle',['It’s quiet at last. And there, a long way out, thin as thread: somebody is whistling a waltz.','He’s still whistling. He stops, as if he’s listening for something too. Then he begins again.']),play:'fog'}];}
 return [{t:'You listen. Out in the fog, a long way off, '+(g.holds.fog?`you hear ${SOUNDS[g.holds.fog].name}. It stops, as if startled, and begins again.`:'there’s nothing at all.'),play:'fog'}];
}

// ---- talking --------------------------------------------------------------------------------------
function talkOsk(g){
 if(g.f.phase==='seven')return [say('Osk','Seven! I counted seven. Did you count seven?'),say('Osk','And there’s a light out there, and it’s coming in all wrong.')];
 if(g.f.phase==='night')return [say('Osk',turn(g,'osknight',['Past eight, and I’m late, and I couldn’t care less. We sail when you say so.','Ready to go? No hurry. I’ve found I like there being a next minute.'])),{ask:[['Sail',g=>[{end:1}]],['Not yet',()=>[say('Osk','Take your time. There’s plenty of it now.')]]]}];
 return turn(g,'osk',[
  [say('Osk','That’s you landed. Piano’s at the school, up past the arch. I go back at eight, when the bell rings.'),say('You','It’s ten to.'),say('Osk','Then you’d better look sharp.')],
  [say('Osk','Not eight yet. I keep the engine turning, so as to be ready.'),say('Osk','I’ve had four pots of tea since we tied up. I do like a kettle. I’d follow a kettle anywhere.')],
  [say('Osk','Not eight yet. Long ten minutes, isn’t it?')]
 ]);
}
function talkOskTea(g){return [say('Osk',turn(g,'osktea',['Heard the kettle go. Came at a run. Shut the engine off, it’s only polite.','Another cup, I think. It isn’t eight yet.']))]}
function talkBerit(g){
 if(g.f.phase==='seven')return [say('Berit','Seven. Then where’s eight? The crusts are turning. I can smell it. Where’s eight?')];
 if(g.f.phase==='night')return [say('Berit',turn(g,'beritn',['Gold. Look at them. Thirty loaves, and every one of them gold. I’d started to think I’d forgotten how.','Take one for the boat. Take two. I made them this evening. I made them for about a year.']))];
 return turn(g,'berit',[
  [say('Berit','They come out at eight. They went in at half past seven, and I keep looking, and they’re as pale as curates.')],
  [say('Berit','I’m not one to complain about an oven. But I’ve been through the whole tea caddy waiting for that bread.')],
  [say('Berit','It isn’t eight yet, that’s all it is. It isn’t eight yet.')]
 ]);
}
function talkJory(g){
 const s=g.holds.box;
 if(s==='WALTZ')return [{t:'Jory plays a waltz with his eyes shut. It goes round, and gets to the end, and the end turns out to be the beginning.',play:'box'},say('Jory',g.f.phase==='night'?'Tam’s back! This one’s his, you know. He’s always whistling it.':turn(g,'jory',['Last one. I always stop at eight.','That’s Tam’s, this tune. He whistles it when he rows. I only put the oom-pa-pa in.']))];
 return [{t:odd(g,'box'),play:'box'},say('Jory',turn(g,'jory2',['I’m a bit out of practice.','It’s modern.']))];
}
function talkPell(g){
 if(g.f.phase==='seven')return [say('Pell','Seven. I’m not getting up for seven.')];
 if(g.f.phase==='night')return [{t:'Pell looks at the glasses on the table. He counts them, loses his place, and stops counting.'},say('Pell','I said I’d have one more. I think I’ve had it.')];
 return turn(g,'pell',[
  [{t:'There are forty-one empty glasses on the table in front of Pell.'},say('Pell','Just the one, and then I’m off home at eight.')],
  [say('Pell','Tam’s out in that. Tam Wren. Well, he’ll be all right, he’s got the best ears on this coast. In fog you come home by ear.')],
  [{t:'Forty-two.'},say('Pell','Just the one.')]
 ]);
}
function talkHanne(g){
 if(g.f.phase==='seven')return [say('Hanne','That’s the bell! That’s him with half of what he needs. You can read, can’t you? It’s on the beam.')];
 if(g.f.phase==='night')return [say('Hanne','That’s what it was. It was the sea. I’ve sat here all evening wondering what I couldn’t hear.')];
 return turn(g,'hanne',[
  [say('Hanne','I don’t go out in fog. There’s a reef in the bay called the Teeth. You don’t see it. You hear it, if you’re lucky, and then you keep well to one side.')],
  [say('Hanne','It’s funny tonight. Quiet. Something’s missing, and I can’t think what. Like when you’ve come out without your hat.')],
  [say('Hanne','The way in’s cut on that beam there. My grandfather put it there with a chisel, after he’d needed it.')]
 ]);
}
function talkDorthe(g){
 if(g.f.phase==='night')return [say('Dorthe','Well, somebody will be warm this winter. Several people will. I’d no idea it had got so long.')];
 if(asleep(g))return [{t:'Dorthe has gone to sleep with the needles in her hands and the sea in her ears. She smiles at something.'}];
 return turn(g,'dorthe',[
  [{t:'Dorthe is knitting a scarf. It goes over her knees, across the floor, round the table twice, and into a basket. There’s a second basket.'},say('Dorthe','Good evening. I’m minding Nele until her mother’s done at the tower. Eight o’clock, she said.')],
  [say('Dorthe','No, you can’t go up. She’s to be asleep, and she isn’t, and visitors won’t help.'),say('Dorthe','I don’t need to look round, either. I know that third stair. If it so much as murmurs, I’ll hear it.')],
  [say('Dorthe','I could drop off myself, to be honest. I grew up on the shore. We had the sea to send us to sleep. It’s so quiet up here.')],
  [say('Dorthe','Knit one, purl one. It isn’t eight yet.')]
 ]);
}
function climb(g){
 if(g.f.phase!=='eve'||stairSafe(g)){
  const l=[];
  if(g.f.phase==='eve'&&nth(g,'climb')===1)l.push({t:asleep(g)?'Dorthe sleeps on. You step over the scarf and climb.':g.holds.stair===null?'You put your whole weight on the third stair. It doesn’t say a word. Dorthe’s needles never miss a stitch.':`The third stair gives ${SOUNDS[g.holds.stair].name}. Dorthe nods, and goes on knitting. That’s a sound a house may make.`,play:'stair'});
  l.push({go:['attic',110]});return l;
 }
 if(g.holds.stair==='CREAK')return [{t:'You put one foot on the third stair. Crrreak.',play:'stair'},say('Dorthe','I heard that.'),{t:'She hasn’t even turned round. You take your foot off again.'}];
 return [{t:odd(g,'stair'),play:'stair'},say('Dorthe','That’s not my stair. That’s somebody ON my stair.')];
}
function talkNele(g){
 if(!g.f.nele){g.f.nele=1;return [
  say('Nele','I’m not asleep.'),
  {t:'She is sitting up in bed with her chin on the windowsill. She looks at you, and then at what’s in your hand, and goes red.'},
  say('Nele','That’s my shell. Mama took it off me, and then it was gone.'),
  say('You','Does it always do that? Hold on to things?'),
  say('Nele','Only one at a time. I took a note out of the piano. Miss Amsel was doing scales.'),
  say('You','Did you take anything else?'),
  {t:'Nele looks out of the window for rather a long time.'},
  say('Nele','No.')]}
 return turn(g,'nele',[
  [say('Nele','I’m waiting for Papa. He went out in the Wren after dinner. He’ll be back by eight, he promised, and it isn’t eight yet.'),
   say('Nele','He whistles when he rows, so I’ll know it’s him. You can hear him from the end of the pier. You could if everything down there would just SHUT UP.')],
  [say('Nele','That’s Mama, in the tower window. She rings the bell. See? She’s got her tea.'),
   {t:'Far up in the dusk there’s one lit window, and a woman in it, standing quite still with a cup in both hands.'},
   say('Nele','She never puts it down. I’ve been watching. She must be ever so careful of that cup.')],
  [say('Nele','She won’t open the door to people. She’d open it to Papa.')],
  [say('Nele','I’m still not asleep.')]
 ]);
}
function talkNeleSeven(g){
 const where=g.shell==='SEA'?null:Object.keys(g.holds).find(k=>g.holds[k]==='SEA');
 const w={dog:'in the DOG?',clock:'in the CLOCK?',stair:'on the STAIRS?',piano:'in the PIANO? Miss Amsel will be so cross.',gull:'in that GULL?',cat:'in the CAT?',kettle:'in the KETTLE?',pump:'in the PUMP?'};
 const first=nth(g,'n7')===1;
 const l=first?[
  {t:'Nele is on the quay in her nightshirt and somebody else’s boots.'},
  say('Nele','I did take something else.'),
  say('Nele','Papa says the sea calls him. So I took its voice out, so it couldn’t. And he went anyway. He said it was only work.'),
  say('Nele','It was in the shell. It wasn’t shell noise. It was the sea.')]:[];
 l.push(where?say('Nele',`Where did you put it? ${w[where]?'You put it '+w[where]:'You put it down somewhere, didn’t you?'}`):say('Nele','You’ve got it there. I can hear it. Give it back, please give it back.'));
 return l;
}
function talkNeleNight(g){return [say('Nele',turn(g,'nn',['I’m allowed up. It’s because of circumstances.','You can keep the shell. I don’t think I should have it.','I’m going to be asleep really soon.']))]}
function talkFenn(g){
 if(g.f.phase==='night')return [say('Fenn','On the stroke of eight, every one. Look at that, all the way down to the water. Somebody told me it was morning, you know. I had my slippers on.')];
 return turn(g,'fenn',[
  [say('Fenn','Can’t come through, I’m lighting the lamps.'),say('You','They’re not lit.'),say('Fenn','I light them on the stroke of eight. And I put them out at cockcrow, and then I go home. It isn’t eight yet, so here I am.')],
  [say('Fenn','I’ve a crick in my neck. I’ve never looked forward to cockcrow so much in my life. One good crow, right up here in my ear, and I’d be off this ladder like a boy.')],
  [say('Fenn','It isn’t eight yet. Up here you notice.')]
 ]);
}
function talkAmsel(g){
 const a=g.holds.piano==='A';
 if(a&&!g.f.tuned){g.f.tuned=1;return [
  {t:'Miss Amsel sits down at the piano and plays the waltz from beginning to end. Then she plays the A by itself, for the pleasure of it.',tune:1},
  say('Miss Amsel','There it is. You ARE good. I shall write to everybody.'),
  say('Miss Amsel','I didn’t like to say so in the letter, but I believe it was a pupil.')]}
 if(g.f.phase==='night')return [say('Miss Amsel',a?'I’ve stopped marking. I’m going to play until somebody complains.':'I’m going home. It’s a remarkable thing to be able to say.')];
 return turn(g,'amsel',[
  [say('Miss Amsel','The tuner! Thank goodness. It’s the A above middle C. It isn’t flat, and it isn’t sharp. It’s gone.')],
  [say('Miss Amsel','I said I’d go home at eight. I’ve marked these exercise books eleven times now. I’m sure the spelling is getting worse.')],
  [say('Miss Amsel','It was there on Tuesday. I had little Nele Wren here for scales. She held that shell of hers up to the strings, and the next time I came down on it, nothing.')],
  [say('Miss Amsel','You might keep an ear open for it. It can’t have gone far. It isn’t eight yet.')]
 ]);
}
function playPiano(g){
 const s=g.holds.piano;
 const t=s===null?'You play a waltz. It’s a lovely waltz, with holes in it. Wherever there ought to be an A there’s only the thump of the key.':s==='A'?'You play a waltz, and every note of it is there.':`You play a waltz. Wherever there ought to be an A, there’s ${SOUNDS[s].name}.`;
 const l=[{t,tune:1}];
 if(s==='A'&&!g.f.tuned)return l.concat(talkAmsel(g));
 if(s&&s!=='A')l.push(say('Miss Amsel',turn(g,'wrongA',['That’s very nearly it.','I’m not musical in the way that you are, but no.','Is that how they do it in the city?'])));
 return l;
}
function knock(g){
 const s=g.holds.knocker;
 if(g.f.phase!=='eve'||g.f.open){return [{t:odd(g,'knocker')+(g.f.phase==='night'?' Nobody’s in. She’s down at the water.':' The door’s open already.'),play:'knocker'}]}
 if(s==='WHISTLE'){g.f.open=1;return [
  {t:'You lift the iron ring and let it fall. And the door whistles a waltz.',play:'knocker'},
  {t:'High above you, something stops. Then there are feet on the stairs, a great many stairs, coming down much too fast.'},
  say('A voice','Tam? TAM?'),{t:'Three bolts go back.'},{go:['tower',150]},...meet(g)]}
 if(s==='KNOCK')return [{t:'You knock. It booms away up the inside of the tower.',play:'knocker'},say('A voice, high up',turn(g,'kn',['It isn’t eight yet!','Go away, please. It isn’t eight yet.','I know who it isn’t. Go away.']))];
 return [{t:odd(g,'knocker'),play:'knocker'},say('A voice, high up',turn(g,'kn2',['Very funny! It isn’t eight yet!','Go AWAY.']))];
}
function meet(g){
 g.f.met=1;g.f.given=1;
 return [
 {t:'By the time she has shown you up to the ringing room she has understood that you are nobody she knows. She’s holding a cup against her chest with both hands. She held it all the way down, and all the way up.'},
 say('Marit','That was his whistle.'),
 say('You','It came out of the fog, off the end of the pier. He’s out there now.'),
 say('Marit','He said he’d be back by eight. And at ten to eight the fog came in, and there was no boat, and I had the rope in my hand.'),
 say('Marit','If I ring eight, he’s late. And if he’s late, in that ...'),
 say('Marit','So it isn’t eight. I’ve kept it ten to. I’ve been so careful. As long as it isn’t eight, nothing has happened to him.'),
 {t:'The tea in the cup has a skin on it like a pond. It must have gone cold a very long time ago.'},
 say('You','How does he find his way in, when he can’t see?'),
 {t:'She opens her mouth to tell you. You watch her hear the answer.'},
 say('Marit','By the bell.'),
 say('Marit','Oh, no. Oh, Tam.'),
 {t:'She holds the cup out to you at the full length of her arms.'},
 say('Marit','Take it out. I did it with Nele’s shell, I threw the thing in the sea after, or I meant to. Take it out. And don’t let it touch the saucer.')];
}
function talkMarit(g){
 if(g.f.phase==='seven')return [say('Marit','It isn’t eight till the last one. I can hold a rope. GO.'),say('Marit','He’s steering on the bell and he can’t hear the Teeth. There’s no surf. Why is there no surf?')];
 if(g.holds.bell==='BELL')return [say('Marit','You do it. I’ve got so used to not doing it. Pull, and let it take the rope back up.')];
 if(g.holds.cup==='BELL')return [say('Marit','It’s in the cup. Please. My arms are tired.')];
 if(g.shell==='BELL')return [say('Marit','Now the bell. Hold it up to the bell.')];
 return [say('Marit','Where is it? You had it. It’s a very big sound, you can’t have lost it.')];
}
function talkMaritNight(g){return [say('Marit',turn(g,'mn',['I’ve told him he was a minute late. I’ve told him what I’ll do if he does it again.','It’s ten past, did you see? It just goes, doesn’t it. All by itself.','I finished the tea. It was horrible.']))]}
function talkTam(g){
 const s=g.holds.fog;
 return [say('Tam',turn(g,'tam',['I rowed round and round out there. I thought, any minute now I’ll hear the bell. And it was any minute now for such a long time.','I thought I was whistling to keep my spirits up. It turns out I was being useful.','They tell me you’re a piano tuner. Is it always like this?'])),
  s==='WHISTLE'?{t:'He whistles a bit of the waltz.',play:'fog'}:{t:s?`He purses his lips to whistle, and out comes ${SOUNDS[s].name}. He looks at Nele. Nele looks at you.`:'He purses his lips to whistle, and nothing comes. He looks at Nele. Nele looks at you.',play:'fog'}];
}

// ---- the rope ------------------------------------------------------------------------------------
function pull(g){
 const p=g.f.phase,s=g.holds.bell;
 if(p==='night')return L('It’s rung enough for one evening.');
 if(p==='seven')return [say('Marit','NO. Not till he can hear the rocks.')];
 if(s!=='BELL')return [{t:s==='CLINK'?'You pull. High up in the dark, two tons of bronze swing over, and go “clink”.':odd(g,'bell'),play:'bell'}];
 const S=(n,t)=>({t,fx:'stroke',n});
 const l=[
  {t:'You take hold of the rope beside her hands, and pull.'},
  S(1,'One. It goes out over the roofs like something let off a lead.'),
  S(2,'Two. On the quay, the ferryman stands up.'),
  S(3,'Three. The baker puts her hand to the oven door.'),
  S(4,'Four. In the Patient Eel, the accordion stops in the middle of a bar.'),
  S(5,'Five. Doors are opening all the way down the hill.'),
  S(6,'Six.'),
  Object.assign(S(7,'Seven. And from the window, a long way out, very small in the fog: a light.'),{light:1})];
 if(g.holds.sea==='SEA')return l.concat([{t:'And under the bell, all along the shore, the surf. He’ll have it on his right hand now. You see the light stop, and think, and turn.'}],finale(g,1));
 return l.concat([
  {t:'Marit catches the rope and hangs on it with her whole weight.',do:g=>{g.f.phase='seven';g.f.dawn=1}},
  say('Marit','Stop. Stop! Listen.'),
  say('You','I can’t hear anything.'),
  say('Marit','No. Where’s the surf? He’s coming straight in on the bell, and the Teeth are in between, and he can’t HEAR them.'),
  say('Marit','That was seven. It isn’t eight until the last one, and I can hold a rope. Go. GO!')]);
}
function finale(g,inTower){
 const cup=()=>g.holds.cup;
 return [
  {t:'Eight.',fx:'stroke',n:8},
  {t:'The last stroke goes out over the harbour and doesn’t come back. Somewhere a clock clears its throat. On the hill, a lamp is lit, and then the next.',fx:'lift'},
  {t:'And the fog, which has been standing in the bay all this while like somebody waiting to be told, gets up and goes.'},
  {go:['quay',1290],do:g=>{g.f.phase='night';g.f.dawn=1;g.f.tea=0}},
  {t:'A small boat comes in round the end of the pier, with a lantern in the bow and a man at the oars.',fx:'boat'},
  say('Tam','Am I late?'),
  {t:'Marit looks at him for quite a long time.'},
  say('Marit','A bit.'),
  {t:'Then, for the first time that evening, she puts down her cup.',play:'cup'},
  {t:cup()==='CLINK'?'Clink.':g.holds.cup?`Out comes ${SOUNDS[g.holds.cup].name}. Nobody minds.`:'It makes no sound at all. Nobody minds.'},
  {t:'The ferry will sail when you’re ready. There may still be a few sounds in Sund that aren’t where they belong. It’s up to you whether you do anything about that.'}];
}

// ---- the shell -----------------------------------------------------------------------------------
// The one verb: whatever is in the shell and whatever is in the thing change places.
function canSwap(g,t){
 if(t==='fog'&&g.f.phase!=='night'&&g.holds.fog==='WHISTLE'&&!quiet(g))return `You hold out the shell, but all it can catch from here is ${list(drowning(g).map(k=>NOISE[k]))}.`;
 if(t==='cup'&&!g.f.given)return 'She holds the cup tighter.';
 if(g.f.phase==='night'&&t==='sea')return '“Not that one,” says Nele, from right behind you.';
 if(g.f.phase==='night'&&t==='bell')return 'You think of Marit’s face, and leave the bell its voice.';
 if(g.f.phase==='seven'&&t==='sea'&&g.shell!=='SEA')return 'That isn’t what the sea needs. It needs its own voice.';
 if(!g.shell&&!g.holds[t])return 'There’s nothing in the shell, and nothing here to put in it.';
 return null;
}
function swap(g,t){
 const no=canSwap(g,t);if(no)return [{t:no}];
 const into=g.shell,outof=g.holds[t];
 g.shell=outof;g.holds[t]=into;g.swaps++;
 const first=g.swaps===1;
 let l=[];
 if(t==='sea'&&into==='SEA'){
  if(g.f.phase==='seven')return [{t:'You hold the shell out over the water. For a moment nothing happens.',swap:t},{t:'Then, from the end of the pier to the far side of the bay, the whole sea draws breath.',fx:'surf'},{t:'It breaks on the shore, and it breaks on the Teeth, white and loud and exactly where they are. Out in the fog the light stops. It turns. It keeps the noise on its right.'}].concat(finale(g));
  l=[{t:'You tip the shell towards the water. The next wave comes in, and it roars.',swap:t},{t:g.f.tea?'You hadn’t known how much was missing until it came back.':'“There,” says Osk, down the pier. “I knew there was something.”'}];
 }else l=react(g,t,into,outof);
 l[0].swap=t;
 if(first)l.push({t:`And in the shell, when you hold it to your ear: ${outof?SOUNDS[outof].name:'nothing'}. It isn’t a thing shells usually do.`});
 if(t==='vane'&&into==='CROW'&&!g.f.dawn){g.f.dawn=1;l.push(say('Fenn','Morning? MORNING! Well, thank heaven for that.'),{t:'He comes down the ladder like a boy, folds it under his arm and goes home to bed. The arch is clear.',fx:'fenn'})}
 if(into==='KETTLE'&&HARBOUR.includes(t)&&!g.f.tea&&g.f.phase==='eve'){g.f.tea=1;l.push(say('Osk','Is that a kettle?'),{t:'The ferryman shuts off the engine, wipes his hands and is gone in the direction of the bakery.'})}
 return l;
}
const R={
 'dog:SEA':'The dog opens its mouth, and the sea comes out. It is so surprised that it sits down. It listens to itself breathing, in and out, in and out. Then it puts its head on its paws and is asleep.',
 'dog:TICK':'The dog ticks. It holds perfectly still, in case it’s about to go off.',
 'dog:PURR':'The dog purrs. It looks round to make sure that nobody saw, and creeps behind a barrel.',
 'dog:SCREECH':'The dog screeches like a gull. The gull, on its bollard, looks at the dog with new respect.',
 'dog:KETTLE':'The dog comes to the boil. It seems as worried about it as you are.',
 'dog:CROW':'KOOKAROO, says the dog. Up on the hill the cock shifts in his sleep, like somebody whose name has been called in a dream.',
 'dog:CREAK':'The dog creaks like a stair. It tries again, more carefully. It creaks more carefully.',
 'dog:BARK':'WUFF! says the dog, overjoyed, and gets straight back to work.',
 'dog:BELL':'DONG, says the dog, and falls over.',
 'gull:BARK':'The gull barks. It’s delighted. It has been wanting to say that for years.',
 'gull:PURR':'The gull throws back its head and purrs. It looks at you with real hatred.',
 'gull:TICK':'The gull ticks. A second gull, overhead, changes its mind about landing.',
 'gull:SEA':'The gull opens its beak, and surf pours out. It looks down at the water, and up at you, and you can see it putting something together.',
 'gull:DRIP':'The gull throws back its head, fills its lungs, and goes “plip”.',
 'gull:WHISTLE':'The gull whistles a waltz. From the hill, very faintly, a window goes up. Then nothing. You wish you hadn’t.',
 'gull:A':'The gull sings one perfect A. It has never been so embarrassed.',
 'mast:BARK':'Every time the rope swings, the mast barks. The dog, wherever it is, tries to remember if it said that.',
 'mast:PURR':'The rope swings against the mast, and the whole boat purrs at its moorings.',
 'mast:TICK':'Tick, goes the mast. Tick. It suits it.',
 'ferry:PURR':'The ferry purrs. Osk, if you asked him, would say it always had.',
 'ferry:BARK':'The ferry barks at its ropes, once per cylinder.',
 'ferry:TICK':'The ferry ticks over. You’re rather pleased with that.',
 'ferry:SEA':'The ferry sounds like the sea and the sea doesn’t. That can’t be right.',
 'sea:BARK':'A long grey wave comes in from the fog, breaks on the rocks, and barks.',
 'sea:SCREECH':'The sea screeches. Every wave. All of it.',
 'sea:CHUG':'The whole sea begins to chug, as if somebody were about to move it.',
 'sea:PURR':'The sea comes in and rubs itself along the wall, purring.',
 'sea:TICK':'Tick, says the sea, falling on the stones. Tick.',
 'cat:SEA':'You scratch the cat, and somewhere inside it a tide comes in. Berit yawns so hard she has to hold on to the table.',
 'cat:BARK':'The cat barks. There’s a terrible silence.',
 'cat:CHUG':'The cat ticks over like a ferry. Flour rises gently from the sack.',
 'cat:PURR':'The cat takes its purr back as though it had only lent it to you.',
 'cat:KETTLE':'The cat comes to the boil. Berit starts looking for a cup.',
 'cat:CROW':'The cat crows. Berit looks at the window, and at the oven, and at the cat.',
 'kettle:PURR':'The kettle purrs as it boils. Berit pats it.',
 'kettle:BARK':'The kettle barks. “It’s ready,” says Berit, who has had a long evening.',
 'kettle:CROW':'The kettle crows. “Is it that time?” says Berit. She looks into the oven. It is not that time.',
 'kettle:SEA':'The sea boils in the kettle. Berit says she’s heard of that, in stories, and it was never good news.',
 'box:BARK':'Jory squeezes, and the accordion barks in three-four time. Somebody claps.',
 'box:SEA':'Jory pulls the accordion open, and the tide goes out. He pushes it shut, and the tide comes in. Hanne puts down her glass and says, slowly, “What IS that?”',
 'box:SCREECH':'Jory squeezes, and there’s a screech like a gull’s. “That’s how he usually plays it,” says Pell.',
 'box:CHUG':'The accordion chugs. Pell gets up to catch the ferry, and sits down again.',
 'box:WALTZ':'Oom-pa-pa. The whole room breathes out.',
 'clock:SEA':'The pendulum swings out, and swings back, and the sea goes with it. “Oh,” says Dorthe. “Oh, listen to that.” Her needles slow down, and stop.',
 'clock:CREAK':'The clock creaks. “I HEARD that,” says Dorthe, and turns right round in her chair to keep an eye on the clock.',
 'clock:BARK':'The clock barks. It’s ten to eight, and all’s not well.',
 'clock:WHISTLE':'The clock whistles a waltz. There’s a thump overhead, and bare feet running. “Papa?” says a voice at the top of the stairs. And then, “Oh.” You wish you hadn’t.',
 'stair:WHISTLE':'The third stair whistles a waltz. There’s a thump overhead, and bare feet running. “Papa?” says a voice. And then, “Oh.” You wish you hadn’t.',
 'stair:SEA':'You try the third stair with your foot, and it sighs like a beach. “Oh,” says Dorthe. “Oh, listen to that.” Her needles slow down, and stop.',
 'stair:TICK':'You try the third stair. Tick, it says. Dorthe goes on knitting. That’s a sound a house may make.',
 'stair:PURR':'You try the third stair, and it purrs. “Puss, puss,” says Dorthe, not looking round.',
 'cock:SEA':'The sea washes in and out of the sleeping cock. His hens lean on each other like boats.',
 'cock:CROW':'You give the cock back his crow. He tucks it away under his wing without waking.',
 'pump:DRIP':'Plip, says the pump, and looks more like a pump at once.',
 'pump:BARK':'The pump barks into its trough. The echo barks back.',
 'pump:SEA':'One drop falls into the trough, and it sounds like the end of a long voyage.',
 'vane:CROW':'The tin cock swings round in the wind, and for the first time in its life it crows.',
 'vane:SEA':'The weathercock turns, and there’s surf on the roof.',
 'vane:BARK':'The tin cock turns in the wind and barks. “Down, boy,” says the lamplighter, without looking.',
 'knocker:WHISTLE':'The iron ring stirs on its hinge, and hums the beginning of a waltz. You hold on to it to keep it still. It wants knocking.',
 'bell:BELL':'You hold the shell up to the bronze, and it goes home. You feel it more than hear it. The whole tower stands up straighter.',
 'cup:CLINK':'You give the cup back its clink. Marit holds it by the handle now, like anybody would.',
 'fog:WHISTLE':'Out goes the whistle, over the water.'
};
function react(g,t,into,outof){
 if(t==='cup'&&outof==='BELL')return [{t:'You hold the shell to the rim of the cup. The surface of the tea shivers, and goes flat. The shell is suddenly very heavy.'},say('Marit','I’d stopped noticing what it weighed.')];
 if(t==='fog'&&outof==='WHISTLE'&&g.f.phase!=='night'){g.f.heard=1;return [{t:'You hold the shell out over the end of the pier until the last of the whistling has gone into it. '+(into?`Far out in the fog, a surprised silence. Then ${SOUNDS[into].name}.`:'Far out in the fog, a surprised silence.')},{t:'You know somebody who ought to hear this. You know a door that ought to, anyway.'}]}
 if(t==='knocker'&&into==='WHISTLE'&&g.f.phase!=='eve')return [{t:'The iron ring hums the beginning of a waltz.'}];
 if(g.f.phase==='night'&&t==='fog')return [{t:into==='WHISTLE'?'Tam gets his whistle back, and tries it at once. Nele hides her face in his coat.':`Tam purses his lips. ${into?'Out comes '+SOUNDS[into].name+'.':'Nothing.'} He seems to like it.`}];
 if(into==='BELL'&&t!=='bell'&&t!=='cup')return [{t:R[t+':BELL']||`DONG. One stroke of a great bell, out of ${({gull:'a gull',cat:'a cat',cock:'a sleeping cock',kettle:'a kettle',pump:'a pump',box:'an accordion'})[t]||'quite the wrong place'}. All over town people look up and begin to count, and get as far as one.`}];
 if(into&&R[t+':'+into]&&!(g.f.phase!=='eve'&&/Dorthe|Papa|lamplighter/.test(R[t+':'+into])))return [{t:R[t+':'+into]}];
 if(into==='CROW'&&!g.f.dawn&&g.scene==='quay')return [{t:odd(g,t)+' Up under the arch the lamplighter lifts his head, listens, and decides that he imagined it. Too far off.'}];
 if(into==='KNOCK'&&!['knocker','bell','cup'].includes(t)&&g.scene!=='quay')return [{t:odd(g,t)+' “Come in!” says '+({bakery:'Berit',inn:'Pell',house:'Dorthe',school:'Miss Amsel',tower:'Marit'})[g.scene]+'.'}];
 if(into===THINGS[t].own)return [{t:odd(g,t)+' That’s better.'}];
 if(!into)return [{t:({dog:'The dog barks, and nothing comes out. It looks at the ground around its feet, in case it’s dropped it.',gull:'The gull screams in perfect silence. All round the harbour, shoulders come down.',cat:'The cat goes on purring, but only the outside of it.',box:'Jory plays on without a sound, his eyes shut. The feet under the table keep time.',clock:'The pendulum swings and doesn’t tick.',ferry:'The ferry shakes quietly at its ropes.'})[t]||odd(g,t)}];
 return [{t:odd(g,t)}];
}
function ear(g){
 if(!g.shell)return 'Nothing in it. Though if you hold it close enough and wait ... no. Nothing. Or very nearly.';
 return SOUNDS[g.shell].ear;
}

// ---- thinking: a nudge first, and the plain answer if you ask again in the same place ---------------
function hintKey(g){
 const p=g.f.phase;
 if(p==='night')return 'night';
 if(p==='seven')return g.shell==='SEA'?'seven2':'seven';
 if(!g.f.dogpast&&g.holds.dog==='BARK')return 'dog';
 if(g.f.met)return g.holds.bell==='BELL'?'rope':'bell';
 if(g.shell==='WHISTLE'||Object.values(g.holds).includes('WHISTLE')&&g.holds.fog!=='WHISTLE')return g.f.dawn?'door':'fenn';
 if(!g.f.nele)return 'nele';
 if(!g.f.dawn)return 'fenn';
 return quiet(g)?'fog':'quiet';
}
const HINTS={
 dog:['That dog has a job, and the job is mostly noise. What would it be without the noise?','Stand by the dog and press the shell button. The bark goes into the shell, and the dog gets the sea.'],
 nele:['There’s a light in the top window of the narrow house on the square. Somebody’s awake up there. Dorthe listens for the third stair, so perhaps it could say something else.','Take the tick out of Dorthe’s clock and put it on the stairs. Or let Dorthe hear the sea, and she’ll nod off.'],
 fenn:['The lamplighter goes home when he hears a cock crow, up close. There’s a real cock in the square, and a tin one right over his head.','Take the crow from the sleeping cock and give it to the weathercock on the gatehouse.'],
 quiet:g=>['Nele says you can hear her father from the end of the pier, if only it were quieter there. Small sounds don’t drown anything out.',`Still too loud down there: ${list(drowning(g).map(k=>NOISE[k]))}. Bring something soft, like the tick, the purr, the creak, the squeak or the note from the pump, and swap. The ferryman, by the way, would follow a kettle anywhere.`],
 fog:['It’s quiet on the harbour now. Go to the end of the pier and listen.','Use the shell at the far left end of the pier, and catch the whistle.'],
 door:['Marit won’t open the tower to just anybody. She’d open it to Tam.','Put the whistle in the knocker on the tower door, and then knock.'],
 bell:['The bell’s voice is in Marit’s cup. The bell itself is only a few steps away.','Swap the shell with the cup, then with the bell rope.'],
 rope:['The bell has its voice back.','Pull the rope.'],
 seven:g=>['“Bell dead ahead, and the surf on your right.” He has the bell. Think back: what was in the shell when you found it, and where did you leave it?',`The sea’s voice is in ${({dog:'the dog',clock:'Dorthe’s clock',stair:'Dorthe’s stairs',cat:'the baker’s cat',kettle:'the baker’s kettle',piano:'the piano',pump:'the pump',gull:'the gull',mast:'the mast',ferry:'the ferry',cock:'the cock',vane:'the weathercock',box:'the accordion',knocker:'the tower knocker',cup:'Marit’s cup',fog:'the fog, off the end of the pier'})[Object.keys(g.holds).find(k=>g.holds[k]==='SEA')]||'the shell'}. Fetch it, and give it back to the sea at the pier.`],
 seven2:['You have the sea in your hand.','Take the shell to the sea, at the pier, and give it back.'],
 night:g=>{const h=home(g);return [h===TOTAL?'Every sound in Sund is where it belongs. Osk is waiting by the ferry.':`${h} of the ${TOTAL} sounds in Sund are where they belong. You could see to the rest, or leave them. Osk sails when you say so.`,h===TOTAL?'Talk to Osk to sail home.':'Not where they belong: '+list(Object.keys(THINGS).filter(k=>g.holds[k]!==THINGS[k].own).map(k=>({fog:'Tam',box:'the accordion',vane:'the weathercock',cup:'Marit’s cup',stair:'the stairs',knocker:'the tower knocker'})[k]||'the '+k))+'.']}
};
function hint(g){
 const k=hintKey(g),h=typeof HINTS[k]==='function'?HINTS[k](g):HINTS[k];
 const again=g.lastHint===k;g.lastHint=k;
 return h[again?1:0];
}
const TOTAL=Object.keys(THINGS).length;
const home=g=>Object.keys(THINGS).filter(k=>g.holds[k]===THINGS[k].own).length;

// ---- the crossing home -----------------------------------------------------------------------------
const KEEP={
 DRIP:'One small drip. On hot days, in the city, it’s surprisingly good company.',
 A:'An A, the one above middle C. You’ll never need a tuning fork again. Somewhere behind you a piano has a hole in it.',
 BARK:'A bark. Nobody will ever break into your house.',SCREECH:'A gull. You can’t think what came over you.',
 TINK:'Tink, tink, tink. For the rest of your life, whenever you like, you can be in a harbour at night.',
 CHUG:'A ferry engine. It takes you a moment to notice that the boat under you is making no sound at all.',
 WHISTLE:'A man whistling a waltz as he rows home. You ought to have given that one back. You think you’ll be on the morning boat.',
 CROW:'Cockcrow. They’ll be sleeping late in Sund.',PURR:'A purr. The baker’s cat won’t forgive you, but then it was never going to.',
 KETTLE:'A kettle, just coming to the boil. You feel at home already.',WALTZ:'A waltz. You dance a little, since nobody’s looking.',
 CREAK:'The creak of a stair. In Sund, a child can now go up and down at night as often as she likes.',
 TICK:'The tick of a clock. Each one is followed by another. You’d never noticed what good news that is.',
 KNOCK:'Two knocks. Come in, you say, to the whole dark sea.',CLINK:'The clink of a cup being put down. You think you know what it means now, that sound. It means that she’s stopped waiting.',
 SQUEAK:'Eek. You’re not sure why you kept this one. Somebody had to.',
 BELL:'The bell.',SEA:'The sea.'
};
function epilogue(g){
 const l=['The ferry backs out past the end of the pier. The lamps of Sund get smaller, all in a row, and the bell strikes nine behind you as if it were nothing.'];
 const wrong=Object.keys(THINGS).filter(k=>g.holds[k]!==THINGS[k].own&&g.holds[k]);
 const order=['fog','dog','piano','cock','gull','stair','cup','box','ferry','clock','cat','pump','mast','vane','kettle','knocker'];
 wrong.sort((a,b)=>order.indexOf(a)-order.indexOf(b));
 if(wrong.length)l.push('They’ll tell you in Sund that nothing much has changed since.');
 wrong.slice(0,5).forEach(k=>l.push(THINGS[k].ever(SOUNDS[g.holds[k]].name)));
 if(g.holds.piano==='A')l.push('At the school, somebody is playing a waltz, and every note of it is there.');
 l.push('When the lights have gone, you take the shell out of your pocket.');
 if(g.shell)l.push('You hold it to your ear. '+KEEP[g.shell]);
 else l.push(home(g)===TOTAL?'It’s empty. You gave everything back. You hold it to your ear anyway, as everybody does.':'It’s empty. You hold it to your ear anyway, as everybody does.','The sea.');
 return l;
}
const OPENING=['The ferry to Sund ties up at ten to eight in the evening, in thick fog. You’ve come to tune a piano.','On the landing steps somebody has dropped a shell. You pick it up and hold it to your ear, as everybody does.','The sea.'];

const api={SOUNDS,THINGS,SCENES,TOTAL,OPENING,newGame,spots,walls,bump,swap,canSwap,ear,hint,home,epilogue,quiet,drowning,sounding,asleep,stairSafe};
if(typeof module!=='undefined')module.exports=api;else root.Story=api;
})(this);
