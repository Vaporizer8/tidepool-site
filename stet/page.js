import{hand}from'./scribe.js';
import{SLIPS,judge,drawing}from'./desk.js';
import{index,strokes,cuts}from'./minims.js';
const $=id=>document.getElementById(id);
const esc=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const cite=a=>`<sup>${a.map(n=>`<a href="#s${n}">${n}</a>`).join(' ')}</sup>`;
$('title').innerHTML=hand('stet',{top:-15,bottom:2,write:true,alt:'Stet'});

// ---- the desk
const got=SLIPS.map(()=>null);let at=0;
function show(i,focus){at=i;const s=SLIPS[i],g=got[i],el=$('slip');
 if(!g){el.innerHTML=`<p class="ask">${s.ask}</p><div class="sheet">${drawing(s,false)}</div>
  <form><label><input type="text" id="read" aria-label="What does it say?" placeholder="What does it say?" maxlength="40" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"></label><button class="main">Copy it</button><button type="button" class="quiet" id="pass">${s.nobtn||'I can’t read it'}</button></form>`;
  el.querySelector('form').onsubmit=e=>{e.preventDefault();const t=$('read').value.trim();if(!t){$('read').focus();return}answer(judge(s,t),t)};
  $('pass').onclick=()=>answer(s.none?'none':'pass','');
  if(focus)$('read').focus({preventScroll:true});
 }else{
  const said=g.t?`You wrote “${esc(g.t)}”. `:'';
  const v={same:said+s.same,right:said+s.right,none:s.none,new:said+'That’s a new one. Give it a few centuries.',pass:'Nor could they, but they had to write something.'}[g.k];
  const last=got.every(Boolean),nx=got.findIndex((x,j)=>!x&&j>i),to=nx<0?got.findIndex(x=>!x):nx;
  el.innerHTML=`<p class="verdict" tabindex="-1" id="v">${v}</p><div class="sheet">${drawing(s,true)}</div>
  ${s.typed?'':`<p class="key"><span class="was">above: what was written</span><span class="got">below: what was read</span></p>`}
  <p>${s.story}${cite(s.src)}</p>
  <div class="facts"><p><b>${s.fate==='stet'?`Stet.</b> We still say <i>${s.word}</i>.`:'Dele.</b> This one was struck out in the end.'}</p><p><b>${s.sure}.</b> ${s.why}</p></div>
  <div class="go">${last?'':`<button class="main" id="next">Next slip</button>`}<button class="quiet" id="again">Copy this one again</button></div>`;
  if(!last)$('next').onclick=()=>{show(to,matchMedia('(pointer:fine)').matches);settle()};
  $('again').onclick=()=>{got[i]=null;show(i,true)};
  if(focus)$('v').focus({preventScroll:true})}
 $('done').innerHTML=SLIPS.map((x,j)=>`<li><button data-i="${j}" aria-current="${j===i}" ${got[j]?`class="${x.fate}"`:`aria-label="Slip ${j+1}"`}>${got[j]?x.word:j+1}</button></li>`).join('');
 const n=got.filter(Boolean).length,m=got.filter(x=>x&&x.k==='same').length;
 $('tally').textContent=n<SLIPS.length?'':m?`That’s the pile done. You repeated ${m} of history’s ten mistakes${m>6?', which makes you a perfectly good medieval copyist.':'.'} Eight of the ten words are still in use.`:'That’s the pile done, and you didn’t repeat a single one. Eight of these words wouldn’t exist if you’d had the job.'}
function settle(){const r=$('slip').getBoundingClientRect();if(r.top<0||r.top>innerHeight*.6)$('slip').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})}
function answer(k,t){got[at]={k,t};show(at,true);settle()}
$('done').onclick=e=>{const b=e.target.closest('button');if(b){show(+b.dataset.i);settle()}};
show(0);

// ---- the minims
let I=null,W=null;
import('./words.js').then(({WORDS})=>{W={en:WORDS.en.split(' '),nl:WORDS.nl.split(' ')};I={en:index(W.en),nl:index(W.nl)};draw();
 const k=l=>I[l].families.reduce((a,f)=>a+f.length,0);
 $('sum').innerHTML=`I ran every common word through this. Of about ${Math.round(W.en.length/1000)},000 English words with a minim in them, ${k('en')} have at least one exact double, and of ${Math.round(W.nl.length/1000)},000 Dutch ones, ${k('nl')} do. That’s fewer than I expected. The long doubles are the lucky finds: <i>superstitious</i> and <i>superstitions</i>, <i>inaudible</i> and <i>mandible</i>, <i>miniature</i> and <i>immature</i>.`});
