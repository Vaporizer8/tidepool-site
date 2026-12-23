# Builds countries.js from Natural Earth 1:110m admin-0 countries (public domain).
# Source: github.com/nvkelso/natural-earth-vector, geojson/ne_110m_admin_0_countries.geojson
import json, math, sys
src = sys.argv[1] if len(sys.argv) > 1 else 'ne_110m_admin_0_countries.geojson'
d = json.load(open(src))
R = 6371.0088  # mean Earth radius, km

def ring_area(r):
    # spherical polygon area (km^2), via the equal-area cylindrical shoelace (exact for
    # edges of constant longitude step, good enough at 110m with densified edges)
    s = 0.0
    n = len(r)
    for i in range(n):
        lo1, la1 = r[i]; lo2, la2 = r[(i + 1) % n]
        dl = lo2 - lo1
        if dl > 180: dl -= 360
        if dl < -180: dl += 360
        s += math.radians(dl) * (math.sin(math.radians(la1)) + math.sin(math.radians(la2))) / 2
    return abs(s) * R * R

out = []
for f in d['features']:
    p = f['properties']; g = f['geometry']
    polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
    rings = []; area = 0.0
    for poly in polys:
        outer = poly[0]
        a = ring_area(outer) - sum(ring_area(h) for h in poly[1:])
        if p['ADMIN'] == 'Antarctica':
            a = None
        else:
            area += a
        flat = []
        for lo, la in outer[:-1]:
            flat += [round(lo * 10), round(la * 10)]
        rings.append(flat)
    # centroid on the sphere: mean of unit vectors of the largest ring's points, area-free but fine for dragging
    big = max((poly[0] for poly in polys), key=lambda r: ring_area(r))
    x = y = z = 0.0
    for lo, la in big[:-1]:
        lo, la = math.radians(lo), math.radians(la)
        x += math.cos(la) * math.cos(lo); y += math.cos(la) * math.sin(lo); z += math.sin(la)
    c = [round(math.degrees(math.atan2(y, x)), 2), round(math.degrees(math.atan2(z, math.hypot(x, y))), 2)]
    out.append({'n': p['NAME'], 'k': p['ADM0_A3'], 'ct': p['CONTINENT'],
                'a': None if p['ADMIN'] == 'Antarctica' else round(area), 'c': c, 'r': rings})
out.sort(key=lambda o: o['n'])
with open('countries.js', 'w') as fh:
    fh.write('// Natural Earth 1:110m admin-0 countries (public domain), lon,lat x10 as integers.\n')
    fh.write('// a = area in km^2 computed on a sphere of radius 6371 km from these outlines (built by build_data.py)\n')
    fh.write('window.COUNTRIES=' + json.dumps(out, separators=(',', ':')) + ';\n')
for o in out:
    if o['n'] in ('Greenland', 'Russia', 'Brazil', 'Netherlands', 'United States of America', 'India', 'Canada', 'China', 'Australia', 'Dem. Rep. Congo', 'Indonesia'):
        print(o['n'], o['a'], o['c'])
af = sum(o['a'] for o in out if o['ct'] == 'Africa')
print('Africa', round(af))
