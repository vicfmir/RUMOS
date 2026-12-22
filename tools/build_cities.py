"""Gera data.json (cidades com nível de dificuldade e contorno dos estados).

Uso: python3 tools/build_cities.py PASTA_DAS_FONTES data.json
A pasta precisa ter mun.csv (kelvins/municipios-brasileiros), pop.csv (mapaslivres/municipios-br)
e uf.json (click_that_hood). As cidades turísticas ficam em tools/cities.txt.
"""
import csv, json, sys
from pathlib import Path

from build_shapes import UF, simplify
from pack import pack_cities, pack_ring

SRC, OUT = Path(sys.argv[1]), sys.argv[2]
rows=list(csv.DictReader(open(SRC/'mun.csv',encoding='utf-8')))
prow={r['municipio']:r for r in csv.DictReader(open(SRC/'pop.csv',encoding='utf-8'))}
pop={k:int(r['pop_21'] or 0) for k,r in prow.items()}
# região metropolitana: mesma microrregião de uma capital ou de cidade com 500 mil+ e sede a até 80 km dela
import math as _m
def _km(a,b):
    r=_m.pi/180;dl=(b[0]-a[0])*r;dn=(b[1]-a[1])*r
    h=_m.sin(dl/2)**2+_m.cos(a[0]*r)*_m.cos(b[0]*r)*_m.sin(dn/2)**2;return 6371*2*_m.asin(_m.sqrt(h))
_hubs=[r for r in rows if r['capital']=='1' or pop.get(r['codigo_ibge'],0)>=500000]
_hubm={}
for h in _hubs:_hubm.setdefault(prow[h['codigo_ibge']]['microregion'],[]).append((float(h['latitude']),float(h['longitude']),h['codigo_ibge']))
def metro(r):
    hs=_hubm.get(prow.get(r['codigo_ibge'],{}).get('microregion'),[])
    p=(float(r['latitude']),float(r['longitude']))
    return any(c!=r['codigo_ibge'] and _km(p,(la,lo))<=80 for la,lo,c in hs)
famous=set()
for line in open(Path(__file__).with_name('cities.txt'),encoding='utf-8'):
    line=line.strip()
    if line: famous.add(tuple(line.split('|')))
names={(r['nome'],UF[int(r['codigo_uf'])]) for r in rows}
print('MISSING',[f for f in famous if f not in names],file=sys.stderr)
famous.add(("Sant'Ana do Livramento",'RS'))
out=[];cnt=[0,0,0,0]
for r in rows:
    uf=UF[int(r['codigo_uf'])];p=pop.get(r['codigo_ibge'],0)
    mt=metro(r)
    t=1 if (r['capital']=='1' or p>=300000 or (r['nome'],uf) in famous) else 2 if p>=60000 else 0 if mt else 3 if p>=25000 else 0
    cnt[t]+=1
    out.append([r['nome'],uf,round(float(r['latitude']),4),round(float(r['longitude']),4),t,int(r['codigo_ibge']),p,1 if mt else 0])
print('tiers',cnt,file=sys.stderr)
# contorno dos estados (as divisas municipais ficam em tools/build_shapes.py)
g=json.load(open(SRC/'uf.json'));states={}
for f in g['features']:
    geom=f['geometry'];polys=geom['coordinates'] if geom['type']=='MultiPolygon' else [geom['coordinates']]
    states[f['properties']['sigla']]=[pack_ring([v for pt in simplify(p[0],0.01) for v in pt]) for p in polys]
json.dump(pack_cities(out,states),open(OUT,'w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
