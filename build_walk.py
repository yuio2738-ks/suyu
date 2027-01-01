"""python build_walk.py map.osm — convert a local OSM XML extract to a compact walking graph."""
import json, sys, xml.etree.ElementTree as ET
from pathlib import Path

trial = "--trial" in sys.argv[2:]
root=ET.parse(sys.argv[1]).getroot()
bounds=root.find('bounds')
west,south,east,north=[float(bounds.get(k)) for k in ('minlon','minlat','maxlon','maxlat')]
def allowed(el):
    tags={t.get('k'):t.get('v') for t in el.findall('tag')}
    if tags.get('foot',tags.get('access','yes')) not in ('yes','designated','permissive','official'):
        return False
    if tags.get('barrier') in ('wall','fence','gate','lift_gate') or tags.get('locked')=='yes':
        return False
    if el.tag=='node':
        return True
    if tags.get('area')=='yes' or tags.get('oneway:foot') or tags.get('access:conditional') or tags.get('foot:conditional'):
        return False
    kind=tags.get('highway')
    # Trial only. A road centreline is not evidence of a sidewalk or crossing.
    if trial and kind in ('primary','secondary') and tags.get('sidewalk') not in ('no','none'):
        return True
    if kind in ('primary','secondary','cycleway'):
        return tags.get('foot') in ('yes','designated') or tags.get('sidewalk') in ('both','left','right','yes')
    return kind in ('residential','living_street','service','footway','path','steps','pedestrian','unclassified','tertiary')
coords={}
for node in root.findall('node'):
    x,y=float(node.get('lon')),float(node.get('lat'))
    if west<=x<=east and south<=y<=north and allowed(node):
        coords[node.get('id')]=[x,y]
idx={}
edges=set()
major=set()
for way in root.findall('way'):
    if not allowed(way): continue
    highway=way.find("tag[@k='highway']").get('v')
    refs=[n.get('ref') for n in way.findall('nd')]
    for a,b in zip(refs,refs[1:]):
        if a in coords and b in coords and coords[a]!=coords[b]:
            edge=tuple(sorted((idx.setdefault(a,len(idx)),idx.setdefault(b,len(idx)))))
            edges.add(edge)
            if highway in ('primary','secondary','tertiary'):
                major.add(edge)
data=dict(attribution='© OpenStreetMap contributors',license='ODbL 1.0',url='https://www.openstreetmap.org/copyright',
          bounds=[west,south,east,north],nodes=[coords[k] for k in idx],edges=sorted(edges))
data['majorEdges']=[i for i,edge in enumerate(data['edges']) if edge in major]
data['centerlineEdges']=data['majorEdges']
Path('data/walk-trial.json' if trial else 'data/walk.json').write_text(json.dumps(data,separators=(',',':')))
print(len(idx),len(edges))
