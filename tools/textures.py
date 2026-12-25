# Tileable surface textures. RGB = colour multiplier (0.5 is neutral), A = height (kept above .2 so RGB survives).
import numpy as np, cv2, sys
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter as gf, map_coordinates
rng=np.random.default_rng(7)
def fbm(n,beta=2.0,ax=1,ay=1,lo=1,hi=9999,seed=None):
    r=np.random.default_rng(seed if seed is not None else rng.integers(1e9)); f=np.fft.rfft2(r.standard_normal((n,n)))
    ky=np.fft.fftfreq(n)[:,None]*n/ay; kx=np.fft.rfftfreq(n)[None]*n/ax; k=np.hypot(kx,ky); k[0,0]=1
    a=k**(-(beta*.5+.62))*(k>=lo)*(k<=hi); a[0,0]=0; v=np.fft.irfft2(f*a,(n,n)); return v/v.std()
def n01(v,a=2.0): return np.clip(v/(2*a)+.5,0,1)
def st(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def blur(v,s): return gf(v,s,mode='wrap')
def warp(v,dx,dy): n=v.shape[0]; y,x=np.mgrid[0:n,0:n].astype(float); return map_coordinates(v,[y+dy,x+dx],order=1,mode='grid-wrap')
def cells(n,m,jit=.8,grid=None,seed=1,k=3):
    r=np.random.default_rng(seed)
    if grid: gx,gy=grid; j,i=np.mgrid[0:gy,0:gx]; p=np.stack([((i+.5+(j%2)*.5+(r.random(i.shape)-.5)*jit)/gx)%1,((j+.5+(r.random(i.shape)-.5)*jit)/gy)%1],-1).reshape(-1,2)
    else: p=r.random((m,2))
    t=cKDTree(p,boxsize=1.0); y,x=np.mgrid[0:n,0:n]; q=np.stack([(x+.5)/n,(y+.5)/n],-1).reshape(-1,2)%1
    d,i=t.query(q,k=k); return d.reshape(n,n,k),i.reshape(n,n,k),len(p),r
def edges(n,m,seed=1,w=None):
    d,i,_,_=cells(n,m,seed=seed,k=2); e=(d[...,1]-d[...,0])*n; return e if w is None else warp(e,*w)
def save(name,rgb,h,q=84,size=None):
    n=h.shape[0]; h=(h-h.min())/(h.max()-h.min()+1e-9); rgb=np.clip(rgb,0,1)
    m=rgb.reshape(-1,3).mean(0); rgb=np.clip(rgb*(.5/m.mean()),0,1)
    im=np.dstack([rgb[...,::-1],.22+.78*h]); im=(im*255+.5).astype(np.uint8)
    if size and size!=n: im=cv2.resize(im,(size,size),interpolation=cv2.INTER_AREA)
    cv2.imwrite(f'game/tex/{name}.webp',im,[cv2.IMWRITE_WEBP_QUALITY,q]); L[name]=(rgb,h)
L={}
C=lambda *c: np.array(c,float)/255
def mix(a,b,t): t=np.asarray(t)[...,None] if np.ndim(t)==2 else t; return a*(1-t)+b*t
def cracks(n,m,seed,w=1.1,amt=14):
    e=edges(n,m,seed,(fbm(n,2.6)*amt,fbm(n,2.6)*amt)); return np.exp(-(e/w)**2)*st(-.2,.9,fbm(n,3.0,seed=seed+5))
def plaster(n=1024):
    big=fbm(n,2.6); tro=fbm(n,2.0,ax=1,ay=3.2)*.5+fbm(n,1.8,ax=3,ay=1)*.5; fine=fbm(n,.9,lo=40); cr=np.maximum(cracks(n,26,3,1.3,22),cracks(n,120,9,.8,9)*.7)
    pits=st(1.9,2.8,fbm(n,1.2,lo=30))
    h=.5+tro*.055+big*.05+fine*.018-cr*.36-pits*.2
    base=np.ones((n,n,3))*C(238,233,224); b=mix(base,C(203,188,166),st(.2,1.8,big)*.55); b=mix(b,C(252,250,244),st(.3,1.9,fbm(n,2.2))*.6)
    drip=blur(st(.7,2.0,fbm(n,1.6,ax=1,ay=.10,lo=2)),1); b=mix(b,C(148,132,112),drip*.34); b=mix(b,C(120,104,86),n01(fbm(n,1.0,lo=60))*.16)
    b*= (1-cr*.62)[...,None]; b*=(1-pits*.35)[...,None]; b*=(1+tro*.03)[...,None]; save('plaster',b,h)
def coral(n=1024): # dressed blocks of reef coral, pitted
    rows=9; y,x=np.mgrid[0:n,0:n]/n; wx,wy=fbm(n,2.8)*.0055,fbm(n,2.8)*.0055; X=(x+wx)%1; Y=(y+wy)%1
    r=np.random.default_rng(4); hs=r.uniform(.8,1.25,rows); hs=np.cumsum(hs)/hs.sum(); row=np.searchsorted(hs,Y); top=np.concatenate([[0],hs])[row]; H=np.concatenate([[hs[0]],np.diff(hs)])[row]
    e=np.minimum(Y-top,top+H-Y); idx=np.zeros((n,n),int); dx=np.ones((n,n)); 
    for q in range(rows):
        c=np.cumsum(r.uniform(.6,1.5,6)); c=c/c[-1]; off=r.random(); m=row==q; XX=(X[m]+off)%1; k=np.searchsorted(c,XX); l=np.concatenate([[0],c])[k]; dx[m]=np.minimum(XX-l,c[k]-XX); idx[m]=q*6+k
    d=np.minimum(e,dx)*n; d=d+fbm(n,1.6,lo=8)*1.8; body=st(1.5,9,d); tone=r.random(rows*6)[idx]; hue=r.random(rows*6)[idx]
    c1,_,_,_=cells(n,5200,seed=8,k=1); holes=st(5.5,1.8,c1[...,0]*n+fbm(n,1.5,lo=20)*1.2)*st(-.4,1.0,fbm(n,2.2,lo=3)); worm=st(1.0,2.2,np.abs(fbm(n,2.2,lo=14))*-1+1.9)*.0
    h=.18+body*(.55+tone*.14)+fbm(n,1.7,lo=5)*.045*body-holes*.30*body+fbm(n,.8,lo=60)*.018
    b=mix(np.ones((n,n,3))*C(219,204,176),C(186,163,132),tone); b=mix(b,C(206,178,158),(hue>.72)*.55); b=mix(b,C(234,226,206),st(.4,2,fbm(n,2.0,lo=3))*.5); b=mix(b,C(112,104,86),st(.5,2.2,fbm(n,2.4))*.42)
    b*=(1-holes*.52*body)[...,None]; b=mix(C(150,132,110)*np.ones((n,n,3)),b,body); save('coral',b,h)
def cobble(n=1024):
    d,i,m,r=cells(n,0,jit=.62,grid=(13,14),seed=5,k=2); w=(fbm(n,2.4,lo=6)*2.0)
    e=(d[...,1]-d[...,0])*n+w; body=st(3,24,e); dome=np.sqrt(np.clip(body,0,1)); t=r.random(m)[i[...,0]]; t2=r.random(m)[i[...,0]]; tilt=(r.random(m)[i[...,0]]-.5)
    h=.10+dome*(.56+.22*t)+fbm(n,1.8,lo=9)*.03*body+fbm(n,1.0,lo=60)*.012
    pal=np.array([C(126,120,112),C(98,96,96),C(158,146,128),C(136,118,102),C(112,108,100),C(172,162,146),C(92,86,84)]); b=pal[(t*7).astype(int)%7]; b=b*(.86+.3*t2)[...,None]
    b=mix(b,b*1.28,st(.3,1.8,fbm(n,1.6,lo=12))*.6); b=mix(b,C(74,70,62)*np.ones((n,n,3)),st(.9,2.4,fbm(n,1.3,lo=20))*.5); b*=(.82+.26*dome)[...,None]
    dirt=mix(C(98,80,60)*np.ones((n,n,3)),C(66,54,42),n01(fbm(n,1.4,lo=10))); moss=st(.4,1.4,fbm(n,2.4)); dirt=mix(dirt,C(84,92,48),moss*.55); b=mix(dirt,b,st(1,8,e)); save('cobble',b,h)
def paver(n=1024):
    g=6; y,x=np.mgrid[0:n,0:n]/n; wx,wy=fbm(n,2.8)*.0028,fbm(n,2.8)*.0028; X=(x+wx)*g; Y=(y+wy)*g; J=np.floor(Y).astype(int)%g; X2=X+(J%2)*.5; I=np.floor(X2).astype(int)%g; fx=X2%1; fy=Y%1
    r=np.random.default_rng(12); T=r.random((g,g)); T2=r.random((g,g)); t=T[J,I]; t2=T2[J,I]; d=np.minimum(np.minimum(fx,1-fx),np.minimum(fy,1-fy))*n/g+fbm(n,1.5,lo=10)*1.5
    chip=st(1.2,2.4,fbm(n,1.7,lo=8))*st(26,4,d); body=st(2.5,8,d-chip*9); cr=cracks(n,60,31,1.0,12)*(t2>.62)
    h=.2+body*(.58+.12*t+(fx-.5)*.05*(t2-.5))+fbm(n,1.9,lo=4)*.03*body-cr*.22*body-st(1.6,2.6,fbm(n,1.0,lo=40))*.12*body
    pal=np.array([C(196,142,104),C(176,118,86),C(212,166,126),C(188,152,122),C(160,106,80),C(204,182,152)]); b=pal[(t*6).astype(int)%6]*(.9+.2*t2)[...,None]; b=mix(b,C(224,204,178),st(.3,2,fbm(n,2.0,lo=3))*.42); b=mix(b,C(112,82,64),st(.5,2,fbm(n,1.6,lo=6))*.40); b*=(1-cr*.5)[...,None]
    b=mix(mix(C(108,88,70)*np.ones((n,n,3)),C(74,60,48),n01(fbm(n,1.5,lo=8))),b,body); save('paver',b,h)
def wood(n=1024):
    g=6; y,x=np.mgrid[0:n,0:n]/n; I=np.floor(y*g).astype(int); f=(y*g)%1; r=np.random.default_rng(3); t=r.random(g)[I]; off=r.random(g)[I]
    grain=np.zeros((n,n)); 
    for q in range(g):
        m=I==q; v=fbm(n,1.7,ax=.09,ay=1,lo=1,seed=40+q); u=fbm(n,2.4,ax=.25,ay=1,seed=70+q); w=np.sin((f*9+u*.9+off*6)*np.pi*1.5); grain[m]=(v*.55+w*.55)[m]
    joints=np.zeros((n,n)); jx=(x+off)%1; joints=st(.0035,.0012,np.minimum(jx,1-jx)); gap=st(.030,.008,np.minimum(f,1-f)+fbm(n,1.8,ax=.3)*.004); split=st(1.5,2.6,fbm(n,1.8,ax=.04,ay=1.4,lo=2))
    kn=np.zeros((n,n)); ring=np.zeros((n,n))
    for q in range(9):
        cx,cy=r.random(),(r.integers(g)+r.uniform(.3,.7))/g; ddx=((x-cx+.5)%1-.5)*.62; ddy=(y-cy); dd=np.hypot(ddx,ddy)*n; kn=np.maximum(kn,st(13,6,dd)); ring=np.maximum(ring,st(46,10,dd)*(.5+.5*np.sin(dd*.62)))
    nail=np.zeros((n,n))
    for q in range(g):
        for s in (.2,.8): cx=(1-r.random(g)[q]*0-off[int((q+.5)/g*n),0]+.018)%1; dd=np.hypot(((x-cx+.5)%1-.5),(y-(q+s)/g))*n; nail=np.maximum(nail,st(4.6,3.2,dd))
    h=.62+grain*.06-gap*.55-joints*.5-split*.2-kn*.10+nail*.05+fbm(n,.9,ax=.3,lo=50)*.012
    b=mix(C(150,112,76)*np.ones((n,n,3)),C(196,160,118),n01(grain,1.6)); b=b*(.80+.36*t)[...,None]; b=mix(b,C(160,152,140),st(.0,1.8,fbm(n,2.0,ax=.3))*.5); b=mix(b,C(84,54,34),kn*.8); b=mix(b,b*.72,ring*.5); b*=(1-split*.45)[...,None]; b*=(1-np.maximum(gap,joints)*.82)[...,None]; b=mix(b,C(70,48,38),nail*.85); save('wood',b,h)
def rock(n=512):
    a=fbm(n,2.2); r1=-np.abs(fbm(n,2.0)); p,_,_,_=cells(n,900,seed=2,k=1); pit=st(6.5,1.5,p[...,0]*n+fbm(n,1.4,lo=10)*1.4)*st(-.5,.9,fbm(n,1.6,lo=3)); h=.55+a*.10+r1*.14-pit*.34+fbm(n,.8,lo=40)*.03
    b=mix(C(150,144,136)*np.ones((n,n,3)),C(104,100,96),n01(a)); b=mix(b,C(186,178,164),st(.5,2,fbm(n,1.7,lo=5))*.5); b=mix(b,C(126,128,92),st(.7,2.2,fbm(n,2.4))*.45); b*=(1-pit*.55)[...,None]; b*=(1+r1*.14)[...,None]; save('rock',b,h)
def earth(n=512):
    p,i,m,r=cells(n,1500,seed=6,k=2); t=r.random(m)[i[...,0]]; e=(p[...,1]-p[...,0])*n; clod=st(0,6,e)*(t>.35); h=.35+fbm(n,2.0)*.09+clod*.25*t+fbm(n,1.0,lo=30)*.04; b=mix(C(120,84,56)*np.ones((n,n,3)),C(78,52,34),n01(fbm(n,1.8))); b=mix(b,C(158,124,92),((t>.88)&(e>1.2))*.8); b*=(.8+.35*clod)[...,None]; save('earth',b,h)
def cloth(n=512):
    y,x=np.mgrid[0:n,0:n]; w=np.sin(x*np.pi/2.0)*np.sin(y*np.pi/2.0); slub=fbm(n,1.3,ax=.05,ay=1,lo=6)*.5+fbm(n,1.3,ax=1,ay=.05,lo=6)*.5; fold=fbm(n,3.2); h=.5+w*.10+slub*.07+fold*.10; b=np.ones((n,n,3))*C(226,222,214); b*=(1+slub*.05+w*.05)[...,None]; b=mix(b,C(188,176,156),st(.4,2,fbm(n,2.4))*.35); save('cloth',b,h,80)
def metal(n=512):
    rust=st(.1,1.1,fbm(n,1.9)+fbm(n,1.2,lo=16)*.4); h=.6-rust*.16+rust*fbm(n,1.0,lo=20)*.08+fbm(n,1.8)*.02; b=mix(C(196,196,190)*np.ones((n,n,3)),mix(C(158,92,52)*np.ones((n,n,3)),C(92,52,34),n01(fbm(n,1.3,lo=8))),rust*.75); save('metal',b,h)
def leaf(n=512):
    h=.5+fbm(n,1.6)*.08+fbm(n,1.0,ax=.2,ay=1.6,lo=10)*.08; b=mix(C(170,178,150)*np.ones((n,n,3)),C(232,236,196),n01(fbm(n,1.8))); b=mix(b,C(176,146,92),st(1.1,2.3,fbm(n,1.7,lo=4))*.55); save('leaf',b,h)
def skin(n=512):
    p,_,_,_=cells(n,16000,seed=3,k=1); por=st(1.9,.5,p[...,0]*n); h=.6-por*.22+fbm(n,1.6)*.05+fbm(n,1.0,lo=40)*.02; b=np.ones((n,n,3))*C(214,206,200); b=mix(b,C(226,190,176),n01(fbm(n,2.2))*.5); b=mix(b,C(178,158,146),st(1.0,2.4,fbm(n,1.4,lo=8))*.5); save('skin',b,h)
def thatch(n=512):
    s=np.maximum(fbm(n,1.1,ax=1,ay=.05,lo=8),fbm(n,1.1,ax=1,ay=.07,lo=8)); h=.4+s*.14; b=mix(C(120,92,54)*np.ones((n,n,3)),C(214,182,120),n01(s,1.8)); b=mix(b,C(110,100,80),st(.4,2,fbm(n,2.2))*.4); save('thatch',b,h)
def tile(n=512):
    h=.6+fbm(n,2.0)*.05+fbm(n,1.0,lo=30)*.035; li=st(.7,1.6,fbm(n,1.8,lo=3)+fbm(n,1.0,lo=20)*.4); b=mix(C(206,150,122)*np.ones((n,n,3)),C(158,100,80),n01(fbm(n,1.9))); b=mix(b,C(94,74,64),st(.5,2,fbm(n,2.0,lo=2))*.5); b=mix(b,C(168,164,132),li*.55); h=h+li*.05; save('tile',b,h)
def bark(n=512):
    y,x=np.mgrid[0:n,0:n]/n; f=(y*10+fbm(n,2.4,ax=1,ay=1)*.10)%1; ring=st(0,.14,f)*st(1,.7,f); fib=fbm(n,1.3,ax=1,ay=.08,lo=8); h=.3+ring*.4+fib*.07; b=mix(C(150,128,100)*np.ones((n,n,3)),C(196,174,142),n01(fib)); b*=(.55+.5*ring)[...,None]; b=mix(b,C(112,110,92),st(.4,2,fbm(n,2.2))*.4); save('bark',b,h)
def hair(n=512): # strands run along x
    a=fbm(n,1.2,ax=.03,ay=1,lo=6); b2=fbm(n,1.0,ax=.05,ay=1,lo=40); h=.5+a*.12+b2*.08; b=mix(C(120,116,112)*np.ones((n,n,3)),C(226,220,212),n01(a*.7+b2*.5,1.7)); save('hair',b,h)
for f in (hair,plaster,coral,cobble,paver,wood,rock,earth,cloth,metal,leaf,skin,thatch,tile,bark): f()
# contact sheet: lit from the left so relief is visible
S=[]
for k,(rgb,h) in L.items():
    g=np.gradient(h*h.shape[0]*.03); l=np.clip(.74-g[1]*.8-g[0]*.6,0,1.4); i=np.clip(rgb*1.5*l[...,None],0,1); i=cv2.resize((i[...,::-1]*255).astype(np.uint8),(340,340),interpolation=cv2.INTER_AREA); cv2.putText(i,k,(6,330),0,.7,(255,255,255),2); S.append(i)
while len(S)%5: S.append(np.zeros((340,340,3),np.uint8))
cv2.imwrite('/tmp/tex.png',np.vstack([np.hstack(S[i:i+5]) for i in range(0,len(S),5)]))
