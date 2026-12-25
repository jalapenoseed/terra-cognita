import json,os,sys,re,time,difflib,unicodedata
CC=sys.argv[1]; import synth2
from synth2 import *
import pykakasi
kk=pykakasi.kakasi(); r=asr(LANG); t=sup(); F=f'scores_{CC}.json'; R=json.load(open(F)) if os.path.exists(F) else {}
def roma(s): return ''.join(i['hepburn'] for i in kk.convert(s))
def sound(s):
    if CC=='jp':
        s=re.sub(r'[。、？！…\s_・,.?!「」～]','',s); s=s.replace('は、','わ'); s=roma(s).lower(); s=re.sub('[^a-z0-9]','',s)
        for a,b in(('ou','o'),('uu','u'),('oo','o'),('aa','a'),('ii','i'),('ei','e'),('ee','e'),('ha','wa'),('wo','o'),('he','e')): s=s.replace(a,b)
        return s
    s=norm(s)
    for a,b in(('qu','k'),('ch','x'),('ce','se'),('ci','si'),('c','k'),('z','s'),('ss','s'),('lh','li'),('nh','ni'),('ge','je'),('gi','ji'),('h',''),('y','i'),('w','u'),(' ','')): s=s.replace(a,b)
    return re.sub(r'(.)\1+',r'\1',s)
def score(y,sr,x): h=hear(r,y,sr); return difflib.SequenceMatcher(None,sound(x),sound(h)).ratio(),h
L=json.load(open(f'list_{CC}.json')); J=[(k,x,0) for k in L['s'] for x in L['s'][k]]+[(k,x,1) for k in L['w'] for x in L['w'][k]]; t0=time.time()
for i,(k,x,w) in enumerate(J):
    p=path(CC+k,x,w); K=os.path.basename(p)
    if K in R: continue
    y,sr=sf.read(p,dtype='float32'); q=text(x,w); s,h=score(y,sr,q); lim=.62 if w else .84; tries=0; best=(s,h,y); sid,sp=CAST[k]
    alts=[(q,sp*.9,8),(q,sp*1.06,12),(x.replace('_','').replace(' ','') if CC=='jp' else q,sp*.95,10)] if not w else [(q,sp*.8,10),(q+' '+q if CC!='jp' else q,sp*.98,10)][:1]
    if s<lim:
        for (a,b,c) in alts:
            y2,_=say(t,a,sid,b,c,LANG); y2=clean(y2,sr)
            if y2 is None: continue
            s2,h2=score(y2,sr,q); tries+=1
            if s2>best[0]+.03: best=(s2,h2,y2)
            if s2>=lim: break
        if best[2] is not y: sf.write(p,best[2],sr)
    R[K]=[k,x,w,round(best[0],2),best[1],tries,round(f0(best[2],sr)) if not w else 0]
    if i%20==0: json.dump(R,open(F,'w'),ensure_ascii=False); open(f'chk_{CC}.txt','w').write(f'{i+1}/{len(J)} {time.time()-t0:.0f}s')
json.dump(R,open(F,'w'),ensure_ascii=False); open(f'chk_{CC}.txt','w').write(f'done {len(J)} {time.time()-t0:.0f}s')
