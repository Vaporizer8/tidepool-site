import re, sys, unicodedata
units = "een twee drie vier vijf zes zeven acht negen".split()
small = "één twee drie vier vijf zes zeven acht negen tien elf twaalf dertien veertien vijftien zestien zeventien achttien negentien".split()
tens = "twintig dertig veertig vijftig zestig zeventig tachtig negentig".split()
words = {w: i + 1 for i, w in enumerate(small)}
for t, tw in zip(range(20, 100, 10), tens):
    words[tw] = t
    for u, uw in enumerate(units, 1):
        words[uw + ("ën" if uw.endswith("e") else "en") + tw] = t + u
plain = lambda s: unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode().lower()
s = sys.argv[1]
claims = {l: words[n] for n, l in re.findall(r"(\S+) ([a-z])(?:'s)?(?=[,. ])", s.lower())}
real = {c: plain(s).count(c) for c in "abcdefghijklmnopqrstuvwxyz"}
bad = [(l, claims.get(l, 0), real[l]) for l in real if claims.get(l, 0) != real[l]]
print("letters claimed:", len(claims), "| mismatches:", bad or "none")
