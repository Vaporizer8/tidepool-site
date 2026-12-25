"""Build stet/words.js: common English and Dutch words that contain at least one minim letter.

    pip install wordfreq;  npm i an-array-of-english-words an-array-of-dutch-words
    python build_words.py <node_modules> > ../words.js

A word must be both common (wordfreq, Zipf 2.7 or more) and in a word list, which drops names and web junk.
wordfreq's data is CC BY-SA 4.0 (Robyn Speer); both word lists are MIT.
"""
import json, re, sys
from wordfreq import top_n_list, zipf_frequency

nm = sys.argv[1]
lists = {'en': nm + '/an-array-of-english-words/index.json', 'nl': nm + '/an-array-of-dutch-words/words.json'}
skip = re.compile('nigg|^nig|cunt|fuck|^kike|^spic|faggot|kanker|neuk|^kut|^fag')
junk = {'en': set('nim vim mim nome ani ami mun inia vin unis mis uns ems ens ins ane vis nam rin lin travis rani uni mani'.split()),
        'nl': set('hiv rvs vip vve mie sim hui kou neu sun sin min.'.split())}
two = {'en': set('in on an me my um us no nu mu'.split()), 'nl': set('in en an nu na ui om'.split())}   # the rest are abbreviations
real = lambda w, lang: len(w) > 2 and re.search('[aeouy]|[^ivxm]i|i[^ivxm]', w) or w in two[lang]
out = {}
for lang, path in lists.items():
    ok = {w.lower() for w in json.load(open(path)) if re.fullmatch('[a-z]+', w)}
    out[lang] = ' '.join(w for w in top_n_list(lang, 80000)
        if re.fullmatch('[a-z]{2,}', w) and real(w, lang) and re.search('[imnuv]', w) and w in ok
        and zipf_frequency(w, lang) >= 2.7 and not skip.search(w) and w not in junk[lang])
print('// Made by tools/build_words.py. Frequencies: wordfreq (CC BY-SA 4.0). Most common first.')
print('export const WORDS=' + json.dumps(out, separators=(',', ':')) + ';')
