# Dump every knot up to 12 crossings from KnotInfo (pip install database_knotinfo) for build_table.js
import json
from database_knotinfo import link_list
out=[]
for k in link_list(proper_links=False)[1:]:
    if not k['crossing_number'].isdigit() or not 0<int(k['crossing_number'])<=12: continue
    out.append([k['name'],int(k['crossing_number']),json.loads(k['jones_polynomial_vector']),json.loads(k['alexander_polynomial_vector']),k['alternating'],json.loads(k['pd_notation'])])
json.dump(out,open('/tmp/knotinfo.json','w')); print(len(out))
