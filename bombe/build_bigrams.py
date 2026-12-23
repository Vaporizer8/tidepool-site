# Builds the German letter-pair and letter-triple tables in enigma.js's reader.
# Source: the 30,000 commonest German words in the wordfreq package (Robyn Speer; data CC BY-SA 4.0),
# weighted by frequency, umlauts written AE/OE/UE and ß as SS, X standing for the gap between words.
# Run: python3 -m venv wf && wf/bin/pip install wordfreq && wf/bin/python -I build_bigrams.py
import math, json
from wordfreq import top_n_list, word_frequency
ws = top_n_list('de', 30000)
tr = str.maketrans({'ä': 'ae', 'ö': 'oe', 'ü': 'ue', 'ß': 'ss'})
C2 = [[0.5] * 26 for _ in range(26)]
C3 = [0.05] * (26 ** 3)
for w in ws:
    f = word_frequency(w, 'de') * 1e6
    s = ''.join(ch for ch in w.lower().translate(tr).upper() if 'A' <= ch <= 'Z')
    if not s:
        continue
    s = 'X' + s + 'X'
    for a, b in zip(s, s[1:]):
        C2[ord(a) - 65][ord(b) - 65] += f
    for a, b, c in zip(s, s[1:], s[2:]):
        C3[(ord(a) - 65) * 676 + (ord(b) - 65) * 26 + ord(c) - 65] += f
L2 = []
for a in range(26):
    t = sum(C2[a])
    L2.append([round(10 * math.log(C2[a][b] / t)) for b in range(26)])
# P(c | a b), as 0..90 tenths of a nat below zero, packed one character per entry (chr(35+v))
out = []
for ab in range(676):
    t = sum(C3[ab * 26:(ab + 1) * 26])
    for c in range(26):
        v = min(90, round(-10 * math.log(C3[ab * 26 + c] / t)))
        v = min(90, max(0, v))
        out.append(chr(35 + v))
print(json.dumps(L2).replace(' ', ''))
print(json.dumps(''.join(out)))
