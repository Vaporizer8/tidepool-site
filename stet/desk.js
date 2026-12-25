// The ten slips. wrote: what was on the page. read: what it was taken for.
// spans (optional): [text, first letter, last letter + 1] for a reading that doesn't match the ink letter by letter.
import{hand,layout}from'./scribe.js';
export const SLIPS=[
{word:'Iona',wrote:'ioua',read:'iona',fate:'stet',sure:'Likely',
 ask:'An abbot is writing about his own island, off the west coast of Scotland. What’s it called?',
 same:'So did somebody in the Middle Ages, and it’s been on the map ever since.',right:'You read it right. The mapmakers didn’t.',
 story:'Adomnán, abbot there in the late 600s, wrote <i>Ioua insula</i>. Later copyists met the word in a hand like this one, where u and n are both two plain strokes. The first person known to say outright that the island was <i>Iona</i> is Walter Bower, in the 1440s. He had a reason to like it: he noted that it’s Hebrew for dove, which in Latin is <i>columba</i>, and the island’s saint is Columba.',
 why:'The misreading is widely accepted. Pinning it on Bower is one project’s tentative case, and they say a manuscript they haven’t seen could sink it.',src:[1]},
{word:'zenith',wrote:'zemt',read:'zenit',fate:'stet',sure:'Firm',
 ask:'A Latin translation from the Arabic. The word means the point in the sky straight over your head.',
 same:'That’s what a reader made of it in the 1100s.',right:'You read it right, and in doing so abolished the zenith.',
 story:'Arabic astronomers said <i>samt ar-ra’s</i>, the way over the head. In Latin letters <i>samt</i> became <i>semt</i> or <i>zemt</i>, and then somebody took the three strokes of the m for an n and an i. <i>Zenit</i> is there by about 1150. The same Arabic word reached English by another road without the accident, inside <i>azimuth</i>.',
 why:'French and English etymologists agree on the m that became ni. One adds that Latin <i>semita</i>, a side path, may have nudged it along.',src:[2,3]},
{word:'syllabus',wrote:'ſittybas',read:'ſillybas',alt:['sillybas','syllabas','syllabos','syllabus','sillybos'],fate:'stet',sure:'Likely',
 ask:'Cicero is having his library put in order. This is what the Greeks call the parchment labels on the book rolls. (The long letter at the front is an s.)',
 same:'You lost the crossbars. So did somebody with a copy of Cicero.',right:'You kept the crossbars. Good eyes.',
 story:'Two t’s lost their bars and became two l’s. A fifteenth-century printed edition of Cicero’s letters to Atticus carried the wrong form, readers took it for a word meaning a list, and by the 1650s English had <i>syllabus</i>. Scholars then gave it a respectable Greek ancestry, from a verb meaning to gather together. <i>Syllabi</i> is the correct Latin plural of a word that was never Latin.',
 why:'This is the OED’s account. What Cicero himself wrote is less certain. The manuscripts differ, and both <i>sittybos</i> and <i>sillybos</i> turn up in modern books.',src:[4,5,6]},
{word:'sneeze',wrote:'fneſe',read:'ſneſe',fate:'stet',sure:'Likely',
 ask:'A Middle English verb. It’s something you do with your nose.',
 same:'So did a London printer in 1508.',right:'You read it right. Bless you.',
 story:'Chaucer’s people <i>fnese</i>. Caxton printed the word that way in 1483. When Wynkyn de Worde printed the same book of sermons in 1508, it came out as <i>snese</i>. The long ſ and the f differ by half a crossbar, and by then hardly any English words began with fn-.',
 why:'The eye may have had help from the ear. English also had <i>neeze</i>, with the same meaning, and <i>sneeze</i> sounds like a stronger version of it.',src:[7]},
{word:'Siatutanda',wrote:'ad ſua tutanda',read:'ſiatutanda',spans:[['s i a t u t a n d a',3,14]],alt:['suatutanda','tutanda','sua tutanda','ad sua tutanda','adsuatutanda','sua'],fate:'dele',sure:'Likely',
 ask:'You’re making a map of the world in Egypt, and working through a Roman report about a revolt of the Frisians. Which town is this?',
 same:'You’ve put a town on the map of the far north. So did Ptolemy.',right:'You read it right.',none:'Quite right, there’s no town. Ptolemy put one on the map.',nobtn:'There’s no town here',
 story:'Tacitus says the Frisians broke off their siege of a Roman fort and went home <i>ad sua tutanda</i>, to protect what was theirs. More than a century after the revolt, Ptolemy’s <i>Geography</i> lists a town in Germany called <i>Siatoutanda</i>. A Victorian dictionary complained that some geographers still insisted on finding it.',
 why:'Nobody can prove where Ptolemy got a name, but both reference works I read take it this way, and the match with Tacitus is hard to put down to chance.',src:[8,9,10]},
{word:'Imogen',wrote:'innogen',read:'imogen',spans:[['i',0,1],['m',1,3],['o',3,4],['g',4,5],['e',5,6],['n',6,7]],fate:'stet',sure:'Likely',
 ask:'A heroine’s name, on its way to the printer. Count the strokes.',
 same:'You’re one stroke short. So was the First Folio.',right:'You counted right. The First Folio was one stroke short.',
 story:'Shakespeare’s <i>Cymbeline</i> was printed in 1623 with a heroine called Imogen. But Simon Forman, who saw the play in 1611, wrote her name down as Innogen every time. That’s also the name in Holinshed’s <i>Chronicles</i>, where Shakespeare found his ancient Britons, and he’d already used it for a silent wife in <i>Much Ado</i>. Five strokes for nn and an i, four for an i and an m.',
 why:'Most scholars accept it and some editions now print Innogen. Others keep the name everyone knows. The manuscript is lost.',src:[11]},
{word:'collimate',wrote:'colliniet',read:'collimet',fate:'stet',sure:'Firm',
 ask:'Cicero asks: who could spend all day throwing spears and not now and then do this? The verb means to hit the mark.',
 same:'So did several Renaissance editors.',right:'You read it right, and saved Latin from a verb it never had.',
 story:'The verb is <i>collineare</i>, with <i>linea</i>, a line, inside it. Somebody read ni as m, and <i>collimare</i> went into printed editions of Cicero and from there into the dictionaries. Science picked it up. To <i>collimate</i> a beam of light is to make its rays run parallel, which is at least still about lines.',
 why:'A 2007 study went through the manuscripts and called it a phantom verb that should be thrown out of Latin dictionaries.',src:[12]},
{word:'acne',wrote:'acmas',read:'acnas',fate:'stet',sure:'Likely',
 ask:'A Greek doctor of the 500s, on the spots that young people get. I’ve put his Greek into Latin letters.',
 same:'You dropped a stroke. So did nearly every copy of the book.',right:'You read it right. Only two surviving manuscripts did.',
 story:'Aëtius of Amida probably wrote <i>akmas</i>, points or peaks, the plural of the word that gives us <i>acme</i>. Nearly all the manuscripts have <i>aknas</i>, a word found nowhere else in Greek. A Latin translation of 1542 carried it west. So acne and acme are the same word, and a teenager may have both at once.',
 why:'Most researchers think so. A minority reads <i>aknas</i> as a real word, for instance one meaning “doesn’t itch”.',src:[13,14]},
{word:'celt',wrote:'uel certe',read:'uel celte',alt:['celte','velcelte'],rightAlt:['certe','velcerte'],fate:'stet',sure:'Likely',faint:1,
 ask:'The Latin Bible. Job wants his words cut into rock, “with an iron pen, on lead”, and then come these two words.',
 same:'You’ve invented a chisel. So did the printed Bible of 1592.',right:'You read it right, and archaeology needs a new word.',
 story:'<i>Vel certe</i> means “or surely”. Some copies had <i>vel celte</i>, and since Job was talking about carving, people decided a <i>celtis</i> must be a kind of chisel. In the 1700s antiquaries gave the name to the stone and bronze blades they kept digging up. Archaeologists still call them celts. It has nothing to do with the Celts, though the likeness probably helped.',
 why:'The OED calls it a phantom word. A few scholars have argued that <i>celtis</i> really existed.',src:[15,16]},
{word:'dord',typed:'D o r d',wrote:'dord',read:'dord',fate:'dele',sure:'Firm',
 ask:'Last one, and it’s typed. A card from a dictionary office, 31 July 1931. Which word does it define?',
 same:'So did everyone who handled the card.',right:'You read it right. Nobody at the dictionary did.',none:'Quite right, there’s no word. Nobody at the dictionary noticed.',nobtn:'That isn’t a word',rightRe:/^\s*d\s*,?\s*(or|of)\s*,?\s*d\s*$/i,
 story:'The chemistry editor meant “D or d”, two abbreviations for density. Headwords were typed with a space between the letters, so it passed for one word. Webster’s Second printed <i>dord</i>, a noun meaning density, on page 771 in 1934, between a small kangaroo and the French for golden. An editor noticed in February 1939 that it had no etymology. It was finally gone in 1947.',
 why:'The publisher told the story itself, from its own files.',src:[17,18]}];