$('chips').innerHTML=['unite','month','nuclear','animal','minimum','niet','vermeld','onder'].map(w=>`<button>${w}</button>`).join('');
$('chips').onclick=e=>{if(e.target.tagName==='BUTTON'){$('w').value=e.target.textContent;draw()}};
$('w').oninput=draw;$('joins').onchange=draw;
function draw(){const w=$('w').value.toLowerCase().normalize('NFD').replace(/ĳ/g,'ij').replace(/[^a-z]/g,'');
 $('ink').innerHTML=w?hand(w.replace(/s(?!$)/g,'ſ'),{joins:$('joins').checked,scale:w.length>12?4.6:7,alt:w+' in a gothic hand',top:-17,bottom:6}):'';
 const runs=(strokes(w).match(/\d+/g)||[]).map(Number),big=Math.max(0,...runs),ways=runs.reduce((a,n)=>a*cuts(n),1);
 $('count').textContent=!w?'':!big?'No minims in this one. It’s safe.':big<2?'Only single strokes here. They’re safe.':`Longest row: ${big} strokes. Cut up differently, the ink could be ${ways.toLocaleString('en')} different strings of i, n, u and m.`;
 if(!I)return;
 $('twins').innerHTML=!w?'':[['en','English'],['nl','Dutch']].map(([l,n])=>{const a=I[l].same(w),b=I[l].near(w).slice(0,8);
  return`<div lang="${l}"><h3 lang="en">Same ink in ${n}</h3><p>${a.length?a.join(', '):'–'}</p>${b.length?`<p class="near"><span lang="en">One crossbar or nub away:</span> ${b.join(', ')}</p>`:''}</div>`}).join('')}
draw();

// ---- the ear
const EAR=[['a','adder','an adder','a nadder','English. The old word is <i>nadder</i>.','r'],['ee','adder','een adder','een nadder','Dutch, the same snake. Older Dutch <i>nadre</i>.','r'],['a','apron','an apron','a napron','English. Related to <i>napkin</i>.','r'],
 ['ee','arrenslee','een arrenslee','een narrenslee','Dutch for a horse sleigh. It was a <i>narrenslee</i> first.','r'],['a','ekename','an ekename','a nekename','English, the other way round: an extra name, which became a <i>nickname</i>.','l'],['ee','onkel','een onkel','een nonkel','Flemish, the other way round: uncle, from French <i>oncle</i>.','l']];
const side=EAR.map(e=>e[5]==='r'?'l':'r');   // start with today's division
const ear=()=>EAR.forEach((e,i)=>{const b=$('ear').children[i],s=side[i],old=s===e[5];b.querySelector('b').className=s;
 b.querySelector('button').setAttribute('aria-label',(s==='l'?e[2]:e[3])+(old?', the original':', the mistake')+'. Move the n');
 b.querySelector('.c').innerHTML=`<b style="color:inherit">${s==='l'?e[2]:e[3]}</b>, ${old?'as it was':'as it is now'}. ${e[4]}`});
$('ear').innerHTML=EAR.map((e,i)=>`<li><button data-i="${i}">${e[0]}<b>n</b>${e[1]}</button><span class="c"></span></li>`).join('');
$('ear').onclick=e=>{const b=e.target.closest('button');if(b){const i=+b.dataset.i;side[i]=side[i]==='l'?'r':'l';ear()}};ear();

