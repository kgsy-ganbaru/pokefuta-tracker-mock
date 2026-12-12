"""Convert a copy of Natural Earth's Japan prefectures (public domain) to schematic paths."""
import json
import math
import sys
from pathlib import Path

# App IDs follow app/utils/pokefutaGrouping.ts, not JIS order.
APP_NAMES = """Hokkaido Aomori Iwate Miyagi Akita Yamagata Fukushima Ibaraki Tochigi Saitama Chiba Tokyo Kanagawa Gunma Niigata Toyama Ishikawa Fukui Gifu Shizuoka Aichi Yamanashi Nagano Mie Shiga Kyoto Osaka Hyōgo Nara Wakayama Tottori Shimane Okayama Yamaguchi Tokushima Kagawa Ehime Kochi Hiroshima Fukuoka Saga Nagasaki Miyazaki Kagoshima Okinawa Kumamoto Oita""".split()
source = json.loads(Path(sys.argv[1]).read_text())
out = {}

def area(points):
    return abs(sum(x*Y-X*y for (x,y),(X,Y) in zip(points,points[1:])))/2

def simplify(points, tolerance=0.017):
    if len(points)<4:
        return points
    x,y=points[0]
    X,Y=points[-1]
    dx,dy=X-x,Y-y
    den=dx*dx+dy*dy
    def distance(p):
        u,v=p[0]-x,p[1]-y
        t=max(0,min(1,(u*dx+v*dy)/den)) if den else 0
        return math.hypot(u-t*dx,v-t*dy)
    i=max(range(1,len(points)-1),key=lambda i:distance(points[i]))
    if distance(points[i]) <= tolerance:
        return [points[0],points[-1]]
    return simplify(points[:i+1],tolerance)[:-1] + simplify(points[i:],tolerance)

def projected(point):
    return round((point[0]-120)*100,1),round((46-point[1])*125,1)

def ringpath(ring):
    mid=len(ring)//2
    keep=simplify(ring[:mid+1])+simplify(ring[mid:])[1:-1]
    if len(keep)<3: return ''
    return 'M'+'L'.join(f'{x:g},{y:g}' for x,y in map(projected,keep))+'Z'

for f in source['features']:
    name=f['properties'].get('name')
    if name not in APP_NAMES: continue
    i=APP_NAMES.index(name)+1
    g=f['geometry']
    polys=g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
    major=max(polys,key=lambda poly:area(poly[0]))
    points=[projected(p) for p in major[0]]
    xs,ys=zip(*points)
    path=''.join(ringpath(r) for poly in polys if poly is major or area(poly[0])>=0.0008
                 for r in poly if r is poly[0] or area(r)>=0.002)
    assert path and i not in out
    out[i]={'d':path,'box':[min(xs),min(ys),max(xs),max(ys)]}
assert sorted(out)==list(range(1,48))
Path(sys.argv[2]).write_text(json.dumps(out,separators=(',',':'))+'\n')
