import re, sys
words = {w: i for i, w in enumerate("zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split())}
for t, w in zip(range(20, 100, 10), "twenty thirty forty fifty sixty seventy eighty ninety".split()):
    words[w] = t
def num(s):
    s = s.split('-'); return sum(words[p] for p in s)
s = sys.argv[1]
claims = dict((l, num(n)) for n, l in re.findall(r"([a-z-]+) ([a-z])(?:'s)?(?=[,. ])", s.lower()))
real = {c: s.lower().count(c) for c in "abcdefghijklmnopqrstuvwxyz"}
bad = [(l, claims.get(l, 0), real[l]) for l in real if claims.get(l, 0) != real[l]]
print("letters claimed:", len(claims), "| mismatches:", bad or "none")
