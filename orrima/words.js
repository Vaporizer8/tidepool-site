// Orrima: the words. Every word any station uses is in this list, and check.js makes sure of it.
(function (root) {
'use strict';
const LEX = {};
const put = s => s.trim().split(/\s*;\s*/).forEach(x => { if (!x) return; const i = x.indexOf('='); LEX[x.slice(0, i).trim()] = x.slice(i + 1).trim(); });
put(`ru=coming in, rising, still to come; lo=going out, falling, gone; sen=standing, steady, still here, yes; zo=no, not, none, zero;
di=here, this is; da=there; na=in, at, on, to; e=and; ke=who; kia=what; kena=where; nu=now; reku=again; solu=only, alone; tomu=all; nini=small; mou=big; ta=have, has;
mo=I, my; momo=we, our; vi=you, your; la=they, them;
mi=one; teva=two; olu=three; gan=four; shi=five; boru=six; ney=seven; dal=eight; kova=nine; ush=ten; ushush=a hundred;
lum=sea; wolu=wave; hesha=wind; pishi=rain; mumo=fog; sefa=snow; aya=sun, light; yumi=moon, month; tiki=star; ahu=sky; rulo=tide (coming and going); gorash=storm;
ena=day; omu=night; kela=hour, clock; kit=minute; wela=year; omusen=sleep (the night stands still);
goma=harbour; belu=boat; yana=ferry; ma=land, island; orri=dry, above the water; ayomu=lighthouse (sun of the night); dagu=cow; mumodagu=foghorn (cow of the fog); tavo=road; hoba=house; kapo=door; dolo=bell; skola=school; kivu=stone; olma=tree; posta=post;
shila=fish; tisha=herring; gobo=cod; bey=sheep; ruko=dog; mishi=cat; keya=gull, bird;
nemi=person, people; piku=child; ema=mother; ememe=grandmother; lani=friend; tamu=hand; ovo=voice, word, to say; o=oh; ahuvo=radio (voice of the sky); usha=ear, to hear; wina=eye, to see; hasha=fire;
pola=bread, food; shay=tea; zuma=soup; bewa=wool; hamuwa=jersey; noba=knitting; tinka=key; veli=bicycle; krona=crown (money); meso=price; lila=song, music; liga=rope; libu=book; papi=paper, letter; bola=ball; kapitan=captain;
sana=good, well; guzo=bad; kiza=cold; hama=warm, to love; voro=old; yani=new; shulu=calm, quiet; goro=strong; wisi=weak; lenu=long, far; sefi=white; omi=black; raza=red; wele=green; lumi=blue, sad; ayi=yellow;
kez=north; mola=south; ayaru=east (sun coming); ayalo=west (sun going); olai=hello; vanu=thank you; pila=please; muuu=moo; beee=baa`);
const NAMES = { orrima: 'the country: land that stayed dry', telva: 'the main island', kezma: 'North Island', beyma: 'Sheep Island', molama: 'South Island', ninima: 'the Small One', dolgoma: 'Bell Harbour', keza: 'north waters', tishalum: 'the Herring Sea', wolumou: 'Big Waves', gobolum: 'the Cod Sea', shulum: 'the Quiet Sea',
  ineku: 'a name', tovi: 'a name', odam: 'a name', doli: 'a name', kapu: 'a name', halen: 'a name', miska: 'a name', vantu: 'a name', sela: 'a name', zozo: 'a name (No-No)', wanda: 'a name', oreku: 'a name', luma: 'a name' };
const DIG = ['zo', 'mi', 'teva', 'olu', 'gan', 'shi', 'boru', 'ney', 'dal', 'kova'];
const num = n => { n = Math.round(n); if (n < 10) return DIG[n]; if (n === 100) return 'ushush'; if (n > 100) return (n >= 200 ? DIG[Math.floor(n / 100)] + ' ' : '') + 'ushush' + (n % 100 ? ' ' + num(n % 100) : ''); return (n >= 20 ? DIG[Math.floor(n / 10)] + ' ' : '') + 'ush' + (n % 10 ? ' ' + DIG[n % 10] : ''); };
const clock = (h, m) => 'kela ' + num(h) + (m ? ', kit ' + num(m) : '');
const EN1 = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), EN10 = 'x x twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const enNum = n => n < 20 ? EN1[n] : n < 100 ? EN10[Math.floor(n / 10)] + (n % 10 ? ' ' + EN1[n % 10] : '') : n < 1000 ? EN1[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' and ' + enNum(n % 100) : '') : enNum(Math.floor(n / 1000)) + ' thousand' + (n % 1000 ? ' ' + enNum(n % 1000) : '');
const enClock = (h, m) => enNum(h) + (m ? ' ' + (m < 10 ? 'oh ' : '') + enNum(m) : h ? ' o’clock' : ' hours');
const look = w => { const k = w.toLowerCase().replace(/[^a-z]/g, ''); return LEX[k] || NAMES[k] || null; };
const api = { LEX, NAMES, DIG, num, clock, enNum, enClock, look };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.OWords = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
