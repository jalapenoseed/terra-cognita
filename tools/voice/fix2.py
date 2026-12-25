import sys,json,os
CC=sys.argv[1]; sys.argv=['x',CC]
src=open('check2.py').read().split("L=json.load(open(f'list_")[0]; exec(src)
R=json.load(open(f'scores_{CC}.json')); T=0
for K,v in list(R.items()):
    k,x,w,s0=v[:4]; low=s0<(.56 if w else .82) and not re.search(r'\d',v[4]); redo=CC=='jp' and ('とうがらし' in x or 'はちがつ' in x or (k=='ume' and 'いつつ_' in x) or 'いつつ く' in x)
    if not(low or redo) or 'からい' in x: continue
    q=text(x,w); base=q.rstrip('.。?？!！'); best=None; sid,sp=CAST[k]
    ends=(['。','！'] if CC=='jp' else ['.','!',',']) if q[-1] not in '?？' else [q[-1]]
    for i,(e,m) in enumerate([(a,b) for b in (.95,.84,1.05) for a in ends]):
        y,sr=say(t,base+e,sid,sp*m,12,LANG); y=clean(y,sr)
        if y is None: continue
        s,h=score(y,sr,q); T+=1
        if best is None or s>best[0]: best=(s,h,y)
        if s>.97: break
    if best and (redo or best[0]>s0): sf.write('clips/'+K if K.endswith('.wav') else path(CC+k,x,w),best[2],sr); R[K]=[k,x,w,round(best[0],2),best[1],v[5]+1,v[6]]
    print(k,x,s0,'→',best and (round(best[0],2),best[1]),flush=True)
json.dump(R,open(f'scores_{CC}.json','w'),ensure_ascii=False)
