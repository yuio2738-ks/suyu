"""Run python3 build_tiles.py after updating data/places.geojson."""
from pathlib import Path
from collections import defaultdict
import json,hashlib,math
root=Path(__file__).parent/'data'
data=json.loads((root/'places.geojson').read_text())
tiles=defaultdict(list)
manifest={'type':'FeatureCollection','schemaVersion':1,'referenceId':data['referenceId'],'features':[],'tiles':[]}
seen=set()
for f in data['features']:
    assert f['id'] not in seen
    seen.add(f['id'])
    if f['id']==data['referenceId']:
        manifest['features'].append(f)
        continue
    lon,lat=f['geometry']['coordinates']
    tiles[math.floor(lon*200),math.floor(lat*200)].append(f)
assert len(manifest['features'])==1
(root/'tiles').mkdir(exist_ok=True)
def encode(d):
    return json.dumps(d,ensure_ascii=False,separators=(',',':')).encode()
for key,features in sorted(tiles.items()):
    pts=[f['geometry']['coordinates'] for f in features]
    xs,ys=zip(*pts)
    content=encode({'type':'FeatureCollection','features':features})
    name=hashlib.sha256(content).hexdigest()[:16]+'.geojson'
    (root/'tiles'/name).write_bytes(content)
    manifest['tiles'].append(dict(file=name,ids=[f['id'] for f in features],bbox=[min(xs),min(ys),max(xs),max(ys)],categories=sorted({f['properties']['category'] for f in features})))
(root/'manifest.json').write_bytes(encode(manifest))
print(len(tiles),'tiles,',len(seen),'facilities')
