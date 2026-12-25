import json,os,sys,re,hashlib,time
from lib import *
from scipy.signal import butter,sosfilt
CAST={'yo':(8,.92),'chema':(9,.92),'nacho':(7,.96),'lupita':(1,.92),'nieves':(4,.86),'rosa':(0,.90),'itzel':(3,.92)}
os.makedirs('clips',exist_ok=True)
def spell(x):  # how a Mexican says it, written so the model can't get it wrong
    x=re.sub('Xalapa','Jalapa',x); x=re.sub('xalapa','jalapa',x)
    x=re.sub(r'c(?=[eiéí])','s',x); x=re.sub(r'C(?=[eiéí])','S',x); x=x.replace('z','s').replace('Z','S'); x=re.sub(r'nahuas','nauas',x); return x
def path(k,x,w): return 'clips/'+hashlib.md5(f'{k}|{x}|{w}'.encode()).hexdigest()[:16]+'.wav'
hpf=butter(2,75,'high',fs=44100,output='sos')
def clean(y,sr):
    y=sosfilt(hpf,y); n=int(.01*sr); e=np.sqrt(np.convolve(y**2,np.ones(n)/n,'same')); T=e.max()*.018; k=np.where(e>T)[0]
    if len(k)==0: return None
    a=max(0,k[0]-int(.03*sr)); b=min(len(y),k[-1]+int(.09*sr)); y=y[a:b].copy(); f=int(.012*sr); y[:f]*=np.linspace(0,1,f); g=int(.05*sr); y[-g:]*=np.linspace(1,0,g)
    v=y[np.abs(y)>np.abs(y).max()*.05]; y*=.105/np.sqrt((v**2).mean()); p=np.abs(y).max(); return (np.tanh(y/.8)*.8 if p>.7 else y).astype(np.float32)
def make(t,k,x,w,tries=1):
    sid,sp=CAST[k]; q=spell(x); 
    if w: q=q[0].upper()+q[1:]+('?' if x.startswith(('qué','dónde','cuánto','cómo')) else '.'); q=('¿' if q.endswith('?') else '')+q
    y,sr=say(t,q,sid,sp*(.92 if w else 1),steps=8); return clean(y,sr),sr
if __name__=='__main__':
    L=json.load(open('list.json')); t=sup(); jobs=[(k,x,0) for k in L['s'] for x in L['s'][k]]+[(k,x,1) for k in L['w'] for x in L['w'][k]]
    t0=time.time();n=0;d=0
    for i,(k,x,w) in enumerate(jobs):
        p=path(k,x,w)
        if os.path.exists(p): continue
        y,sr=make(t,k,x,w)
        if y is None: y,sr=make(t,k,x,w)
        sf.write(p,y,sr); n+=1; d+=len(y)/sr
        if n%25==0: open('progress.txt','w').write(f'{i+1}/{len(jobs)} {time.time()-t0:.0f}s, {d:.0f}s of speech')
    open('progress.txt','w').write(f'done {len(jobs)} {time.time()-t0:.0f}s, {d:.0f}s of speech')
