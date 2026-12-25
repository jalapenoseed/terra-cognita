# Builds the cast. Bodies: MakeHuman/MPFB base mesh and targets (CC0). Clothes, hair, faces and colour are made here.
import numpy as np, gzip, json, os, struct, subprocess, sys, cv2
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
D=os.environ.get('MPFB','../mpfb2')+'/src/mpfb/data/'; OUT='game/people/'
B=[];Q=[];QG=[];g=''
for l in open(D+'3dobjs/base.obj'):
    if l[:2]=='v ': B.append([float(x) for x in l.split()[1:4]])
    elif l[:2]=='g ': g=l[2:].strip()
    elif l[:2]=='f ': Q.append([int(p.split('/')[0])-1 for p in l.split()[1:]]); QG.append(g)
B=np.array(B); Q=[q if len(q)==4 else q+[q[-1]] for q in Q]; Q=np.array(Q); QG=np.array(QG)
VG=json.load(open(D+'mesh_metadata/basemesh_vertex_groups.json')); RIG=json.load(open(D+'rigs/standard/rig.game_engine.json')); RIG=RIG.get('bones',RIG); WJ=json.load(open(D+'rigs/standard/weights.game_engine.json'))['weights']
BN=[b for b in RIG]; BI={b:i for i,b in enumerate(BN)}; W0=np.zeros((len(B),len(BN)),np.float32)
for b,l in WJ.items():
    if b in BI:
        for i,x in l: W0[i,BI[b]]+=x
def idx(n): return np.concatenate([np.arange(a[0],a[1]+1) if isinstance(a,list) else [a] for a in VG[n]])
TC={}
def target(p):
    if p not in TC:
        d=np.zeros_like(B)
        for l in gzip.open(D+'targets/'+p+'.target.gz','rt'):
            q=l.split()
            if len(q)==4 and q[0][0]!='#': d[int(q[0])]=[float(q[1]),float(q[2]),float(q[3])]
        TC[p]=d
    return TC[p]
def noise3(p,f,seed=0,oct=3):
    r=np.random.default_rng(seed); s=np.zeros(len(p)); a=1
    def h(i): return np.modf(np.sin(i@np.array([127.1,311.7,74.7])+seed*17.3)*43758.5453)[0]%1
    for o in range(oct):
        q=p*f*2**o+o*7.1; i=np.floor(q); u=q-i; u=u*u*(3-2*u); v=0
        for c in range(8):
            k=np.array([c&1,c>>1&1,c>>2&1]); w=np.prod(np.where(k,u,1-u),1); v=v+w*h(i+k)
        s+=a*(v*2-1); a*=.5
    return s
def st(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
C=lambda h: np.array([int(h[i:i+2],16) for i in(1,3,5)],float)/255
def mix(a,b,t): t=np.asarray(t); return a*(1-t[...,None])+b*t[...,None]
def normals(V,T):
    n=np.zeros_like(V); f=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]])
    for k in range(3): np.add.at(n,T[:,k],f)
    return n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-12)
def tris(q): t=np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]]); return t[(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2])]
def compact(V,q,*att): u,i=np.unique(q,return_inverse=True); return (V[u],i.reshape(q.shape))+tuple(a[u] for a in att)
def subdiv(V,q,W,L=None,smooth=1.0): # one Catmull-Clark step on quads
    n=len(V); e=np.sort(np.concatenate([q[:,[0,1]],q[:,[1,2]],q[:,[2,3]],q[:,[3,0]]]),1); ue,inv,cnt=np.unique(e,axis=0,return_inverse=True,return_counts=True); inv=inv.reshape(4,-1).T; m=len(ue)
    def mid(A): return (A[ue[:,0]]+A[ue[:,1]])/2
    def cen(A): return A[q].mean(1)
    fc=cen(V); em=mid(V); acc=np.zeros_like(em); 
    for k in range(4): np.add.at(acc,inv[:,k],fc)
    inr=cnt==2; ev=em.copy(); ev[inr]=(1-smooth*.5)*em[inr]+smooth*.5*(acc[inr]/2)
    val=np.zeros(n); np.add.at(val,ue[:,0],1); np.add.at(val,ue[:,1],1); es=np.zeros_like(V); np.add.at(es,ue[:,0],em); np.add.at(es,ue[:,1],em); fs=np.zeros_like(V); fn=np.zeros(n)
    for k in range(4): np.add.at(fs,q[:,k],fc); np.add.at(fn,q[:,k],1)
    bd=np.zeros(n,bool); bd[ue[cnt==1].ravel()]=True; vv=V.copy(); i=~bd&(val>0); vv[i]=V[i]*(1-smooth)+smooth*((fs[i]/fn[i,None]+2*es[i]/val[i,None]+(val[i,None]-3)*V[i])/val[i,None])
    NV=np.concatenate([vv,ev,fc]); NW=np.concatenate([W,mid(W),cen(W)]); a=[NV]
    E=n+inv; F=n+m+np.arange(len(q)); nq=np.concatenate([np.stack([q[:,k],E[:,k],F,E[:,(k+3)%4]],1) for k in range(4)]); r=[NV,nq,NW]
    if L is not None: r.append(np.concatenate([L,mid(L),cen(L)]))
    return r