// ---- sources
const S=[['Í &gt; Ioua &gt; Iona, Iona’s Namescape, University of Glasgow','https://iona-placenames.glasgow.ac.uk/i-ioua-iona/'],
['Zénith, CNRTL etymology (French)','https://cnrtl.fr/etymologie/z%C3%A9nith'],['Zenith, Online Etymology Dictionary','https://www.etymonline.com/word/zenith'],
['Syllabus, Online Etymology Dictionary, reporting the OED (2nd ed.)','https://www.etymonline.com/word/syllabus'],['The etymology of syllabus, In Rebus: Cicero’s letters and their variant readings','https://inrebus.com/blog/syllabusetymology'],['Roger Pearse on sillyboi, with surviving labels','https://roger-pearse.com/weblog/tag/sillybos'],
['Pascal Tréguer, Origin of sneeze, Word Histories','https://wordhistories.net/2017/06/02/origin-of-sneeze/'],
['Siatutanda, in William Smith’s Dictionary of Greek and Roman Geography (1854), Perseus','https://www.perseus.tufts.edu/hopper/text?doc=Perseus:text:1999.04.0064:alphabetic+letter%3DS:entry+group%3D12:entry%3Dsiatutanda-geo'],['J. C. McKeown, Classical Latin, notes to chapter 20: Geography 2.11.12','https://www.jcmckeown.com/fch20.php'],['Tacitus, Annals 4.72–73, LacusCurtius','https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Tacitus/Annals/4E*.html'],
['Imogen (Cymbeline), Wikipedia, on Forman, Holinshed and the editors','https://en.wikipedia.org/wiki/Imogen_(Cymbeline)'],
['Juan Francisco Domínguez Domínguez, “Collimo, un verbo fantasma”, Cuadernos de Filología Clásica. Estudios Latinos 26 (2), 2006 [2007], 5–16','https://revistas.ucm.es/index.php/CFCL/en/article/view/CFCL0606220005A'],
['Akne, German Wikipedia: the section on the word’s history','https://de.wikipedia.org/wiki/Akne'],['Acne, Online Etymology Dictionary','https://www.etymonline.com/word/acne'],
['Celt (tool), Wikipedia, quoting the OED','https://en.wikipedia.org/wiki/Celt_(tool)'],['Celt, Online Etymology Dictionary','https://www.etymonline.com/word/celt'],
['“Dord”: a ghost word, Merriam-Webster','https://www.merriam-webster.com/wordplay/dord-a-ghost-word'],['Dord, Wikipedia, after Philip Gove’s 1954 account in American Speech','https://en.wikipedia.org/wiki/Dord'],
['Minim (palaeography), Wikipedia','https://en.wikipedia.org/wiki/Minim_(palaeography)'],
['Michael Quinion, Culprit, World Wide Words','https://www.worldwidewords.org/ww-cul2.html'],['Durring don, Middle English Dictionary, with Chaucer and Lydgate','https://quod.lib.umich.edu/m/middle-english-dictionary/dictionary/MED12844'],['Michael Quinion, Derring-do, World Wide Words','https://worldwidewords.org/ww-der2.html'],
['Jya, koti-jya and utkrama-jya, Wikipedia','https://en.wikipedia.org/wiki/Jya'],
['The Oikofuge, Grampian','https://oikofuge.com/grampian/'],['Grampian Mountains, Wikipedia','https://en.wikipedia.org/wiki/Grampian_Mountains'],
['Michael Quinion, Abacot, World Wide Words','https://worldwidewords.org/ww-aba1.html'],
['Henry B. Wheatley, Literary Blunders (1893), Project Gutenberg','https://gutenberg.org/cache/epub/371/pg371-images.html'],['Ghost word, Wikipedia, on Skeat’s 1886 address','https://en.wikipedia.org/wiki/Ghost_word'],
['Spookwoord, Algemeen letterkundig lexicon, DBNL (Dutch)','https://www.dbnl.org/tekst/dela012alge01_01/dela012alge01_01_04959.php'],['Guido Gezelle, Laatste verzen, Project Gutenberg, still with verterre','https://www.gutenberg.org/files/27512/27512-h/27512-h.htm'],
['Tweed, Scottish National Dictionary','https://dsl.ac.uk/entry/snd/tweed'],['Kangaroo, Wordorigins.org','https://wordorigins.org/big-list-entries/kangaroo'],
['Nome, Norton Sound, Coast View','https://coastview.org/articles/2020/06/19/nome-norton-sound/'],['Cape Nome, Wikipedia, quoting Wharton’s 1901 letter','https://en.wikipedia.org/wiki/Cape_Nome'],
['Gravy, Online Etymology Dictionary','https://www.etymonline.com/word/gravy'],
['P. J. Roggeband, Expeditie bistrokunst (Dutch), with Van Dale’s reply','https://elfletterig.nl/pjroggeband/schrijfwerk/2061-bistrokunst'],['Maarten Dessing on Van Dale’s copy protection (Dutch)','http://maartendessing.blogspot.com/2014/08/uitgeverspraktijken-de.html'],
['Adder, Online Etymology Dictionary, also for apron and nickname','https://www.etymonline.com/word/adder'],['Onze Taal 74 (2005), on adder, arrenslee and nonkel (Dutch), DBNL','https://dbnl.org/tekst/_taa014200501_01/_taa014200501_01_0175.php'],
['The word “honduree”, nl.taal newsgroup, July 1999 (Dutch)','https://groups.google.com/g/nl.taal/c/oNuofK3ZcBg']];
$('sources').innerHTML=S.map(([t,u],i)=>`<li id="s${i+1}"><a href="${u}">${t}</a></li>`).join('');
