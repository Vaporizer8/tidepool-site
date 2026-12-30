import json
G='geonamescache/data/' # from the unzipped geonamescache wheel (pip download geonamescache)
c1=json.load(open(G+'cities1000.json'));cc=json.load(open(G+'countries.json'))
names={k:v['name'] for k,v in cc.items()}
fix={'AN':None}
cells={}
for c in c1.values():
    k=(round(c['latitude']/3.2),round(c['longitude']/2.4))
    if k not in cells or c['population']>cells[k]['population']: cells[k]=c
pick={c['geonameid']:c for c in cells.values()}
for c in sorted(c1.values(),key=lambda c:-c['population'])[:900]: pick[c['geonameid']]=c
rows=[c for c in pick.values() if abs(c['latitude'])<78 and c['countrycode'] in names and len(c['name'])<=26]
tz=sorted({c['timezone'] for c in rows});cn=sorted({c['countrycode'] for c in rows})
rows.sort(key=lambda c:c['longitude'])
s=';'.join(f"{c['name'].replace(';',',').replace('|','')}|{cn.index(c['countrycode'])}|{c['latitude']:.2f}|{c['longitude']:.2f}|{tz.index(c['timezone'])}" for c in rows)
open('towns.js','w').write('// Towns and their time zones from GeoNames (geonames.org, CC BY 4.0), one or more per patch of the map.\nconst TOWNS={countries:'+json.dumps([names[k] for k in cn],ensure_ascii=False)+',zones:'+json.dumps(tz)+',rows:'+json.dumps(s,ensure_ascii=False)+'};\n')
print(len(rows),[n for n in (names[k] for k in cn) if len(n)>16])
