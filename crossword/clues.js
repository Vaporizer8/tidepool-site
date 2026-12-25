// The clues of "Not what it says", with their workings, and the rules that check them.
// Markup: [definition]  (letters are made from this)  *signal*  anything else only joins the two halves.
// src: [[words in the clue, the letters they give], ...]   from: where a hidden answer starts   every: take each 2nd letter
(function(root){
const TRICKS={
 double:['Two meanings','No tricks with letters. Both halves are honest definitions, of two different meanings of one word.'],
 hidden:['In plain sight','The answer is already printed in the clue, letter after letter, running across the spaces. The signal says to take only part of what you see.'],
 anagram:['Shuffled','The right letters, in the wrong order. The signal is a word for disorder, change or damage, and the letters sit right beside it.'],
 charade:['Bit by bit','Short words set one after another, like charades. Each piece of the clue gives a piece of the answer, usually in order.'],
 container:['One inside the other','One word goes round another. The signal is a word like around, holding, covering or eaten by.'],
 reversal:['Back to front','A word read the other way. The signal turns, returns or sends something back.'],
 sound:['Say it aloud','The answer sounds like something else. The signal is about hearing or speaking.'],
 picked:['Picked letters','Only some letters count: the first of each word, or every other one. The signal says which.']};

const LESSONS=[
 {a:'RELATED',t:'double',c:'[Told] [like a cousin]',
  ask:'This one is all definition, twice over. Find one word that means the left side and also means the right side.',
  why:'You can relate a story, and you can be related to a cousin. The sentence about gossip was never there.'},
 {a:'OTTER',t:'hidden',c:'[Swimmer] *in* (hot terrain)',src:[['hot terrain','HOTTERRAIN']],from:1,
  ask:'The left side is what the answer means. Now stop reading the right side as words. It’s a row of letters, and the swimmer is in it.',
  why:'It sits across the gap: h-OT TER-rain. The little word “in” was the whole instruction.'},
 {a:'SEASIDE',t:'anagram',c:'(Disease) *spreads* to [the beach]',src:[['disease','DISEASE']],
  ask:'The right side is the meaning this time. On the left, “spreads” is the signal: spread the letters of DISEASE about until they mean the beach.',
  why:'Seven letters in, the same seven letters out. Look for a word of disorder with exactly the right number of letters next to it.'},
 {a:'DAMAGED',t:'charade',c:'(Dam), (old) and [in bad repair]',src:[['dam','DAM'],['old','AGED']],
  ask:'Build the answer in two pieces: the first word of the clue as it stands, then another word for “old”.',
  why:'DAM and AGED. Now and then a word in a clue simply means itself, which is the last thing anyone suspects.'},
 {a:'CHEAT',t:'container',c:'(He)’s *eaten by* (cat): [what a swindle]!',src:[['he','HE'],['cat','CAT']],
  ask:'Take it literally. Put HE inside CAT and look at what you’ve got.',
  why:'C(HE)AT. Punctuation is there for the story only, so the colon, the apostrophe and the exclamation mark can all be ignored.'},
 {a:'REGAL',t:'reversal',c:'(Beer) *sent back*, [fit for a king]',src:[['beer','LAGER']],rev:true,
  ask:'Think of a kind of beer. Then send it back, letter by letter.',
  why:'LAGER, returned. Here the clue gives you a word to think of first, and the trick comes after.'},
 {a:'WHALE',t:'sound',c:'(Cry) *out loud* for [giant of the sea]',src:[['cry','WAIL']],
  ask:'A word for “cry” that, said out loud, is also something enormous.',
  why:'WAIL, spoken, is WHALE. “Cry out loud” looks like one thought, and the cut goes right through it: cry, then out loud.'},
 {a:'END',t:'picked',c:'*Leaders of* (every nation decide) to [stop]',src:[['every nation decide','EVERYNATIONDECIDE']],pick:[0,5,11],
  ask:'What is the leader of a word? Its first letter.',
  why:'Every Nation Decide. First letters are the easiest thing in the world to walk past. It may be worth remembering that.'}];

// B marks a black square. Every row and column reads the same after half a turn.
const GRID=['SUSTAIN#PAL','A#E#S#E#A#E','TRANSLATION','I#####R#N#I','NAMED#EATEN','##A#O#S#E##','RISEN#TIDAL','A#O#A#####I','PUNCTUATION','I#R#E#I#C#E','DRY#DELAYED'];

const ACROSS=[
 {n:1,a:'SUSTAIN',t:'container',c:'[Bear] (mark) *on both sides of* (America)',src:[['mark','STAIN'],['America','US']],
  why:'S(US)TAIN: a STAIN with the US in the middle. To bear a weight is to sustain it, so there never was an animal.'},
 {n:5,a:'PAL',t:'reversal',c:'*U-turn on* (lap) reveals [friend]',src:[['lap','LAP']],rev:true,
  why:'LAP, driven the other way.'},
 {n:7,a:'TRANSLATION',t:'anagram',c:'[The same in other words]: (“Latin’s no art”), *badly put*',src:[['Latin’s no art','LATINSNOART']],
  why:'All eleven letters of LATIN’S NO ART, put differently. It’s the clue I was most pleased to find.'},
 {n:8,a:'NAMED',t:'anagram',c:'[Identified]: (amend) *if incorrect*',src:[['amend','AMEND']],
  why:'AMEND, gone wrong. The clue is dressed up as a line on a form.'},
 {n:11,a:'EATEN',t:'hidden',c:'(Meat entrée), *partly* [consumed]',src:[['meat entrée','MEATENTREE']],from:1,
  why:'m-EAT EN-trée. Accents don’t count in an English grid.'},
 {n:12,a:'RISEN',t:'anagram',c:'*Erratic* (siren) has [gone up]',src:[['siren','SIREN']],
  why:'SIREN, behaving erratically.'},
 {n:13,a:'TIDAL',t:'hidden',c:'(Anti-Dalí) *up to a point*, [coming and going]',src:[['anti-Dalí','ANTIDALI']],from:2,
  why:'an-TI-DAL-í, only up to a point. I couldn’t leave the tide out of it.'},
 {n:15,a:'PUNCTUATION',t:'anagram',c:'(Nation cut up) *badly* by [dots and dashes]',src:[['nation cut up','NATIONCUTUP']],
  why:'NATION CUT UP, rearranged. Dots and dashes suggest Morse. They only mean what they are on this page.'},
 {n:18,a:'DRY',t:'double',c:'[Towel down], [needing rain]',
  why:'A verb and an adjective: to dry yourself, and to be dry.'},
 {n:19,a:'DELAYED',t:'anagram',c:'(Epidemic’s first), (deadly) *spread* [held up]',src:[['Epidemic’s first','E'],['deadly','DEADLY']],
  why:'The first letter of Epidemic, added to DEADLY, and then spread about. Two tricks in one clue.'}];
const DOWN=[
 {n:1,a:'SATIN',t:'charade',c:'[Very smooth stuff] (modelled) (at home)',src:[['modelled','SAT'],['at home','IN']],
  why:'A model who sat for a painter modelled, so SAT. If you’re at home you’re IN.'},
 {n:2,a:'SEA',t:'sound',c:'(Eyes do it), *by the sound of* [the waves]',src:[['eyes do it','SEE']],
  why:'What eyes do is SEE, and it sounds like SEA.'},
 {n:3,a:'ASS',t:'picked',c:'*Regular* (lapses) make [a fool]',src:[['lapses','LAPSES']],pick:[1,3,5],
  why:'Regular means at regular intervals: l-A-p-S-e-S, every second letter.'},
 {n:4,a:'NEAREST',t:'anagram',c:'You want an (eastern) *resort* [closest to home]',src:[['eastern','EASTERN']],
  why:'EASTERN, re-sorted. A resort is a favourite hiding place: read it as re-sort and the holiday is over.'},
 {n:5,a:'PAINTED',t:'charade',c:'[Worked like Vermeer] and (hurt) (little Edward)',src:[['hurt','PAIN'],['little Edward','TED']],
  why:'PAIN (a hurt), then TED (short for Edward). No Edwards were harmed.'},
 {n:6,a:'LENIN',t:'anagram',c:'*Ordering* (linen) for [a revolutionary]',src:[['linen','LINEN']],
  why:'LINEN, put into a different order.'},
 {n:9,a:'MASONRY',t:'anagram',c:'*Result of* (my arson) *spreading* in [brickwork]',src:[['my arson','MYARSON']],
  why:'MY ARSON, spreading. I would like it noted that this is only a clue.'},
 {n:10,a:'DONATED',t:'container',c:'[Didn’t keep] (old-fashioned) *covers* (on)',src:[['old-fashioned','DATED'],['on','ON']],
  why:'D(ON)ATED: DATED covers ON. If you donated it, you didn’t keep it.'},
 {n:12,a:'RAPID',t:'charade',c:'[Over in a flash]: (knock), then (papers)',src:[['knock','RAP'],['papers','ID']],
  why:'A knock on the door is a RAP, and your papers are your ID.'},
 {n:14,a:'LINED',t:'container',c:'(Fibbed) *about* (name), [like notepaper]',src:[['fibbed','LIED'],['name','N']],
  why:'LI(N)ED. “About” often means around, and N stands for name, as it does on many forms.'},
 {n:16,a:'AIL',t:'sound',c:'*I hear* (beer) is [trouble]',src:[['beer','ALE']],
  why:'ALE, heard. As a verb, trouble: “what ails you?” is “what troubles you?”'},
 {n:17,a:'ICY',t:'sound',c:'[Treacherous]? (I see why), *you say*',src:[['I see why','I SEE WHY']],
  why:'Say the three letters I, C, Y out loud.'}];

// clue text cut into [kind, text] parts; kinds: d definition, w letters come from here, s signal, j joining words
function parts(c){const out=[];c.split(/(\[[^\]]*\]|\([^)]*\)|\*[^*]*\*)/).forEach(p=>{if(!p)return;
 const k={'[':'d','(':'w','*':'s'}[p[0]];out.push(k?[k,p.slice(1,-1)]:['j',p]);});return out;}
