import re,json,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
# Rebuilds src/lib/model-results.ts from the tables of ml/RESULTADOS.md:  python ml/make_results_data.py
sys.stdout.reconfigure(encoding='utf-8')
md=open(ROOT/'ml'/'RESULTADOS.md',encoding='utf-8').read()
def tables(md):
    out=[];cur=[]
    for line in md.split('\n')+['']:
        if line.startswith('|'): cur.append(line)
        else:
            if cur: out.append(cur);cur=[]
    return out
T=tables(md)
def rows(t): return [[c.strip() for c in r.strip('|').split('|')] for r in t[2:]]
def num(s):
    s=s.replace('%','').replace('\u00a0','').strip().replace(' ','')
    if s=='' : return None
    # "7,149" (thousands) vs "98,7" (decimal)
    return float(s.replace(',','.'))
for i,t in enumerate(T): print(i,t[0][:80],len(t)-2)

import html
def fotos(s): return int(s.replace(',','').replace('.','').strip())
P={'fruta':'fruit','verdura':'vegetable','carne':'meat','pollo':'chicken','pescado':'fish','pan':'bread','fruta y verdura (frutas/)':'fruitVegBig','productos nuevos':'newProducts'}
frescura=[dict(key=P[r[0]],photos=fotos(r[1]),acc=[num(r[2]),num(r[3])],spoiledBlocked=[num(r[4]),num(r[5])],freshBlocked=[num(r[6]),num(r[7])]) for r in rows(T[2])]
gate=[dict(cls=r[0],photos=fotos(r[1]),right=num(r[2]),notFood=num(r[3]),packaged=num(r[4])) for r in rows(T[3])]
C={'Fotos apartadas':'held','Fruta y verdura de frutas/':'fruitVeg','Productos nuevos':'newProducts','Platos preparados (nunca vistos)':'dishes'}
K={'fresco':'fresh','podrido':'spoiled','comida':'food'}
flow=[dict(set=C[r[0]],kind=K[r[1]],photos=fotos(r[2]),published=num(r[3]),blocked=num(r[4]),unchecked=num(r[5]),notFood=num(r[6])) for r in rows(T[4])]
thr=[dict(threshold=int(r[0].replace('%','')),spoiled=num(r[1]),fresh=num(r[2])) for r in rows(T[5])]
G={'Fruta y verdura fresca':'freshProduce','Pan fresco':'freshBread','Carne, pollo y pescado crudos':'rawMeat','Fruta y verdura podrida':'spoiledProduce','Pan con moho':'moldyBread','Latas':'cans','Cajas y envases':'boxes','Cosas que no son comida':'notFood'}
D={'se publica':'publish','se bloquea':'block','no se rechaza y no se juzga':'skip','se rechaza':'reject'}
web=[dict(group=G[r[0]],photos=fotos(r[1]),expected=D[r[2]],acc=num(r[3]),published=fotos(r[4]),blocked=fotos(r[5]),packaged=fotos(r[6]),notFood=fotos(r[7])) for r in rows(T[6])]
src={'Apartadas de frescura':'heldFresh','Apartadas del portero':'heldGate','Prueba ciega':'blind','Fruta y verdura de `frutas/`':'fruitVeg','Productos nuevos de `frutas/`':'newProducts','Platos preparados (Food-5K)':'dishes','Internet (Wikimedia Commons)':'web'}
sources=[dict(key=src[r[0]],photos=fotos(r[1])) for r in rows(T[1])]
cred=[]
for r in rows(T[7]):
    m=re.search(r'\((https[^)]*)\)',r[3])
    cred.append(dict(n=int(r[0].replace('#','')),author=html.unescape(r[1]).strip() or None,license=html.unescape(r[2]).strip(),url=m.group(1)))
def ts(name,typ,val): return f"export const {name}: {typ} = {json.dumps(val,ensure_ascii=False,indent=2)};\n\n"
out='''/**
 * What `ml/RESULTADOS.md` measured, as data, so the results screen shows it in both languages.
 * Generated from that report: change the report, not these numbers. Percentages are 0-100.
 */
'''
out+=ts('freshnessRows','{ key: string; photos: number; acc: [number, number]; spoiledBlocked: [number, number]; freshBlocked: [number, number] }[]',frescura)
out+=ts('gateRows','{ cls: string; photos: number; right: number; notFood: number; packaged: number }[]',gate)
out+=ts('flowRows','{ set: string; kind: string; photos: number; published: number; blocked: number; unchecked: number; notFood: number }[]',flow)
out+=ts('thresholdRows','{ threshold: number; spoiled: number; fresh: number }[]',thr)
out+=ts('webRows','{ group: string; photos: number; expected: string; acc: number; published: number; blocked: number; packaged: number; notFood: number }[]',web)
out+=ts('sourceRows','{ key: string; photos: number }[]',sources)
out+=ts('failureCredits','{ n: number; author: string | null; license: string; url: string }[]',cred)
open(ROOT/'src'/'lib'/'model-results.ts','w',encoding='utf-8',newline='\n').write(out)
print(len(out),'bytes', len(cred),'credits')
