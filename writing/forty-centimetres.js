// The story as data. Each scene is a function of what has been chosen so far (s),
// returning blocks to print and the next set of choices. No page code here, so it runs in Node too.
//
// Blocks: ['p', html]             narration
//         ['say', who, words]     a line spoken by N (Harrand, north) or S (Belisar, south)
//         ['me', to, words]       the interpreter speaking for themself, to N, S or both ('NS')
//         ['plate', words]        the agreed statement
//         ['letter', html] ['sketch'] ['gap', title]
// Choices: {k, t, lit, heard}: key, words, passed on as spoken, and the whole line if t shortens it. ask.kind 'pass' means: this is what the other one hears.
(function (root) {
const NAME = {N: 'Harrand', S: 'Belisar'};
const p = (...x) => x.map(t => ['p', t]);
const LETTER = 'We have found ourselves twenty centimetres to the left of the true line, with eight hundred metres already lined in stone. To cut it all again would take us until autumn. If you would come twenty centimetres to the left as well, we should meet. I know what I am asking.';
const TRUE_PLATE = 'Each half of this tunnel went twenty centimetres out of its way to meet the other.';
const ROCK_PLATE = 'The two halves of this tunnel meet to within forty centimetres, owing to the nature of the rock.';

const S = {};

S.hole = () => ({
  blocks: [
    ['gap', 'The hole'],
    ...p('Two crews have been digging towards each other for nine years, one from the north side of the mountain and one from the south, and at ten past four this afternoon a drill from the south came out in the north and nearly took a man’s hat.',
      'By six the hole is big enough for a head. You are standing beside it because you’re the only person in eleven kilometres of tunnel who speaks both languages. You grew up in the inn at the top of the pass, where your mother gave everybody the same stew and shouted at them in whichever language they’d understand.',
      'It’s thirty degrees down here and everyone is filthy. There was cheering. It has stopped, because each side has put an arm through with a lamp and a measuring rod, and the walls don’t line up.',
      'On the north side is Harrand, the chief engineer. She has written to the south every month for nine years and never met them. She draws her arm back out, reads the rod, and speaks to the hole.'),
    ['say', 'N', 'You are too far to the right.']],
  ask: {kind: 'pass', from: 'N', c: [
    {k: 'lit', lit: 1, t: 'You are too far to the right.'},
    {k: 'soft', t: 'We seem to have missed each other, a little.'},
    {k: 'greet', t: 'Good evening. This is Engineer Harrand.'}]},
  next: () => 'hole2'
});

S.hole2 = s => ({
  blocks: [
    ...p({lit: 'A head has appeared in the hole, sideways, with a large grey moustache on it. The moustache had been smiling.',
      soft: 'A head has appeared in the hole, sideways, with a large grey moustache on it. “A little!” says the moustache.',
      greet: 'A head has appeared in the hole, sideways, with a large grey moustache on it. “Harrand!” it says, delighted. “From the letters I thought you’d be taller.” You keep that one.'}[s.hole],
      'This is Belisar, chief engineer of the south. He holds up his lamp, looks along his own wall, looks along hers, and puts his rod across the step where they fail to meet.'),
    ['say', 'S', 'You are too far to the right.'],
    ...p('It’s her sentence, word for word. You have been carrying sentences over this mountain since you were seven, and you’ve never been handed the same one from both sides.')],
  ask: {kind: 'pass', from: 'S', c: [
    {k: 'lit', lit: 1, t: 'You are too far to the right.'},
    {k: 'same', t: 'He says the same as you.'},
    {k: 'agree', t: 'He agrees.'}]},
  next: () => 'table'
});

S.table = s => ({
  blocks: [
    ...p({lit: 'Harrand looks at him, and then, for rather longer, at you.',
      same: '“The same,” says Harrand. She looks at him, and then, for rather longer, at you.',
      agree: '“Then why is he pointing at me?” says Harrand. She looks at him, and then, for rather longer, at you.'}[s.hole2],
      'They hold their rods up to the lamp. On both rods, a thumb marks the same place. Forty centimetres.'),
    ['gap', 'The table'],
    ...p('There’s to be a ceremony at ten tomorrow, with two boards of directors and a band. The directors will want to know why nine years of work have ended in a step you could rest a tray on. Each board has sent a telegram, and the telegrams want the same thing: an agreed statement, one sentence long, in both languages, to be cut into a brass plate. You are to write it down as soon as there is one.',
      'So the crews widen the hole until it will take a table, and then somebody puts the table in the hole. Its north legs stand in the north and its south legs in the south. The floors don’t quite match either, so there’s a folded cap under the south end. Harrand sits at one end and Belisar at the other. You sit in between, on a crate, with the step in the wall digging into your back.',
      'There are two things to know about these languages, and you’re the only person at the table who knows both of them.',
      'Northern has no word for <i>please</i>. A northerner who is asking nicely just asks.',
      'Southern does have a word for <i>no</i>, but it’s for dogs and fires. To a person, you say that it will be difficult.'),
    ['say', 'N', 'Give me your letter-book.']],
  ask: {kind: 'pass', from: 'N', c: [
    {k: 'lit', lit: 1, t: 'Give me your letter-book.'},
    {k: 'please', t: 'Might I see your letter-book, please?'},
    {k: 'step', t: 'She says “give me your letter-book.” Where she comes from, that’s polite.'}]},
  next: () => 'book'
});

S.book = s => ({
  blocks: [
    ...p({lit: 'Belisar puts down his spoon. He has a moustache for every occasion, and this is the one for bailiffs.',
      please: 'Belisar is charmed. He’d always heard that northerners were brought up by goats.',
      step: 'Belisar looks from you to her. “And when they’re being rude?” he asks. You tell him that they go quiet. You both look at Harrand, who is quiet.'}[s.table],
      'The letter-book is on the bench beside him. He lays his hand on it, gently, as if it might get up.'),
    ['say', 'S', 'With the soup still hot, dear colleague? It will be difficult.']],
  ask: {kind: 'pass', from: 'S', c: [
    {k: 'lit', lit: 1, t: 'With the soup still hot, dear colleague? It will be difficult.'},
    {k: 'no', t: 'No.'},
    {k: 'after', t: 'After the soup.'}]},
  next: () => 'soup'
});

S.soup = s => ({
  blocks: [
    ...p({lit: '“Why?” says Harrand. “Is it heavy?”',
      no: '“Good,” says Harrand, and picks up her spoon. She likes a no. You know where you are with a no.',
      after: 'Harrand takes out her watch and lays it next to her bowl.'}[s.book]),
    ['gap', 'The soup'],
    ...p('The soup is southern and the bread is northern, which is the right way round. For a while it’s only spoons. The crews have gone back up their own ends to sleep, and water is dripping somewhere that both sides will say is the other’s.',
      'Then Harrand puts her elbows on the table.'),
    ['say', 'N', 'Two winters ago he wrote that he was twenty centimetres off the line. He asked me to move twenty and meet him. I moved. If he was where he said he was, we would have met. So whose is the <i>skeld</i>?'],
    ...p('You had hoped to get through the night without that word. In northern, your <i>skeld</i> is what you’ve done wrong. It is also your part of the bill. A judge asks whose it is, and so does anyone splitting the cost of a dinner, and no northerner has ever noticed that these are two things. Southern has a word for each, so you’ll have to choose.')],
  ask: {kind: 'pass', from: 'N', c: [
    {k: 'fault', t: '… I moved. If you were where you said you were, we would have met. So whose fault is it?', heard: 'Two winters ago you wrote that you were twenty centimetres off the line. You asked me to move twenty and meet you. I moved. If you were where you said you were, we would have met. So whose fault is it?'},
    {k: 'share', t: '… I moved. If you were where you said you were, we would have met. So what is each of us to carry?', heard: 'Two winters ago you wrote that you were twenty centimetres off the line. You asked me to move twenty and meet you. I moved. If you were where you said you were, we would have met. So what is each of us to carry?'},
    {k: 'word', t: '… I moved. If you were where you said you were, we would have met. So whose is the skeld? It’s one word. It means the fault, and it means your share.', heard: 'Two winters ago you wrote that you were twenty centimetres off the line. You asked me to move twenty and meet you. I moved. If you were where you said you were, we would have met. So whose is the skeld? It’s one word. It means the fault, and it means your share.'}]},
  next: () => 'effort'
});

S.effort = s => ({
  blocks: [
    ...p(...{fault: ['Belisar goes red from the collar up. “Fault,” he says, to his soup.'],
      share: ['Belisar considers this with his spoon in the air. “That’s a better question than I expected,” he says, to you.'],
      word: ['“Skeld,” says Belisar. He tries it again, with more moustache. “One word for both? How do they ever buy each other a drink?”', 'Harrand hears her own word come out of him, and looks up.']}[s.soup]),
    ['say', 'S', 'I was where I said I was. If she had stayed at home in bed we would have missed by twenty. To miss by forty, a person has to make an effort.']],
  ask: {kind: 'pass', from: 'S', c: [
    {k: 'lit', lit: 1, t: 'I was where I said I was. If you had stayed at home in bed we would have missed by twenty. To miss by forty, a person has to make an effort.'},
    {k: 'soft', t: 'I was where I said I was. I can’t account for the other twenty.'},
    {k: 'sorry', t: 'I may have made a mistake.'}]},
  next: () => 'aside'
});

S.aside = s => ({
  blocks: [
    ...p(...{lit: ['Something happens at one corner of Harrand’s mouth. It takes you a moment, because until today you only had her letters to go on. She thinks he’s funny.'],
      soft: ['“No,” says Harrand slowly. “Nor can I.” She’s looking at you as she says it, but then northerners do. They look at whoever is doing the work.'],
      sorry: ['Harrand’s whole face changes. “Good,” she says. “Which one?”', 'You tell her that he’s still looking for it. Belisar asks what she said, and you tell him that she likes the soup.']}[s.effort],
      'Belisar has torn his bread into small pieces and isn’t eating them. When he speaks again it’s in the same voice as before, and he doesn’t turn his head.'),
    ['say', 'S', 'It was Nilo who wrote that letter for me, because my handwriting is a disgrace. My sister’s boy. He was at the rock face the spring the water came in. He was so tired, that winter. I have wondered about that letter. This is for you. It’s not for her.'],
    ...p('Harrand has been watching his hands.', '“What did he say?” she asks.')],
  ask: {kind: 'pass', from: 'S', c: [
    {k: 'keep', t: 'He has asked me not to pass it on.'},
    {k: 'tell', t: 'The boy who wrote that letter was his nephew. The water killed him. He’s afraid the boy got it wrong.'},
    {k: 'bread', t: 'He says the bread is good.'}]},
  next: () => 'books'
});

S.books = s => ({
  blocks: [
    ...p(...{keep: ['Harrand looks at Belisar, and then for some time at the bread. “Then don’t,” she says.'],
      tell: ['Harrand puts down her spoon. She takes the spare glass, fills it, and stands it in the middle of the table, where nobody is sitting.', 'Belisar looks at the glass. Then he looks at you, and you look at the soup. After a while he leans across and touches his own glass to it.'],
      bread: ['“That was a lot of words for bread,” says Harrand.']}[s.aside]),
    ['gap', 'The books'],
    ...p({lit: 'Belisar hands the letter-book over in the end, mostly to show her that it isn’t heavy.',
      no: 'Nobody mentions the letter-book again. Belisar, who is used to being asked at least three times for anything, waits, and is not asked, and finally can’t stand it and puts the book on the table himself.',
      after: 'When the last bowl is empty Harrand picks up her watch. “After the soup,” she says, and holds out her hand. Belisar, who has promised nothing of the kind, looks at the hand, and at you. He gives her the book. You don’t think you could do that to him twice.'}[s.book],
      'Harrand opens it, and of course she can’t read a word. She lays her own book on top and slides the pair of them across to you.',
      '“You read them,” she says. “You read them,” says Belisar, in his own language, at the same moment.',
      'You know the page before you find it. Everything these two ever wrote to each other came up to the inn on a mule, and went down the other side in your handwriting. In Belisar’s book is the letter as the boy wrote it:'),
    ['letter', LETTER],
    ...p('In Harrand’s book is your translation, pasted in. You read one against the other, the way you’d check a bill. Every word of the southern is there in the northern. It’s a good translation. You remember being pleased with it.',
      'Underneath, in pencil, Harrand has written: <i>Moved 20 left, as asked. Cost us 11 days. Did not mention it.</i>',
      'And each of them has made a drawing in the margin. An engineer draws a tunnel the way you’d walk it, with the way forward at the top of the page. The dotted line is where they should have been.'),
    ['sketch']],
  ask: {kind: 'turn', c: [{k: 'turn', t: 'Turn Harrand’s book round'}]},
  next: () => 'well'
});

S.well = () => ({
  blocks: [
    ...p('Forty centimetres.',
      '“Left,” wrote Nilo, and “left,” wrote you, and it’s the right word, any dictionary will tell you so. But they were walking towards each other. Her left was his right. You carried the word over the mountain with great care and set it down facing the wrong way.',
      'She went twenty centimetres out of her way to meet him, and it took her twenty centimetres further off.',
      'You did that page at the kitchen table, in the snow, with a pot of coffee. You checked it twice.',
      '“Well?” says Harrand. “Well?” says Belisar. It’s nearly the same word, and for once nobody needs you to say it again.',
      'All night, when you’ve said <i>I</i>, it has meant one of them. That’s the job. The interpreter says <i>I</i> and isn’t there.',
      'And nobody can check. She can’t read his book and he can’t read hers. There’s no one else awake on the mountain.')],
  ask: {kind: 'self', c: [
    {k: 'me', t: '“It was me.”'},
    {k: 'none', t: '“The books agree. I can’t find it.”'},
    {k: 'nilo', t: '“The letter wasn’t clear.”'}]},
  next: s => ({me: 'first', none: 'none', nilo: 'nilo'})[s.well]
});

S.first = () => ({
  blocks: p('You open your mouth and find there is one more difficulty. There isn’t a language you can say it in once.'),
  ask: {kind: 'self', c: [{k: 'N', t: 'Tell Harrand first'}, {k: 'S', t: 'Tell Belisar first'}]},
  next: () => 'told'
});

const readIt = (extra = []) => [
  ...p('Belisar says nothing. He pulls his own book back across the table and turns it to face him.',
    '“So this is right,” he says. “What the boy wrote.”', '“Every word.”', '“Read it to me.”',
    'So you read it to him, in southern, as it was written, down to <i>I know what I am asking</i>. He listens as if it were somebody coming up the stairs.'), ...extra];
const sheMoved = p('Then he hits the table so hard that the glasses jump. “She moved!” he shouts at you. “Eleven days! And never said! Twenty centimetres, for me, in the wrong direction!” He is laughing and his face is wet. He would go round the table to her, but the table is in the hole, so he climbs half onto it and kisses her hand across the soup bowls.');
const whatSaid = p('“What did he say?” says Harrand.', '“He says thank you,” you tell her. It’s the loosest translation of the night, and you’d defend it in court.');

S.told = s => {
  const me = 'It was me. The letter says left, and I wrote left. I should have written right. You were facing each other.';
  const known = '“Since the hole,” she says. “I said he was too far to the right, and he said I was. That can only be true of two people face to face. After that I wanted to see how long you’d be.”';
  const blocks = s.first === 'N' ? [
    ['me', 'N', me],
    ...p('“Yes,” says Harrand.', known, '“You could have said.”', '“So could you,” says Harrand. “Now him. ' + (s.aside === 'tell' ? 'He thinks it was the boy.”' : 'He thinks it was somebody. I don’t know who, but I can see him thinking it.”')),
    ['me', 'S', me],
    ...readIt(), ...sheMoved, ...whatSaid
  ] : [
    ['me', 'S', me],
    ...readIt(), ...sheMoved, ...whatSaid,
    ...p('Then you have to tell her why.'),
    ['me', 'N', me],
    ...p('“Yes,” says Harrand.', known, '“You could have said.”', '“So could you,” says Harrand. “You told him first. Good.”')];
  return {blocks: [...blocks, ...skeld(s, false), ...plateTrue()], ask: {kind: 'go', c: [{k: 'go', t: 'Two summers later'}]}, next: () => 'train'};
};

function skeld(s, late) {
  return [
    ...p('“So,” says Harrand. “The <i>skeld</i>.” She reaches for what’s left of the loaf. “His side wrote left. I’m an engineer, and I read left, and I didn’t ask whose. You carried it.” She tears the bread in three and puts a piece in front of each of you. ' + (late ? 'Yours is the biggest. Nobody remarks on it.' : 'The pieces aren’t equal, and nobody remarks on it.')),
    ...p(...{word: ['“Skeld,” says Belisar, and picks his up. He doesn’t need you for that one.'],
      share: ['You gave Belisar <i>share</i> before, so now you give him the rest of the word. “It also means the fault,” you say. He looks at the bread. “Naturally it does,” he says, and eats it.'],
      fault: ['You gave Belisar <i>fault</i> before, so now you give him the rest of the word. “It also means your part of the dinner,” you say. He looks at the bread. “Then I’ve been angry since the soup,” he says, “about this?”']}[s.soup])];
}
const plateTrue = () => [
  ...p('It takes until two in the morning, and most of a bottle, to get one sentence out of them. You write it down in both languages. You read it from the north side, and you get up and read it from the south.'),
  ['plate', TRUE_PLATE]];

S.none = () => ({
  blocks: [
    ['me', 'NS', 'The books agree. I can’t find it.'],
    ...p('You say it twice, once each way. It’s even true. They do agree.',
      'Belisar shuts his eyes for a moment. “Then it was the boy,” he says, not to anyone.',
      'Harrand hasn’t moved. She is looking at you, and it occurs to you that she has been doing it all evening.'),
    ['say', 'N', 'Tell him that I know whose it is.']],
  ask: {kind: 'pass', from: 'N', c: [
    {k: 'yes', lit: 1, t: 'I know whose it is.'},
    {k: 'late', t: 'It’s getting late.'}]},
  next: s => s.none === 'yes' ? 'late' : 'kept'
});

S.nilo = () => ({
  blocks: [
    ['me', 'NS', 'The letter wasn’t clear. It could be read either way.'],
    ...p('Belisar nods several times. He looks older than he did in the hole. “He was so tired,” he says.',
      'Harrand reaches over and takes both books back. She can’t read southern, but she can count. She finds the sentence with the twenty in it, and puts a finger on a word. Then she finds the twenty in her own book, and puts a finger there.',
      '“What’s this?”', '“Left,” you say.', '“And this?”', '“Left.”', '“Then it was clear,” says Harrand.',
      'She doesn’t say it angrily. She leaves her fingers where they are, and waits.')],
  ask: {kind: 'self', c: [
    {k: 'me', t: '“It was me.”'},
    {k: 'quiet', t: 'Say nothing'}]},
  next: s => s.nilo === 'me' ? 'late' : 'shown'
});

S.late = s => ({
  blocks: [
    ...(s.well === 'none' ? [
      ...p('Belisar opens his eyes. “Whose?” he says.', 'And that’s a thing you can’t hand across to anybody.'),
      ['me', 'NS', 'Mine. The letter says left, and I wrote left. I should have written right. You were facing each other.'],
      ...p('“You said that the books agree,” says Belisar.', '“They do agree. That’s what’s wrong with them.”')
    ] : [
      ['me', 'NS', 'It was me. The boy wrote left, and I wrote left. I should have written right. You were facing each other.'],
      ...p('“You said that it was the letter,” says Belisar.', '“It was my letter. It wasn’t his.”', 'He thinks about that for longer than you’d like.')]),
    ...readIt(p('“Since the hole,” Harrand tells you, when it’s quiet again. “I said he was too far to the right, and he said I was. That can only be true of two people face to face.” She considers you. “You took your time.”')),
    ...p('It’s Belisar who asks about the pencil note, and when you tell him about the eleven days he puts his hand over his moustache. “She moved,” he says. “For me. In the wrong direction.” He holds out his other hand across the table, and Harrand, after inspecting it, shakes it.',
      s.well === 'none' ? 'He shakes yours as well.' : 'He shakes yours as well, later on. He doesn’t hold on to it.'),
    ...skeld(s, true), ...plateTrue()],
  ask: {kind: 'go', c: [{k: 'go', t: 'Two summers later'}]}, next: () => 'train'
});

S.kept = s => ({
  blocks: [
    ...p('Harrand watches Belisar’s face for something to arrive in it. Belisar takes out his watch, and agrees that it is late.',
      'She looks down at her book for a while, and closes it.'),
    ['say', 'N', 'Then it was the rock.'],
    ...p('You pass that on exactly as it is.'),
    ['heard', 'N', 'Then it was the rock.'],
    ...p('Belisar stares at her. You can see him understand it. ' + (s.aside === 'tell' ? 'She knows about the boy, and she’s letting him off.' : 'She has guessed about the boy, somehow, and she’s letting him off.') + ' He reaches across the table and takes her hand in both of his, and can’t speak.',
      'Over the top of his head, Harrand is looking at you.',
      'The statement is quick, after that. You write it out in both languages, and check it twice. There isn’t a word wrong in it.'),
    ['plate', ROCK_PLATE]],
  ask: {kind: 'go', c: [{k: 'go', t: 'Two summers later'}]}, next: () => 'train'
});

S.shown = () => ({
  blocks: [
    ...p('The water drips. You look at her two fingers.',
      'Then Harrand picks up her book, turns it round, and lays it down again head to head with his. She doesn’t need any language for that.',
      'Belisar looks at the two drawings for a long time. He puts his hand flat on the page the boy wrote, and leaves it there.',
      '“You would have let me think it,” he says.',
      'You don’t translate that. It’s for you.',
      'The statement is written without your help. Harrand does it, in both languages. She hunts for the southern one word at a time, through nine years of letters, theirs on one side and yours on the other. It takes her until two in the morning. Belisar leans over and corrects one word. Nobody asks you to look at it.'),
    ['plate', TRUE_PLATE]],
  ask: {kind: 'go', c: [{k: 'go', t: 'Two summers later'}]}, next: () => 'train'
});

S.ending = s => s.first ? 'told' : s.none === 'late' ? 'kept' : s.nilo === 'quiet' ? 'shown' : 'late';

S.train = s => {
  const e = S.ending(s);
  return {
    blocks: [
      ['gap', 'The train'],
      ...p('The inn shut in the second winter. Nobody climbs a mountain they can sit down under, your mother says. She runs the station buffet at the north end now, and shouts at people in both languages.',
        ...{told: ['Harrand and Belisar still write to each other every month. There’s no tunnel left to write about, so it’s mostly insults and soup. You still do the letters. Wherever there’s a left in one, you draw a small arrow in the margin and say which way you’re facing.'],
          late: ['Harrand and Belisar still write to each other every month, and you still do the letters. Wherever there’s a left in one, you draw a small arrow in the margin and say which way you’re facing. Neither of them has ever mentioned the arrows.'],
          kept: ['The letters have stopped, since there’s nothing left to arrange. You hear that Belisar tells everyone in the south about the delicacy of Engineer Harrand. Harrand sent you one line, in the first month, in her pencil. It said: <i>It will keep.</i>'],
          shown: ['Harrand and Belisar write to each other directly now, she in southern and he in northern. The letters go through the post counter at the station, which is yours. You don’t open them. People say they’re full of mistakes, and that the two of them have never once misunderstood each other.']}[e],
        'The masons couldn’t leave a step in the wall, so they took it out over forty metres, with a bend one way and then a bend back. The express is through it in about three seconds. There’s a brass plate at the place, and nobody has ever read it, because nobody has ever gone past it slowly enough.',
        'You take the noon train south, with a basket on your knees, in a seat that faces the engine. Somewhere near the middle, in the dark, the carriage tips you to the left, and then to the right.',
        'Coming home you face the engine again, and you wait for it. Left, and then right.',
        'You’ve drawn it since, and turned the paper round to be sure, and it’s quite correct. Whichever side you come in from, it’s left first.'),
      ['end']]
  };
};

const START = 'hole';
// Everything the two of them said, and what reached the other. lit: passed on as spoken.
function run(picks) {
  const s = {}, log = [], path = [];
  let id = START, i = 0;
  for (;;) {
    const sc = S[id](s); path.push({id, sc});
    let last = null;
    for (const b of sc.blocks) {
      if (b[0] === 'say') { last = {who: b[1], said: b[2], heard: null, lit: false}; log.push(last); }
      if (b[0] === 'heard') { last.heard = b[2]; last.lit = true; }
      if (b[0] === 'me') log.push({who: 'I', to: b[1], said: b[2]});
    }
    if (!sc.ask || i >= picks.length) return {s, log, path, done: !sc.ask, id};
    const c = sc.ask.c.find(c => c.k === picks[i]);
    if (!c) return {s, log, path, done: false, id};
    if (sc.ask.kind === 'pass') { last.heard = c.heard || c.t; last.lit = !!c.lit; }
    s[id] = c.k; path[path.length - 1].pick = c; i++;
    id = sc.next(s);
  }
}
const api = {S, run, NAME, START};
if (typeof module !== 'undefined') module.exports = api; else root.STORY = api;
})(typeof window !== 'undefined' ? window : globalThis);