def lap(V,q,it,lam=.5,fix=None):
    e=np.concatenate([q[:,[0,1]],q[:,[1,2]],q[:,[2,3]],q[:,[3,0]]]); e=np.unique(np.sort(e,1),axis=0); e=e[e[:,0]!=e[:,1]]; n=np.zeros(len(V)); np.add.at(n,e[:,0],1); np.add.at(n,e[:,1],1)
    for _ in range(it):
        s=np.zeros_like(V); np.add.at(s,e[:,0],V[e[:,1]]); np.add.at(s,e[:,1],V[e[:,0]]); m=s/np.maximum(n,1)[:,None]; d=(m-V)*lam
        if fix is not None: d[fix]=0
        V=V+d
    return V
def border(q):
    e=np.concatenate([q[:,[0,1]],q[:,[1,2]],q[:,[2,3]],q[:,[3,0]]]); k=np.sort(e,1); _,i,c=np.unique(k,axis=0,return_index=True,return_counts=True); return e[i[c==1]]

class Person:
    def __init__(s,o):
        s.o=o; s.parts=[]; s.map={}; a=o.get('age',0); g=o['sex']; race=o.get('race',dict(caucasian=.42,asian=.40,african=.18)); V=B.copy()
        for t,ta in(('young',1-a),('old',a)):
            if ta<=0: continue
            for r,w in race.items(): V+=target(f'macrodetails/{r}-{g}-{t}')*w*ta
            for m,mw in o.get('muscle',{'average':1}).items():
                for f,fw in o.get('weight',{'average':1}).items(): V+=target(f'macrodetails/universal-{g}-{t}-{m}muscle-{f}weight')*mw*fw*ta
        for p,w in o.get('t',{}).items():
            for q in ([p.replace('*','l'),p.replace('*','r')] if '*' in p else [p]): V+=target(q)*w
        gy=V[idx('joint-ground')].mean(0)[1]; H=V[:13380,1].max()-gy; k=o['h']/H; V=(V-[0,gy,0])*k; s.k=k; s.V=V; s.W=W0
        s.J={b:V[idx(RIG[b]['head']['cube_name'])].mean(0) if RIG[b]['head'].get('cube_name') else np.zeros(3) for b in BN}; s.J['Root']=np.zeros(3)
        s.eye={d:V[idx(f'helper-{d}-eye')].mean(0) for d in'lr'}; s.er=(V[idx('helper-l-eye'),0].max()-V[idx('helper-l-eye'),0].min())/2
        s.mouth=V[idx('joint-mouth')].mean(0); mm=target('expression/units/caucasian/mouth-open')[:13380,1]*k; mz=(np.abs(V[:13380,0])<.003)&(mm<-.022); fz=V[:13380][mz][:,2].max(); s.mouth[1]=V[:13380][mz&(V[:13380,2]>fz-.004)][:,1].max()+.0004; s.ey=s.eye['l'][1]; s.hz=(V[:13380][(V[:13380,1]>s.ey)][:,2].max()+V[:13380][(V[:13380,1]>s.ey)][:,2].min())/2
        s.body=np.where(QG=='body')[0]; s.tree=cKDTree(V[:13380]); s.bn=normals(V,tris(Q[s.body])); s.zf=V[:13380][np.abs(V[:13380,1]-s.ey)<.02][:,2].max()
        s.fdir={}
    def M(s,name): # morph delta in metres
        return target(name)*s.k
    def out(s,V,floor): # push cloth out of the skin
        d,i=s.tree.query(V); n=s.bn[i]; h=((V-s.V[i])*n).sum(1); f=np.maximum(0,floor-h)*(d<.12); return V+n*f[:,None]
    def dom(s,W): return np.array(BN)[W.argmax(1)]
    # ---------------- skin
    def skin_col(s,P,N,face=False):
        o=s.o; b=C(o['skin']); n1=noise3(P,9,1); n2=noise3(P,60,2,2); c=np.ones((len(P),3))*b; red=b*np.array([1.04,.86,.82]); dk=b*np.array([.76,.68,.64])
        c=mix(c,red,np.clip(.25+n1*.25,0,.5)); c=mix(c,dk,np.clip(n2*.22,0,.3))
        for j in('lowerarm_l','lowerarm_r','calf_l','calf_r'): c=mix(c,red,.4*np.exp(-(np.linalg.norm(P-s.J[j],axis=1)/.05)**2))
        for j in('middle_01','index_01','ring_01','pinky_01','middle_02','index_02','ring_02'):
            for d in'lr': c=mix(c,red*.9,.5*np.exp(-(np.linalg.norm(P-s.J[f'{j}_{d}'],axis=1)/.013)**2))
        return c
    def face_map(s,P,N): # P: position for each texel of the head
        o=s.o; ex,ey,ez=np.abs(s.eye['l']); x=np.abs(P[:,0]); y=P[:,1]; z=P[:,2]; c=s.skin_col(P,N,True); b=C(o['skin']); front=st(-.02,.05,z-s.hz); m=s.mouth; old=o.get('age',0); fem=o['sex']=='female'
        red=b*np.array([1.05,.76,.70]); sh=b*np.array([.62,.50,.47])
        def blob(X,Y,rx,ry,p=2): return np.exp(-((np.abs(x-X)/rx)**p+(np.abs(y-Y)/ry)**p))*front
        c=mix(c,red,blob(ex*1.35,ey-.036,.022,.018)*.55); c=mix(c,red,blob(0,ey-.034,.013,.011)*.5); c=mix(c,red*.95,blob(0,m[1]-.034,.016,.010)*.2); c=mix(c,b*1.08,blob(0,ey+.045,.034,.018)*.4)
        c=mix(c,sh,blob(ex,ey+.0035,.021,.0125)*.48); c=mix(c,sh*1.1,blob(ex*.97,ey-.0135,.016,.0055)*.40); c=mix(c,sh*.8,blob(ex*.36,ey+.004,.007,.012)*.35)      # sockets
        nn=noise3(P,240,5,2); 
        if o.get('beard',0): bd=st(ey-.030,ey-.056,y)*st(s.hz-.035,s.hz+.0,z)*(1-blob(0,m[1],.026,.010,4)); bd*=1-blob(ex*1.5,ey-.043,.020,.020)*.9; c=mix(c,C(o['hair'])*.8+b*.25,np.clip(bd*(.45+.55*nn)*o['beard'],0,.8))
        # lips
        lw=.0258*o.get('lipw',1); u=np.clip(x/lw,0,1); cup=.0098*(1-u**2.2)*(1-.30*np.exp(-(x/.0042)**2)); low=.0128*(1-u**2.0); dy=y-(m[1]+o.get('lipy',0)); up=st(cup+.0013,cup-.0010,dy)*(dy>=0); dn=st(low+.0016,low-.0012,-dy)*(dy<0); L=np.maximum(up,dn)*(x<lw*1.02)*(z>s.hz+.04); lip=C(o.get('lip','#a55a48')); c=mix(c,lip*(.92+.16*nn[:,None]*.5),L*.86); c=mix(c,lip*.36,np.exp(-(dy/.00135)**2)*(x<lw*1.05)*(z>s.hz+.04)*.9); c=mix(c,sh,np.exp(-((x-lw*1.03)/.0035)**2-(dy/.004)**2)*front*.5)
        c=mix(c,sh*.55,np.exp(-((x-.0072)/.0036)**2-((y-(o.get('nosy',0)+(ey+m[1])/2-.0125))/.0026)**2)*front*.0)
        # brows, drawn hair by hair
        bi,bo=ex*.40,ex*1.82; t=np.clip((x-bi)/(bo-bi),0,1); arch=ey+.0185+o.get('browy',0)+.0062*np.sin(np.clip(t*1.25,0,1)*np.pi*.5)-.0085*np.clip(t-.62,0,1)**1.4*3; th=(.0036*(1-t**2.2)+.0009)*o.get('brow',1); d=(y-arch)/th; stroke=np.sin((x*1100+(y-arch)*820)+nn*2.4)*.5+.5; br=np.exp(-d**4)*(x>bi-.003)*(x<bo+.002)*st(bi-.004,bi+.004,x)*front; c=mix(c,C(o.get('browc',o['hair']))*.75,np.clip(br*(.42+.75*stroke),0,.93))
        # lash line and lid crease
        r=np.hypot((x-ex)/1.0,(y-ey)/.62); lid=np.exp(-((r-.0158)/.0016)**2)*(y>ey-.002)*front; c=mix(c,C('#1c100b'),lid*(.80 if fem else .55)); c=mix(c,C('#2a1a12'),np.exp(-((r-.0150)/.0014)**2)*(y<=ey-.002)*front*.42)
        if old>0: # lines of a long life
            for k,(yy,amp) in enumerate([(.038,.0022),(.047,.0026),(.056,.0020)]): c=mix(c,sh*.95,np.exp(-((y-(ey+yy+amp*np.sin(x*90+k)))/.0011)**2)*(x<.038)*front*.55*old)
            for a in(-.5,-.1,.3): px=x-ex-.019; py=y-ey-px*a; c=mix(c,sh,np.exp(-(py/.0011)**2)*(px>0)*(px<.017)*front*.6*old)
            nl=np.abs((x-.0165)-(ey-.036-y)*.36); c=mix(c,sh,np.exp(-(nl/.0018)**2)*(y<ey-.032)*(y>m[1]-.008)*front*.7*old); c=mix(c,sh,np.exp(-((np.hypot(x-ex,(y-ey)*1.1)-.021)/.0016)**2)*(y<ey-.006)*front*.5*old)
        if o.get('freck'): c=mix(c,b*np.array([.62,.48,.42]),(noise3(P,300,9,1)>.62)*blob(ex*.9,ey-.028,.03,.014)*.6)
        return np.clip(c,0,1)
    def skin(s,cover):
        V=s.V; q=Q[s.body]; y=V[q,1].mean(1); z=V[q,2].mean(1); dm=s.dom(s.W)[q[:,0]]; headq=np.isin(dm,['head','neck_01'])&(y>s.J['neck_01'][1]-.02); keep=np.array([not cover(p) for p in np.stack([V[q].mean(1)[:,0],y,z],1)]) if cover else np.ones(len(q),bool)
        # head, with its own cylindrical face map
        S=1024; hv,hq,hw,hi=compact(V,q[headq],s.W,np.arange(len(V))); hn=s.bn[hi]; y0,y1=hv[:,1].min(),hv[:,1].max(); cz=s.hz-.012; A=2.25; an=np.arctan2(hv[:,0],hv[:,2]-cz); uv=np.stack([an/(2*A)+.5,(hv[:,1]-y0)/(y1-y0)],1)
        T=tris(hq); wrap=(np.abs(an[T]).max(1)>2.4)&((an[T].max(1)-an[T].min(1))>3); pos=np.zeros((S,S,3)); nm=np.zeros((S,S,3)); zb=np.full((S,S),-9.); uvp=uv*[S,-S]+[0,S]
        for t in T[~wrap]:
            p=uvp[t]; lo=np.maximum(np.floor(p.min(0)).astype(int)-1,0); hi2=np.minimum(np.ceil(p.max(0)).astype(int)+1,S-1)
            if (hi2<=lo).any(): continue
            X,Y=np.meshgrid(np.arange(lo[0],hi2[0]+1)+.5,np.arange(lo[1],hi2[1]+1)+.5); d=(p[1,1]-p[2,1])*(p[0,0]-p[2,0])+(p[2,0]-p[1,0])*(p[0,1]-p[2,1])
            if abs(d)<1e-9: continue
            a=((p[1,1]-p[2,1])*(X-p[2,0])+(p[2,0]-p[1,0])*(Y-p[2,1]))/d; b=((p[2,1]-p[0,1])*(X-p[2,0])+(p[0,0]-p[2,0])*(Y-p[2,1]))/d; c=1-a-b; m=(a>-.04)&(b>-.04)&(c>-.04); P=a[...,None]*hv[t[0]]+b[...,None]*hv[t[1]]+c[...,None]*hv[t[2]]; rr=np.hypot(P[...,0],P[...,2]-cz); yi,xi=np.nonzero(m&(rr>zb[lo[1]:hi2[1]+1,lo[0]:hi2[0]+1])); 
            pos[yi+lo[1],xi+lo[0]]=P[yi,xi]; zb[yi+lo[1],xi+lo[0]]=rr[yi,xi]
        ok=zb>-1; im=np.ones((S,S,3))*C(s.o['skin']); P=pos[ok]; im[ok]=s.face_map(P,None); u8=(im[...,::-1]*255).astype(np.uint8); u8=cv2.inpaint(u8,(~ok).astype(np.uint8),3,cv2.INPAINT_TELEA) if (~ok).mean()<.5 else u8; cv2.imwrite(OUT+s.o['id']+'_face.webp',u8,[cv2.IMWRITE_WEBP_QUALITY,86])
        mo={n:sum((s.M('expression/units/caucasian/'+p)*w for p,w in l),np.zeros_like(V))[hi] for n,l in dict(blink=[('eye-left-closure',1),('eye-right-closure',1)],open=[('mouth-open',.62),('mouth-parling',.5)],smile=[('mouth-corner-puller',.8),('mouth-part-later',.10)],brow=[('eyebrows-left-up',.7),('eyebrows-right-up',.7)],frown=[('eyebrows-left-down',.8),('eyebrows-right-down',.8),('mouth-depression',.3)],oo=[('mouth-pursing',.7),('mouth-protusion',.3)]).items()}
        s.add('head',hv,T,hw,np.ones((len(hv),3)),tex='skin',map=s.o['id']+'_face.webp',uv=uv,N=hn,morph=mo,gloss=.52,tag='skin')
        bq=q[~headq&keep]; bv,bq2,bw,bi=compact(V,bq,s.W,np.arange(len(V))); col=s.skin_col(bv,None); nails=0
        for d in'lr':
            for f in('thumb_03','index_03','middle_03','ring_03','pinky_03'): pass
        s.add('limbs',bv,tris(bq2),bw,col,tex='skin',N=s.bn[bi],gloss=.55,tag='skin')
        # eyes
        for d in'lr':
            c=s.eye[d]; r=s.er*1.005; th=np.linspace(0,np.pi*.62,20); ph=np.linspace(0,2*np.pi,25)[:-1]; TH,PH=np.meshgrid(th,ph,indexing='ij'); ev=np.stack([np.sin(TH)*np.cos(PH),np.sin(TH)*np.sin(PH),np.cos(TH)],-1).reshape(-1,3); n=24; I,J=np.meshgrid(np.arange(19),np.arange(n),indexing='ij'); f=np.stack([I*n+J,(I+1)*n+J,(I+1)*n+(J+1)%n,I*n+(J+1)%n],-1).reshape(-1,4)
            t=TH.reshape(-1); ir=.44; iris=C(s.o.get('iris','#3b2213')); e=np.ones((len(ev),3))*C('#ddd0bd'); e=mix(e,C('#b98d7c'),st(.75,1.25,t)*.6); e=np.where((t<ir)[:,None],mix(iris*1.5,iris*.45,st(.2,ir,t)),e); e=np.where((t<.19)[:,None],C('#080504'),e); e=mix(e,iris*.25,np.exp(-((t-ir)/.035)**2)*.8)
            bump=1+.035*st(ir,.1,t); w=np.zeros((len(ev),len(BN)),np.float32); w[:,BI['head']]=1; s.add('eye_'+d,c+ev*r*bump[:,None],tris(f),w,e,tex=None,gloss=.08,N=ev,tag='eye',piv=c)
        for d in'lr':
            ii=np.concatenate([idx(f'helper-{d}-eyelashes-{k}') for k in(1,2)]); m=np.isin(Q,ii).all(1)
            if m.any(): lv,lq,lw,li=compact(V,Q[m],s.W,np.arange(len(V))); s.add('lash_'+d,lv,tris(lq),lw,np.ones((len(lv),3))*C('#160d09'),tex=None,gloss=.8,double=True,tag='lash',morph={'blink':mo and (s.M('expression/units/caucasian/eye-left-closure')+s.M('expression/units/caucasian/eye-right-closure'))[li]})
    def add(s,name,V,T,W,col,tex='cloth',N=None,uv=None,map=None,morph=None,gloss=.85,double=False,tag='cloth',lp=None,ln=None,piv=None,scale=1,bump=1,edge=False):
        N=normals(V,T) if N is None else N/np.linalg.norm(N,axis=1,keepdims=True); s.parts.append(dict(name=name,V=V,T=T,W=W,col=np.clip(col,0,1),tex=tex,N=N,uv=uv,map=map,morph=morph or {},gloss=gloss,double=double,tag=tag,lp=lp,ln=ln,scale=scale,bump=bump))
    # ---------------- cloth cut from the tights helper
    def shell(s,name,sel,ease,col,smooth=6,drape=None,fold=None,sub=1,hem=.010,tex='cloth',map=None,uvf=None,push=.004,gloss=.88,double=True,post=None,scale=1,bump=1,trim=None):
        m=QG=='helper-tights'; q=Q[m]; V=s.V; cen=V[q].mean(1); dm=s.dom(s.W); keep=sel(V,dm)[q].all(1); v,q2,w,ii=compact(V,q[keep],s.W,np.arange(len(V))); n=normals(v,tris(q2)); e=ease(v) if callable(ease) else ease; v=v+n*np.asarray(e).reshape(-1,1) if np.ndim(e) else v+n*e
        be=border(q2); bd=np.unique(be); v=lap(v,q2,smooth,.5,bd)
        for _ in range(26): # even out the cut line
            a=np.zeros_like(v); c=np.zeros(len(v)); np.add.at(a,be[:,0],v[be[:,1]]); np.add.at(a,be[:,1],v[be[:,0]]); np.add.at(c,be[:,0],1); np.add.at(c,be[:,1],1); v[bd]+=(a[bd]/c[bd,None]-v[bd])*.5
        if trim: v=trim(v,bd)
        v=lap(v,q2,3,.4,bd)
        if drape: v=drape(v)
        v=s.out(v,push)
        for _ in range(sub): v,q2,w=subdiv(v,q2,w)
        if fold: v=v+normals(v,tris(q2))*fold(v)[:,None]
        v=s.out(v,push)
        if post: v=post(v)
        s.finish(name,v,q2,w,col,hem,tex,map,uvf,gloss,double,scale,bump); return v,q2,w
    def finish(s,name,v,q2,w,col,hem=.010,tex='cloth',map=None,uvf=None,gloss=.88,double=True,scale=1,bump=1,uv=None):
        be=border(q2); n=normals(v,tris(q2)); nv=len(v)
        if hem and len(be): # turn the edges in so cloth has thickness
            u,i=np.unique(be,return_inverse=True); i=i.reshape(be.shape); iv=v[u]-n[u]*hem*.55; v2=np.concatenate([v,v[u],iv]); w2=np.concatenate([w,w[u],w[u]]); a=nv+i; b=nv+len(u)+i; q3=np.stack([a[:,1],a[:,0],b[:,0],b[:,1]],1); q2=np.concatenate([q2,q3]); src=np.concatenate([np.arange(nv),u,u]); v,w=v2,w2
        else: src=np.arange(nv)
        N=normals(v,tris(q2)); N[:nv]=n; c=col(v[src] if False else v) if callable(col) else np.ones((len(v),3))*C(col); U=uv[src] if uv is not None else (uvf(v) if uvf else None); s.add(name,v,tris(q2),w,c,tex=tex,N=N,uv=U,map=map,gloss=gloss,double=double,scale=scale,bump=bump)
    def ring(s,y,n=72,W=None,hip=True): # silhouette radius of the body at a height
        P=s.V[:13380]; dm=s.dom(s.W[:13380]); ok=~np.array([d.startswith(('upperarm','lowerarm','hand','thumb','index','middle','ring','pinky')) for d in dm]); P=P[ok]; m=np.abs(P[:,1]-y)<.022; p=P[m]; a=np.arctan2(p[:,0],p[:,2]); r=np.hypot(p[:,0],p[:,2]); th=np.linspace(-np.pi,np.pi,n+1)[:-1]; R=np.zeros(n)
        for i,t in enumerate(th): d=np.abs((a-t+np.pi)%(2*np.pi)-np.pi); R[i]=np.max(np.where(d<.22,r*np.cos(d),0))
        R=np.maximum(R,.06); k=np.array([1,2,3,2,1])/9; R=np.convolve(np.concatenate([R[-2:],R,R[:2]]),k,'valid'); return th,R
    def skirt(s,name,y0,y1,col,flare=1.5,pleats=22,amp=.012,map=None,tex='cloth',ease=.012,rep=1,lean=0,rows=34,n=192,waist=None,gloss=.86):
        ys=np.linspace(y0,y1,rows); th=np.linspace(-np.pi,np.pi,n+1); Rs=[]; prev=None
        for y in ys:
            t,R=s.ring(y); r=np.interp(th,np.concatenate([t,[np.pi]]),np.concatenate([R,[R[0]]]))+ease; prev=r if prev is None else np.maximum(r,prev+(y0-y1)/rows*.02); Rs.append(prev)
        Rs=np.array(Rs); hipi=int(rows*.28); f=(np.arange(rows)/(rows-1)); base=Rs[hipi]; R=np.where((np.arange(rows)<=hipi)[:,None],Rs,np.maximum(Rs,base*(1+(flare-1)*np.clip((f-f[hipi])/(1-f[hipi]),0,1)[:,None]**1.05)))
        ph=noise3(np.stack([np.sin(th)*2,np.cos(th)*2,th*0],1),1.3,sum(ord(ch) for ch in s.o['id'])%97)*1.5; ph[-1]=ph[0]; F=np.sin(th*pleats+ph)*.65+np.sin(th*(pleats//2+1)+ph*2)*.35; R=R+amp*F[None]*(f[:,None]**.8)*(1+.25*np.sin(f*9)[:,None]); hemw=.010*np.sin(th*5+1)+.006*np.sin(th*11); 
        Y=np.repeat(ys[:,None],n+1,1)+hemw[None]*f[:,None]**3; X=np.sin(th)[None]*R; Z=np.cos(th)[None]*R*1.0+lean*f[:,None]; V=np.stack([X,Y,Z],-1).reshape(-1,3); I,J=np.meshgrid(np.arange(rows-1),np.arange(n),indexing='ij'); m=n+1; q=np.stack([I*m+J,(I+1)*m+J,(I+1)*m+J+1,I*m+J+1],-1).reshape(-1,4)
        w=np.zeros((len(V),len(BN)),np.float32); k=np.clip((s.J['thigh_l'][1]-V[:,1])/(s.J['thigh_l'][1]-s.J['calf_l'][1]),0,1.6); side=np.clip(V[:,0]/.16,-1,1); tw=np.clip(k*.62,0,.72); w[:,BI['thigh_l']]=tw*(side*.5+.5); w[:,BI['thigh_r']]=tw*(-side*.5+.5); up=np.clip((V[:,1]-s.J['pelvis'][1]-.03)/.10,0,1); w[:,BI['spine_01']]=(1-tw)*up; w[:,BI['pelvis']]=(1-tw)*(1-up)
        uv=np.stack([np.tile(th/(2*np.pi)+.5,rows)*rep,1-np.repeat(f,n+1)],1); s.finish(name,V,q,w,col,.012,tex,map,None,gloss,True,uv=uv); s.sk=(ys,th,R,Z.reshape(rows,-1)); return V
    def tube(s,name,P,R,col,bone=None,tex='hair',seg=10,W=None,twist=0,flat=1.0,scale=1,close=True,gloss=.45,tag='hair',bump=1):
        P=np.asarray(P,float); n=len(P); R=np.broadcast_to(R,(n,)); t=np.gradient(P,axis=0); t/=np.linalg.norm(t,axis=1,keepdims=True)+1e-9; u=np.cross(t[0],[0,0,1.]); u=u if np.linalg.norm(u)>.1 else np.cross(t[0],[1.,0,0]); u/=np.linalg.norm(u); F=[]
        for i in range(n): u=u-t[i]*(u@t[i]); u/=np.linalg.norm(u); F.append((u,np.cross(t[i],u)))
        a=np.linspace(0,2*np.pi,seg+1)[:-1]; V=[];N=[];L=[]; s0=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))])
        for i in range(n):
            for b in a: d=F[i][0]*np.cos(b+twist*i)+F[i][1]*np.sin(b+twist*i)*flat; V.append(P[i]+d*R[i]); N.append(d); L.append([s0[i],b*R.max()*1.0,0])
        V=np.array(V); I,J=np.meshgrid(np.arange(n-1),np.arange(seg),indexing='ij'); q=np.stack([I*seg+J,I*seg+(J+1)%seg,(I+1)*seg+(J+1)%seg,(I+1)*seg+J],-1).reshape(-1,4); T=tris(q); w=np.zeros((len(V),len(BN)),np.float32)
        if W is not None: w[:]=np.repeat(W,seg,0)
        else: w[:,BI[bone]]=1
        c=np.ones((len(V),3))*C(col) if isinstance(col,str) else np.repeat(col,seg,0); lp=np.array(L); return dict(V=V,T=T,W=w,col=c,N=np.array(N),lp=lp,ln=np.tile([0,0,1.],(len(V),1)))
    def merge(s,name,L,**k):
        o=0; T=[]
        for p in L: T.append(p['T']+o); o+=len(p['V'])
        c=lambda a: np.concatenate([p[a] for p in L]); s.add(name,c('V'),np.concatenate(T),c('W'),c('col'),N=c('N'),lp=c('lp'),ln=c('ln'),**k)
    def patch(s,part,x0,x1,y0,y1,col,nx=8,ny=24,off=.0045,name='patch',tex='cloth',round_=0,gloss=.86):
        pr=[q for q in s.parts if q['name']==part][0]; P=pr['V'][pr['N'][:,2]>.05]; W=pr['W'][pr['N'][:,2]>.05]; t=cKDTree(P[:,:2]); X,Y=np.meshgrid(np.linspace(x0,x1,nx),np.linspace(y1,y0,ny)); 
        if round_: Y=Y-round_*np.cos((X-(x0+x1)/2)/(x1-x0)*np.pi)*np.clip((y1-Y)/(y1-y0),0,1)**4
        q=np.stack([X.ravel(),Y.ravel()],1); d,i=t.query(q,k=6); w=1/(d+.002); w/=w.sum(1,keepdims=True); z=(P[i][:,:,2]*w).sum(1)*.35+P[i][:,:,2].max(1)*.65; z=gaussian_filter(z.reshape(ny,nx),(1.2,.8),mode='nearest').ravel(); ed=np.minimum(np.minimum(X-x0,x1-X),np.minimum(Y-y0,y1-Y)).ravel(); V=np.stack([q[:,0],q[:,1],z+off*st(-.0001,.004,ed)+.0008],1); I,J=np.meshgrid(np.arange(ny-1),np.arange(nx-1),indexing='ij'); f=np.stack([I*nx+J,(I+1)*nx+J,(I+1)*nx+J+1,I*nx+J+1],-1).reshape(-1,4); T=tris(f); wt=(W[i]*w[...,None]).sum(1); c=np.ones((len(V),3))*C(col); c=np.where((ed<.0016)[:,None],c*.62,c); s.add(name,V,T,wt,c,tex=tex,gloss=gloss,double=True); return V.reshape(ny,nx,3),wt.reshape(ny,nx,-1)
    def buttons(s,G,n=5,col='#3a2a1c',r=.0042):
        V,W=G; ny,nx,_=V.shape; L=[]
        for k in range(n): i=int((k+.6)/n*(ny-1)); p=V[i,nx//2]; L.append(s.tube('',[p+[0,0,-.002],p+[0,0,.0012],p+[0,0,.0022]],[r,r,r*.6],col,W=np.repeat(W[i,nx//2][None],3,0),seg=10))
        s.merge('buttons',L,tex=None,gloss=.4,tag='cloth')
    # ---------------- hair
    def hairline(s,P): # signed height above the hairline
        o=s.o.get('line',{}); a=np.abs(np.arctan2(P[:,0],P[:,2]-s.hz+.005)); e=s.ey; k=np.array([0,.45,.8,1.15,1.42,1.62,1.9,2.4,np.pi]); y=np.array([.063,.061,.054,.030,-.004,.004,.012,-.030,-.052])+o.get('up',0)*np.array([1,1,1,.6,.2,0,0,0,0]); return P[:,1]-(e+np.interp(a,k,y))
    def cap(s,thick=.014,style='back',part=False,col=None,rough=1.0,name='hair'):
        V=s.V; q=Q[s.body]; dm=s.dom(s.W); hd=np.isin(dm[q[:,0]],['head','neck_01']); q=q[hd]; h=s.hairline(V); ear=np.zeros(len(V),bool); keep=(h[q].max(1)>-.012); ex=np.abs(V[q].mean(1)); mm=V[q].mean(1); earq=(np.abs(mm[:,0])>np.interp(mm[:,1],[s.ey-.05,s.ey+.03],[.060,.073]))&(np.abs(mm[:,2]-(s.hz-.004))<.026)&(mm[:,1]<s.ey+.018)&(mm[:,1]>s.ey-.055); q=q[keep&~earq]; v,q2,w,ii=compact(V,q,s.W,np.arange(len(V))); n=s.bn[ii]
        v=lap(v,q2,3,.5); 
        for _ in range(2): v,q2,w,n=subdiv(v,q2,w,n)
        n/=np.linalg.norm(n,axis=1,keepdims=True); h=s.hairline(v); jag=noise3(v,150,3,1)*.0035; t=thick*st(-.002,.030,h+jag)+.0006; hat=s.o.get('hatcap'); t=t if not hat else np.minimum(t,np.interp(v[:,1],[s.ey+.028,s.ey+.050],[thick,.0035])); a=np.arctan2(v[:,0],v[:,2]-s.hz); top=st(s.ey+.05,s.ey+.10,v[:,1])
        # comb direction coordinate: along the strand (u) and across it (vv)
        if style=='back': across=np.arctan2(v[:,0],v[:,1]-s.ey+.02)*.085; along=-(v[:,2]-s.hz)
        elif style=='side': across=v[:,2]-s.hz+v[:,1]*.25; along=np.abs(v[:,0])
        else: across=a*.075; along=v[:,1]
        str_=noise3(np.stack([across*1,along*.10,across*0],1),95,11,2); clump=noise3(np.stack([across,along*.14,across*0],1),30,12,2); t=t*(1+.24*str_*rough+.30*clump*rough)
        if part: t=t-thick*.85*np.exp(-(v[:,0]/.0035)**2)*st(-.05,.02,v[:,2]-s.hz+.03)*st(s.ey+.03,s.ey+.06,v[:,1]); t=np.maximum(t,.0004)
        v=v+n*t[:,None]; hide=h<-.001; v[hide]-=n[hide]*.003; c0=C(col or s.o['hair']); cc=np.ones((len(v),3))*c0*(1+.30*clump+.30*str_)[:,None]
        if part: sk=C(s.o['skin'])*.82; cc=mix(cc,sk,np.exp(-(v[:,0]/.0018)**2)*st(-.03,.03,v[:,2]-s.hz+.02)*st(s.ey+.03,s.ey+.06,v[:,1])*.9)
        lp=np.stack([along,across,across*0],1); s.add(name,v,tris(q2),w,np.clip(cc,.004,1),tex='hair',lp=lp,ln=np.tile([0,0,1.],(len(v),1)),gloss=.42,tag='hair')
    def braid(s,P,r,col,W,ribbon=None,name='braid'):
        P=np.asarray(P,float); n=len(P)*8; t0=np.linspace(0,1,len(P)); t=np.linspace(0,1,n); from_=lambda A: np.stack([np.interp(t,t0,A[:,k]) for k in range(A.shape[1])],1); Pc=gaussian_filter(from_(P),(5,0),mode='nearest'); Wc=from_(W).astype(np.float32); L=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(Pc,axis=0),axis=1))]); tg=np.gradient(Pc,axis=0); tg/=np.linalg.norm(tg,axis=1,keepdims=True); side=np.cross(tg,[0,0,1.]); side/=np.linalg.norm(side,axis=1,keepdims=True); fr=np.cross(side,tg); R=r*(1-.42*t**1.6); parts=[]
        for k in range(3): a=L/(r*4.6)*2*np.pi+k*2*np.pi/3; p=Pc+side*(np.sin(a)*R*.62)[:,None]+fr*(np.sin(2*a)*R*.36)[:,None]; parts.append(s.tube('',p,R*.56,col,W=Wc,seg=9))
        e=Pc[-1]; d=tg[-1]; tail=[e+d*x for x in np.linspace(-.004,.05,7)]; parts.append(s.tube('',tail,r*np.array([.5,.62,.60,.5,.36,.2,.03]),col,W=np.repeat(Wc[-1:],7,0),seg=9)); s.merge(name,parts,tex='hair',gloss=.42,tag='hair')
        if ribbon: rb=[e+d*x for x in np.linspace(-.010,.004,5)]; s.merge(name+'_rib',[s.tube('',rb,r*np.array([.55,.74,.78,.74,.55]),ribbon,W=np.repeat(Wc[-1:],5,0),seg=12)],tex='cloth',gloss=.6)
    def moustache(s,col,drop=.010,size=1,name='mous'):
        ey=s.ey; m=s.mouth; L=[]
        for sd in(-1,1):
            for j in range(3):
                x=np.linspace(.001,.030*size+j*.001,12); y=m[1]+.0168-j*.0030+.0012*np.sin(x*160)-drop*st(.012,.032,x); P=np.stack([x*sd,y,x*0],1); d,i=cKDTree(s.V[:13380][:,:2]).query(P[:,:2],k=12); z=np.array([s.V[ii][:,2].max() for ii in i]); z=gaussian_filter(z,2,mode='nearest'); P[:,2]=z+.0022-j*.0006; R=.0044*size*np.sin(np.clip(np.linspace(.12,1,12),0,1)*np.pi)**.6*np.linspace(1,.55,12)+.0004; p=s.tube('',P,R,col,bone='head',seg=8,flat=.7); n=noise3(np.stack([p['lp'][:,1]*1,p['lp'][:,0]*.1,p['lp'][:,0]*0],1),300,4,2); p['V']=p['V']+p['N']*(n*.0009)[:,None]; p['col']=p['col']*(1+.4*n)[:,None]; L.append(p)
        s.merge(name,L,tex='hair',gloss=.5,tag='hair')
    # ---------------- save
    def save(s):
        allV=np.concatenate([p['V'] for p in s.parts]); allN=np.concatenate([p['N'] for p in s.parts]); o=0; T=[]
        for p in s.parts: T.append(p['T']+o); o+=len(p['V'])
        T=np.concatenate(T); f=open(f'/tmp/ao{os.getpid()}.in','wb'); f.write(np.array([len(allV),len(T),len(allV)],np.int32).tobytes()); f.write(allV.astype(np.float32).tobytes()); f.write(T.astype(np.int32).tobytes()); f.write(np.concatenate([allV,allN],1).astype(np.float32).tobytes()); f.close(); subprocess.check_call(['/tmp/ao',f'/tmp/ao{os.getpid()}.in',f'/tmp/ao{os.getpid()}.out','96','.35','0']); ao=np.fromfile(f'/tmp/ao{os.getpid()}.out',np.float32)
        head=dict(id=s.o['id'],h=s.o['h'],bones=[[b,RIG[b]['parent'],[round(float(x),5) for x in s.J[b]]] for b in BN],eye=[round(float(x),5) for x in s.eye['l']],er=round(float(s.er),5),hz=float(s.hz),zf=float(s.zf),top=float(s.V[:13380,1].max()),mouth=[float(x) for x in s.mouth],parts=[]); blob=b''; o=0
        def put(a):
            nonlocal blob; blob+=b'\0'*((4-len(blob)%4)%4); p=len(blob); blob+=a.tobytes(); return p
        for p in s.parts:
            n=len(p['V']); a=ao[o:o+n]; a=np.maximum(a,.8) if p['name']=='patch' else a; o+=n; lo=p['V'].min(0)-.001; sc=(p['V'].max(0)+.001-lo)/65535; w=p['W']; top=np.argsort(-w,1)[:,:4]; tw=np.take_along_axis(w,top,1); tw=tw/np.maximum(tw.sum(1,keepdims=True),1e-6); wi=np.round(tw*255).astype(int); wi[:,0]+=255-wi.sum(1); e=dict(n=n,name=p['name'],tag=p['tag'],tex=p['tex'],map=p['map'],gloss=p['gloss'],double=p['double'],scale=p['scale'],bump=p['bump'],lo=[float(x) for x in lo],sc=[float(x) for x in sc]); lin=np.where(p['col']<=.04045,p['col']/12.92,((p['col']+.055)/1.055)**2.4)
            e['pos']=put(np.round((p['V']-lo)/sc).astype(np.uint16)); e['nor']=put(np.round(p['N']*127).astype(np.int8)); e['col']=put(np.round(np.sqrt(np.clip(lin,0,1))*255).astype(np.uint8)); e['ao']=put(np.round(np.clip(a,0,1)*255).astype(np.uint8)); e['bi']=put(top.astype(np.uint8)); e['bw']=put(wi.astype(np.uint8)); T=p['T'].astype(np.uint16 if n<65536 else np.uint32); e['idx']=put(T); e['ni']=T.size; e['i32']=n>=65536
            if p['uv'] is not None: e['uv']=put(p['uv'].astype(np.float32))
            if p['lp'] is not None: e['lp']=put(p['lp'].astype(np.float32))
            if p['morph']: 
                e['morph']={}
                for k,d in p['morph'].items(): m=max(np.abs(d).max(),1e-6); e['morph'][k]=[put(np.round(d/m*32767).astype(np.int16)),float(m)]
            head['parts'].append(e)
        j=json.dumps(head).encode(); j+=b' '*((4-len(j)%4)%4); open(OUT+s.o['id']+'.bin','wb').write(struct.pack('<I',len(j))+j+blob); print(s.o['id'],'verts',len(allV),'tris',len(T) and sum(len(p['T']) for p in s.parts),'KB',(len(j)+len(blob))//1024)