const plain=c=>parts(c).map(p=>p[1]).join('');
// which gaps between words separate the definition from the rest (gap i comes after word i)
function cuts(c){const ps=parts(c);let lastA=0,firstB=null,pos=0,side=null;
 for(const [k,t] of ps){if(k!=='j'){const s=k==='d'?'d':'w';
   if(side===null)side=s;
   if(firstB===null&&(s!==side||(s==='d'&&lastA))){firstB=pos;}
   if(firstB===null)lastA=pos+t.length;}
  pos+=t.length;}
 const txt=plain(c),ok=[];let i=0;
 for(const m of txt.matchAll(/ /g)){if(m.index>=lastA&&m.index<firstB)ok.push(i);i++;}
 return ok;}
// where each letter of the answer comes from, as indexes into all source letters; null when nothing moves
function route(q){if(!q.src||q.t==='sound')return null;
 const L=q.src.map(s=>s[1]).join(''),n=q.a.length;
 if(q.pick)return q.pick;
 if(q.from!=null)return [...q.a].map((_,i)=>q.from+i);
 if(q.rev)return [...L].map((_,i)=>L.length-1-i);
 if(q.t==='charade')return [...L].map((_,i)=>i);
 if(q.t==='container'){let A=0,B=q.src[0][1].length,inner=1;
  if(q.src[0][1].length<q.src[1][1].length)inner=0;
  const oStart=inner?0:B,oLen=q.src[inner?0:1][1].length,iStart=inner?B:0,iLen=q.src[inner][1].length;
  for(let k=1;k<oLen;k++){const r=[];for(let j=0;j<k;j++)r.push(oStart+j);for(let j=0;j<iLen;j++)r.push(iStart+j);for(let j=k;j<oLen;j++)r.push(oStart+j);
   if(r.map(x=>L[x]).join('')===q.a)return r;}
  return [];}
 const used=new Set();return [...q.a].map(ch=>{for(let i=0;i<L.length;i++)if(L[i]===ch&&!used.has(i)){used.add(i);return i;}return -1;});}
// numbering and entries, worked out from the grid alone
function entries(){const R=GRID.length,C=GRID[0].length,b=(r,c)=>r<0||c<0||r>=R||c>=C||GRID[r][c]==='#',out=[];let n=0;
 for(let r=0;r<R;r++)for(let c=0;c<C;c++){if(b(r,c))continue;
  const A=b(r,c-1)&&!b(r,c+1),D=b(r-1,c)&&!b(r+1,c);if(!A&&!D)continue;n++;
  for(const [yes,dir,dr,dc] of [[A,'across',0,1],[D,'down',1,0]]){if(!yes)continue;const cells=[];
   for(let y=r,x=c;!b(y,x);y+=dr,x+=dc)cells.push(y*C+x);out.push({n,dir,cells});}}
 return out;}
const api={TRICKS,LESSONS,GRID,ACROSS,DOWN,parts,plain,cuts,route,entries};
if(typeof module!=='undefined')module.exports=api;else root.CW=api;
})(this);