const norm=s=>s.toLowerCase().replace(/ſ/g,'s').replace(/v/g,'u').replace(/[^a-z]/g,'');
export function judge(s,text){
 if(s.typed)return s.rightRe.test(text)&&!/^\s*dord\s*$/i.test(text)?'right':norm(text)==='dord'?'same':'new';
 const t=norm(text),is=l=>l.some(x=>norm(x)===t);
 // For a town, copying out the whole phrase and calling it a town is the mistake.
 if(is([s.read,s.word,...(s.alt||[])]))return'same';
 return is([s.wrote,...(s.rightAlt||[])])?'right':'new'}

const clean=s=>s.replace(/ſ/g,'s');
// Both readings, bracketed over and under the same ink.
export function drawing(s,shown){
 if(s.typed)return`<div class="typed" role="img" aria-label="A typed card">${shown?'<span><b>D</b> or <b>d</b></span>':'<span>D o r d</span>'}<small>${shown?'as it was meant':'cont. / density'}</small></div>`;
 const a=layout(s.wrote),scale=s.wrote.length>11?6:s.wrote.length>8?8:10;
 if(!shown)return hand(s.wrote,{write:true,scale,alt:'A word in a gothic hand, to be copied',top:-18,bottom:8});
 const tag=(t,x0,x1,y,c)=>{const d=c==='was'?1:-1;return`<g class="${c}"><path d="M${x0} ${y+d*1.6}v${-d*1.6}H${x1}v${d*1.6}"/><text x="${(x0+x1)/2}" y="${c==='was'?y-1.6:y+5.2}">${t}</text></g>`};
 const row=(L,k,y,c)=>L.filter(l=>l.ch!==' ').map(l=>tag(clean(l.ch),+(l.x*k-1.7).toFixed(2),+((l.x+l.w)*k-3.3).toFixed(2),y,c)).join('');
 const b=layout(s.read);
 const under=!s.spans&&b.L.length===a.L.length?a.L.map((l,i)=>l.ch===' '?'':tag(clean(b.L[i].ch),l.x-1.7,l.x+l.w-3.3,7.5,'got')).join(''):s.spans?s.spans.map(([t,i,j])=>tag(t,a.L[i].x-1.7,a.L[j-1].x+a.L[j-1].w-3.3,7.5,'got')).join(''):row(b.L,a.w/b.w,7.5,'got');
 return hand(s.wrote,{scale,alt:`Written ${clean(s.wrote)}, read as ${clean(s.read)}`,top:-26,bottom:15,labels:row(a.L,1,-18,'was')+under})}
