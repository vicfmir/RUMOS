import json, csv, math, sys, os
UF={11:'RO',12:'AC',13:'AM',14:'RR',15:'PA',16:'AP',17:'TO',21:'MA',22:'PI',23:'CE',24:'RN',25:'PB',26:'PE',27:'AL',28:'SE',29:'BA',31:'MG',32:'ES',33:'RJ',35:'SP',41:'PR',42:'SC',43:'RS',50:'MS',51:'MT',52:'GO',53:'DF'}
rows=list(csv.DictReader(open('/tmp/dl/mun.csv',encoding='utf-8')))
prow={r['municipio']:r for r in csv.DictReader(open('/tmp/dl3/pop.csv',encoding='utf-8'))}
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
for line in open('/tmp/build/cities.txt',encoding='utf-8'):
    line=line.strip()
    if line: famous.add(tuple(line.split('|')))
names={(r['nome'],UF[int(r['codigo_uf'])]) for r in rows}
print('MISSING',[f for f in famous if f not in names],file=sys.stderr)
famous.add(("Sant'Ana do Livramento",'RS'))
def dp(pts,eps):
    if len(pts)<3: return pts
    a,b=pts[0],pts[-1];dmax=0;i0=0
    dx,dy=b[0]-a[0],b[1]-a[1];L=math.hypot(dx,dy)
    for i in range(1,len(pts)-1):
        p=pts[i];d=abs(dy*(p[0]-a[0])-dx*(p[1]-a[1]))/L if L else math.hypot(p[0]-a[0],p[1]-a[1])
        if d>dmax:dmax=d;i0=i
    if dmax>eps: return dp(pts[:i0+1],eps)[:-1]+dp(pts[i0:],eps)
    return [a,b]
out=[];cnt=[0,0,0,0]
for r in rows:
    uf=UF[int(r['codigo_uf'])];p=pop.get(r['codigo_ibge'],0)
    mt=metro(r)
    t=1 if (r['capital']=='1' or p>=300000 or (r['nome'],uf) in famous) else 2 if p>=60000 else 0 if mt else 3 if p>=25000 else 0
    cnt[t]+=1
    out.append([r['nome'],uf,round(float(r['latitude']),4),round(float(r['longitude']),4),t,int(r['codigo_ibge']),p,1 if mt else 0])
print('tiers',cnt,file=sys.stderr)
os.makedirs('/home/user/maptap/mun',exist_ok=True)
tot=0;miss=0
for code,uf in UF.items():
    g=json.load(open(f'/tmp/dl2/mun-{code}.json'))
    m={}
    for f in g['features']:
        geom=f['geometry'];polys=geom['coordinates'] if geom['type']=='MultiPolygon' else [geom['coordinates']]
        rings=[]
        for poly in polys:
            s=dp(poly[0],0.003)
            if len(s)>=4: rings.append([v for x,y in s for v in (round(x,3),round(y,3))])
        m[f['properties']['id']]=rings
    s=json.dumps(m,separators=(',',':'));tot+=len(s)
    open(f'/home/user/maptap/mun/{uf}.json','w').write(s)
codes=set()
for uf in UF.values(): codes|=set(json.load(open(f'/home/user/maptap/mun/{uf}.json')).keys())
miss=[o for o in out if str(o[5]) not in codes]
print('poly bytes',tot,'missing',len(miss),[m[:2] for m in miss[:5]],file=sys.stderr)
# states outline
g=json.load(open('/tmp/dl/uf.json'));st={'type':'FeatureCollection','features':[]}
for f in g['features']:
    geom=f['geometry'];polys=geom['coordinates'] if geom['type']=='MultiPolygon' else [geom['coordinates']]
    st['features'].append({'type':'Feature','properties':{'uf':f['properties']['sigla']},'geometry':{'type':'MultiPolygon','coordinates':[[[[round(x,3),round(y,3)] for x,y in dp(p[0],0.01)]] for p in polys]}})
json.dump({'c':out,'s':st},open('/home/user/maptap/data.json','w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
