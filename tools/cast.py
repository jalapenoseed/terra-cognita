import sys; sys.path.insert(0,'tools')
from people import *
HAIRB='#17100c'
def torso(p,sleeve=.5,low=None,neck=None): # vertices of a shirt: sleeve 0..1 upper arm, 1..2 forearm
    J=p.J; lo=low if low is not None else J['pelvis'][1]-.02; nk=neck if neck is not None else J['neck_01'][1]+.012
    def f(V,dm):
        ok=np.zeros(len(V),bool); arm=np.array([d.startswith(('upperarm','lowerarm','hand')) for d in dm]); leg=np.array([d.startswith(('calf','foot','ball')) for d in dm]); ok|=~arm&~leg&(V[:,1]>lo)&(V[:,1]<nk)
        for d in'lr':
            a,b,c=J['upperarm_'+d],J['lowerarm_'+d],J['hand_'+d]; t1=((V-a)@(b-a))/((b-a)@(b-a)); t2=((V-b)@(c-b))/((c-b)@(c-b)); sd=(V[:,0]>0)==(d=='l'); ok|=arm&sd&(t1<min(sleeve,1.3))&(t2<sleeve-1 if sleeve>1 else True)
        return ok
    return f
def trimT(p,lo,sleeve): # square the hems and cuffs after smoothing
    J=p.J
    def f(v,bd):
        for i in bd:
            x=v[i]; d='l' if x[0]>0 else 'r'; a,b,c=J['upperarm_'+d],J['lowerarm_'+d],J['hand_'+d]; ab=b-a; bc=c-b; t1=((x-a)@ab)/(ab@ab); t2=((x-b)@bc)/(bc@bc); near=np.linalg.norm(x-(a+ab*np.clip(t1,0,1)))<.11 or np.linalg.norm(x-(b+bc*np.clip(t2,0,1)))<.10
            if x[1]<lo+.07 and abs(x[0])<.24 and not (near and abs(x[0])>.2): v[i,1]=lo+(x[1]-lo)*.12
            elif sleeve<=1 and near and t1>sleeve-.32: v[i]=x+ab*(sleeve-t1)*.88
            elif sleeve>1 and near and t2>sleeve-1.35: v[i]=x+bc*(sleeve-1-t2)*.88
        return v
    return f
def trimL(p,down):
    y=p.J['calf_l'][1]+(p.J['foot_l'][1]-p.J['calf_l'][1])*down; top=p.J['pelvis'][1]+.045
    def f(v,bd):
        for i in bd: v[i,1]=y+(v[i,1]-y)*.12 if v[i,1]<.6 else top+(v[i,1]-top)*.15
        return v
    return f
def legs(p,down=1.0): # 1 = ankle
    J=p.J
    def f(V,dm):
        arm=np.array([d.startswith(('upperarm','lowerarm','hand','clavicle','spine_02','spine_03')) for d in dm]); y=J['calf_l'][1]+(J['foot_l'][1]-J['calf_l'][1])*down; return ~arm&(V[:,1]<J['pelvis'][1]+.052)&(V[:,1]>y)
    return f
def drapeT(p,y0,flare=.10,ease=0,arm=True): # below the chest, cloth falls instead of clinging
    def f(v):
        v=v.copy(); c=np.array([0,0,.005]); a=np.arctan2(v[:,0],v[:,2]-c[2]); r=np.hypot(v[:,0],v[:,2]-c[2]); m=(v[:,1]<y0)&(r<.34); bins=((a+np.pi)/(2*np.pi)*40).astype(int)%40; mx=np.zeros(40); od=np.argsort(-v[:,1]); last=y0+.12; top=(v[:,1]<y0+.10)&(v[:,1]>y0-.02)&(r<.3)
        for b in range(40): q=top&(bins==b); mx[b]=np.quantile(r[q],.9) if q.any() else 0
        mx=np.where(mx==0,mx[mx>0].mean(),mx); k=np.array([1,2,3,2,1])/9; mx=np.convolve(np.r_[mx[-2:],mx,mx[:2]],k,'valid')
        for i in od:
            if not m[i]: continue
            b=(a[i]+np.pi)/(2*np.pi)*40-.5; b0=int(np.floor(b))%40; t=b-np.floor(b); R=(mx[b0]*(1-t)+mx[(b0+1)%40]*t)*(.93+flare*(y0-v[i,1])); 
            if r[i]>R: 
                for q in(b0,(b0+1)%40): mx[q]=max(mx[q],r[i]*.985)
            else: v[i,0]=np.sin(a[i])*R; v[i,2]=c[2]+np.cos(a[i])*R
        return v
    return f
def folds(p,amp=.004,seed=1,drop=1.0): # gathers at elbows, armpits and waist, long drags down the body
    J=p.J
    def f(v):
        rg=1-np.abs(noise3(v*np.array([1.5,.50,1.5])+noise3(v,5,seed+9)[:,None]*.05,13,seed,2))*1.5; d=rg*.62+noise3(v,34,seed+4,2)*.16+np.sin(v[:,1]*70+noise3(v,7,seed+1)*3.5)*.25*np.exp(-((v[:,1]-J['spine_01'][1])/.09)**2); k=np.ones(len(v))*.75
        for b in('lowerarm_l','lowerarm_r','upperarm_l','upperarm_r'): k+=1.0*np.exp(-(np.linalg.norm(v-J[b],axis=1)/.075)**2)
        ly=st(J['spine_03'][1],J['spine_01'][1]-.05,v[:,1]); d+=np.sin(np.arctan2(v[:,0],v[:,2])*9+noise3(v,5,seed+7)*2.4)*.75*ly*(np.abs(v[:,0])<.22); return amp*d*k
    return f
def trouser_folds(p,amp=.005,seed=3):
    J=p.J
    def f(v):
        d=(1-np.abs(noise3(v*np.array([1.5,.55,1.5]),14,seed,2))*1.5)*.6+noise3(v,34,seed+4,2)*.15; k=np.ones(len(v))*.6
        for b in('calf_l','calf_r'): k+=np.exp(-(np.abs(v[:,1]-J[b][1])/.07)**2)
        an=np.exp(-((v[:,1]-J['foot_l'][1]-.05)/.07)**2); d+=np.sin(v[:,1]*120+noise3(v,12,seed+2)*3)*.55*an; k+=an; return amp*d*k
    return f
def widen(p,k=.02,k2=.03): # straight-legged trousers
    J=p.J
    def f(v):
        v=v.copy()
        for d in'lr':
            sd=(v[:,0]>0)==(d=='l'); a,b,c=J['thigh_'+d],J['calf_'+d],J['foot_'+d]; t=np.clip((a[1]-v[:,1])/(a[1]-c[1]),0,1); ax=np.where((v[:,1]>b[1])[:,None],a+(b-a)*np.clip((a[1]-v[:,1])/(a[1]-b[1]),0,1)[:,None],b+(c-b)*np.clip((b[1]-v[:,1])/(b[1]-c[1]),0,1.2)[:,None]); dv=v-ax; dv[:,1]=0; r=np.linalg.norm(dv,axis=1)+1e-6; m=sd&(t>.10); tgt=np.maximum(r,(.092-.022*t)*p.o.get('legw',1)); v[m]+=(dv/r[:,None]*((tgt-r)*st(.10,.35,t))[:,None])[m]
        return v
    return f
def seam(p,base,trim=None,plack=None,stripe=None,yoke=None): # colour of a shirt
    b=C(base)
    def f(v):
        n=noise3(v,22,8,2); c=np.ones((len(v),3))*b*(1+.10*n)[:,None]
        if stripe: c=np.where((np.modf((v[:,1]+.004*n+5)*stripe[1])[0]<stripe[2])[:,None],C(stripe[0]),c)
        if yoke: y=p.J['neck_01'][1]-v[:,1]; c=np.where((y<yoke[1])[:,None],yoke[0](v),c)
        if plack: c=np.where(((np.abs(v[:,0])<.014)&(v[:,2]>0))[:,None],C(plack),c)
        return c
    return f
def foot_cover(kind,p):
    J=p.J
    def f(c): # faces hidden by clothes
        return False
    return f
def feet(p,col,kind='boot',top=.13): # shoes grown from the foot itself
    V=p.V; q=Q[p.body]; m=V[q,1].mean(1)<top; v,q2,w,ii=compact(V,q[m],p.W,np.arange(len(V))); n=p.bn[ii]; sole=n[:,1]<-.5; toe=st(.05,.16,v[:,2]); from scipy.spatial import ConvexHull
    v,q2,w=subdiv(v,q2,w)
    for d in'lr':
        sg=1 if d=='l' else -1; m=v[:,0]*sg>0; f=V[:13380]; f=f[(f[:,0]*sg>0)&(f[:,1]<.082)]; h=ConvexHull(f).equations; cx=f[:,0].mean(); z0,z1=f[:,2].min(),f[:,2].max(); vv=v[m]; ax=np.stack([np.full(len(vv),cx)+(np.interp(vv[:,2],[z0,z1],[0,0])),np.minimum(vv[:,1],.034),np.clip(vv[:,2],z0+.035,z1-.040)],1); dr=vv-ax; dr/=np.linalg.norm(dr,axis=1,keepdims=True)+1e-9; nd=dr@h[:,:3].T; t=-(ax@h[:,:3].T+h[:,3])/np.where(nd>1e-6,nd,np.nan); t=np.nanmin(np.where(t>0,t,np.nan),1); hv=ax+dr*(t[:,None]+.006); u=st(.066,.100,vv[:,1]); an=vv+normals(v,tris(q2))[m]*.013; v[m]=hv*(1-u[:,None])+an*u[:,None]
    bd=np.unique(border(q2)); v=lap(v,q2,5,.5,bd); v[:,1]=np.maximum(v[:,1],-.004); lowm=v[:,1]<.010; v[lowm,1]=-.006; v[(v[:,1]>=.010)&(v[:,1]<.022)]+=0; v[bd,1]=top
    def cc(v): n=noise3(v,40,3,2); c=np.ones((len(v),3))*C(col)*(1+.30*n)[:,None]; c=np.where((np.abs(v[:,1]-top)<.012)[:,None],C(col)*.6,c); c=np.where((np.abs(v[:,1]-.024)<.004)[:,None],C(col)*.5,c); return np.where((v[:,1]<.010)[:,None],C('#2a1b12'),c)
    p.finish('shoes',v,q2,w,cc,.004,'metal' if False else 'skin',None,None,.5,False,2.0,1.4)
def sandals(p,col='#5b3820'):
    V=p.V[:13380]; W=p.W[:13380]; L=[]
    for d in'lr':
        s=1 if d=='l' else -1; f=(V[:,1]<.09)&(V[:,0]*s>0); P=V[f]; WW=W[f]
        x0,z0,z1=P[P[:,1]<.03][:,0].mean(),P[:,2].min(),P[:,2].max(); a=np.linspace(0,2*np.pi,41)[:-1]; o=[]
        for t in a:
            z=np.cos(t)*.5*(z1-z0+.012)+(z0+z1)/2; m=np.abs(P[:,2]-np.clip(z,z0+.01,z1-.02))<.018; lo=P[m&(P[:,1]<.035)][:,0]; mid,hw=(lo.min()+lo.max())/2,(lo.max()-lo.min())/2+.004; o.append([mid+np.sin(t)*hw*min(1,abs(np.sin(t))**.25+.0),z])
        o=np.array(o); n=len(o); top=np.stack([o[:,0],np.full(n,.004),o[:,1]],1); bot=top*[1,0,1]+[0,-.014,0]; c=np.array([[x0,.004,(z0+z1)/2],[x0,-.014,(z0+z1)/2]]); v=np.concatenate([top,bot,top,bot,c]); T=[]
        for i in range(n): j=(i+1)%n; T+=[[i,j,n+j],[i,n+j,n+i],[4*n,2*n+i,2*n+j],[4*n+1,3*n+j,3*n+i]]
        T=np.array(T)[:,::-1] if s<0 else np.array(T); N=normals(v,T); ce=v.mean(0); 
        if ((v-ce)*N).sum()<0: T=T[:,::-1]; N=-N
        w=np.zeros((len(v),len(BN)),np.float32); b=v[:,2]>p.J['ball_'+d][2]; w[b,BI['ball_'+d]]=1; w[~b,BI['foot_'+d]]=1; L.append(dict(V=v,T=T,W=w,col=np.ones((len(v),3))*C(col),N=N,lp=v*3,ln=N))
        for zc,yy,wd in((z0+(z1-z0)*.72,.05,.011),(z0+(z1-z0)*.60,.07,.010),(z0+(z1-z0)*.33,.10,.008)): # straps hug the foot
            m=np.abs(P[:,2]-zc)<.012; q=P[m]; xc=(q[:,0].min()+q[:,0].max())/2; an=np.linspace(-.25,np.pi+.25,16); pts=[]
            for t in an: dr=np.array([np.cos(t),np.sin(t)]); r=((q[:,:2]-[xc,.012])@dr).max()+.0022; pts.append([xc+dr[0]*r,.012+dr[1]*r,zc+(.004*np.sin(t))])
            k=p.tube('',pts,wd,col,W=np.repeat(WW[m].mean(0)[None],16,0),seg=8,flat=.22,tag='cloth'); L.append(k)
    p.merge('sandals',L,tex='skin',gloss=.55,tag='cloth')
EMB={}
def embroidery(name,base,cols,w=1024,h=512,kind='floral',seed=1):
    S=2; im=np.ones((h*S,w*S,3),np.float32)*C(base)[::-1]; r=np.random.default_rng(seed); c=[tuple(float(x) for x in C(k)[::-1]) for k in cols]
    P=lambda x,y:(int(x*S)%(w*S),int(y*S))
    def fl(x,y,R,n,a,b,ce,rot):
        for i in range(n):
            t=rot+i/n*2*np.pi; X,Y=x+np.sin(t)*R*.60,y-np.cos(t)*R*.60; cv2.ellipse(im,P(X,Y),(int(R*.27*S),int(R*.42*S)),np.degrees(t),0,360,a,-1,cv2.LINE_AA)
            for q in(-.10,0,.10): cv2.line(im,P(x+np.sin(t+q)*R*.25,y-np.cos(t+q)*R*.25),P(x+np.sin(t+q*.7)*R*.92,y-np.cos(t+q*.7)*R*.92),b,S,cv2.LINE_AA)
        cv2.circle(im,P(x,y),int(R*.26*S),ce,-1,cv2.LINE_AA)
        for i in range(7): cv2.circle(im,P(x+np.sin(i*.9)*R*.14,y+np.cos(i*.9)*R*.14),int(R*.035*S)+1,b,-1,cv2.LINE_AA)
    def lf(x,y,L,a,k):
        t=np.linspace(0,1,14); dx,dy=np.cos(a),np.sin(a); up=np.sin(t*np.pi)*L*.20; pts=np.concatenate([np.stack([x+dx*t*L-dy*up,y+dy*t*L+dx*up],1),np.stack([x+dx*t*L+dy*up,y+dy*t*L-dx*up],1)[::-1]]); cv2.fillPoly(im,[(pts*S).astype(np.int32)],k,cv2.LINE_AA); cv2.line(im,P(x,y),P(x+dx*L*.9,y+dy*L*.9),tuple(q*.6 for q in k),S,cv2.LINE_AA)
    def band(y,t,k): im[int(y*S):int((y+t)*S)]=k
    if kind=='floral':
        band(h-26,26,c[0]); band(h-34,5,c[2]); band(h-196,4,c[2]); band(h-188,8,c[0])
        for i in range(64): cv2.fillPoly(im,[np.array([[i*w/64*S,(h-2)*S],[(i+.5)*w/64*S,(h-22)*S],[(i+1)*w/64*S,(h-2)*S]],np.int32)],c[2],cv2.LINE_AA)
        for i in range(10):
            x=(i+.5)*w/10; y=h-110; [lf(x,y,58,a,c[3]) for a in(.5,2.6,-.5,3.7,1.57,-1.57)]; fl(x,y,40 if i%2 else 33,8 if i%2 else 6,c[i%2],c[1-i%2] if len(c)>1 else c[2],c[2],i)
            for q in range(5): cv2.circle(im,P(x+w/20+np.sin(q*1.26)*9,y+np.cos(q*1.26)*9),4*S,c[1],-1,cv2.LINE_AA)
            cv2.circle(im,P(x+w/20,y),4*S,c[2],-1,cv2.LINE_AA)
        for _ in range(70): x,y=r.random()*w,20+r.random()*(h-240); [cv2.circle(im,P(x+np.sin(q*1.57)*5,y+np.cos(q*1.57)*5),2*S+1,c[r.integers(2)],-1,cv2.LINE_AA) for q in range(4)]
    if kind=='yoke':
        for i in range(0,w,8): cv2.line(im,(i*S,0),(i*S,int(h*.60)*S),tuple(q*.97 for q in C(base)[::-1]),S)
        band(h*.30,h*.012,c[0]); band(h*.325,h*.012,c[2]); band(h*.60,h*.014,c[0]); band(h*.63,h*.008,c[1])
        for i in range(48): x=(i+.5)*w/48; cv2.fillPoly(im,[(np.array([[x-9,h*.655],[x,h*.695],[x+9,h*.655]])*S).astype(np.int32)],c[i%2],cv2.LINE_AA)
        for i in range(12): x=(i+.5)*w/12; y=h*.47; [lf(x,y,46,a,c[3]) for a in(.35,2.8,-.35,3.5)]; fl(x,y,34 if i%2 else 28,8 if i%2 else 6,c[i%2],c[2],c[2],i*.7); cv2.circle(im,P(x+w/24,y),6*S,c[2],-1,cv2.LINE_AA); cv2.circle(im,P(x+w/24,y-20),4*S,c[0],-1,cv2.LINE_AA); cv2.circle(im,P(x+w/24,y+20),4*S,c[0],-1,cv2.LINE_AA)
    if kind=='bars':
        for j in range(0,h,34): band(j,15,c[0]); band(j+21,3,c[0])
    if kind=='stripe':
        for i in range(40): 
            x=i*w/40; k=[c[0],c[1],c[2],c[1]][i%4]; im[:,int(x*S):int((x+[3,7,2,5][i%4])*S)]=k
        for i in range(0,w,16): cv2.line(im,(i*S,(h-24)*S),(i*S,h*S),c[2],2*S)
    if kind=='check':
        for i in range(0,w,32): im[:,i*S:(i+16)*S]=im[:,i*S:(i+16)*S]*.45+np.array(c[0])*.55
        for j in range(0,h,32): im[j*S:(j+16)*S]=im[j*S:(j+16)*S]*.45+np.array(c[0])*.55
        band(h-30,8,c[1]); band(h-16,4,c[1])
    im=cv2.resize(im,(w,h),interpolation=cv2.INTER_AREA); n=cv2.resize(r.standard_normal((h//2,w//2)).astype(np.float32),(w,h))*.02; st_=1+.05*np.sin(np.arange(w)*1.7)[None,:,None]*np.sin(np.arange(h)*1.7)[:,None,None]; im=np.clip(im*st_+n[...,None],0,1); cv2.imwrite(OUT+name+'.webp',(im*255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,84]); return name+'.webp'
def yokeuv(p,R=.36): # rings round the neck
    c=p.J['neck_01']+[0,.02,0]
    return lambda v: np.stack([np.arctan2(v[:,0],v[:,2]-c[2])/(2*np.pi)*2+.5,1-np.clip(np.sqrt((v[:,0]*.92)**2+(v[:,2]-c[2])**2+((v[:,1]-c[1])*1.0)**2)/R,0,.999)],1)
def apron(p,col,y0,y1,half=1.0,map=None,name='apron',sash=None):
    ys,th,R,Z=p.sk; n=34; m=22; Y=np.linspace(y0,y1,m); t=np.linspace(-half,half,n); V=[];uv=[]
    for j,y in enumerate(Y):
        k=(ys[0]-y)/(ys[0]-ys[-1])*(len(ys)-1); a=int(np.clip(k,0,len(ys)-2)); f=k-a; r=np.interp(t,th,R[a]*(1-f)+R[a+1]*f); z=np.interp(t,th,Z[a]*(1-f)+Z[a+1]*f); w=j/(m-1)
        for i in range(n): tt=t[i]; V.append([np.sin(tt)*(r[i]+.010+.004*np.sin(tt*14)*w),y-.012*w*np.cos(tt/half*1.4)*0,z[i]+.010+.006*np.sin(tt*11+1)*w]); uv.append([i/(n-1),1-w])
    V=np.array(V); I,J=np.meshgrid(np.arange(m-1),np.arange(n-1),indexing='ij'); q=np.stack([I*n+J,(I+1)*n+J,(I+1)*n+J+1,I*n+J+1],-1).reshape(-1,4); sk=[x for x in p.parts if x['name']=='skirt'][0]; _,i=cKDTree(sk['V']).query(V); p.finish(name,V,q,sk['W'][i],col,.008,'cloth',map,None,.86,True,uv=np.array(uv))
    b=[]; a=np.linspace(-np.pi,np.pi,60); r=np.interp(a,th,R[0]); b=np.stack([np.sin(a)*(r+.013),np.full(60,y0+.004)+.006*np.cos(a),np.cos(a)*(r+.013)],1); w=np.zeros((60,len(BN)),np.float32); w[:,BI['spine_01']]=1; p.merge('sash',[p.tube('',b,.0135*(1+.10*np.sin(a*9)),sash or col,W=w,seg=12,flat=.26)],tex='cloth',gloss=.86,tag='cloth')
def shawl(p,map,low=.12,name='rebozo'): # rebozo: over the shoulders, ends hanging in front
    J=p.J; sel=torso(p,.72,J['spine_02'][1]-.02,J['neck_01'][1]+.03)
    def s2(V,dm): return sel(V,dm)
    def dr(v): v=lap(v,q0[0],22,.5); return v
    m=QG=='helper-tights'; q=Q[m]; V=p.V; dm=p.dom(p.W); keep=sel(V,dm)[q].all(1); v,q2,w,_=compact(V,q[keep],p.W,np.arange(len(V))); a=np.arctan2(v[:,0],v[:,2]); front=(np.abs(v[:,0])<.045)&(v[:,2]>0.02); kq=~front[q2].any(1); v,q2,w=compact(v,q2[kq],w); n=normals(v,tris(q2)); v=v+n*.022; be=border(q2); bd=np.unique(be)
    for _ in range(40):
        A=np.zeros_like(v); K=np.zeros(len(v)); np.add.at(A,be[:,0],v[be[:,1]]); np.add.at(A,be[:,1],v[be[:,0]]); np.add.at(K,be[:,0],1); np.add.at(K,be[:,1],1); v[bd]+=(A[bd]/K[bd,None]-v[bd])*.5
    v=lap(v,q2,26,.5,bd); v=p.out(v,.016); v,q2,w=subdiv(v,q2,w); v=v+normals(v,tris(q2))*(.011*(np.sin((v[:,1]*1.0+np.abs(v[:,0])*1.2)*85+noise3(v,8,3)*2.5)*.6+noise3(v,20,4,2)*.5))[:,None]; w=lap(w,q2,10,.5); w/=w.sum(1,keepdims=True); uvf=lambda v: np.stack([(np.abs(v[:,0])+v[:,1]*.6)*1.4,v[:,1]*.9],1); p.finish(name,v,q2,w,'#ffffff',.010,'cloth',map,uvf,.9,True)
    for s in(-1,1):
        N=30; t=np.linspace(0,1,N); top=np.array([s*.075,J['neck_01'][1]-.045,.10]); P=[];
        for k in t: P.append([s*(.075+.030*np.sin(k*1.6)),top[1]-k*(top[1]-J['pelvis'][1]+low),0])
        P=np.array(P); V13=p.V[:13380]; 
        for i in range(N): m=(np.abs(V13[:,1]-P[i,1])<.03)&(np.abs(V13[:,0]-P[i,0])<.05)&(V13[:,2]>0); P[i,2]=(V13[m][:,2].max() if m.any() else .1)
        P[:,2]=np.maximum.accumulate(gaussian_filter(P[:,2],2,mode='nearest'))*1.0+.030; hd=int(N*.16); u=np.linspace(0,1,hd); P[:hd,2]=(-.030)*(1-np.sin(u*np.pi/2))+P[hd,2]*np.sin(u*np.pi/2); P[:hd,1]=top[1]+.040+(P[hd,1]-top[1]-.040)*(1-np.cos(u*np.pi/2)); P[:hd,0]=s*(.080+(abs(P[hd,0])-.080)*u); 
        if hasattr(p,'sk'): ys,th,R,Z=p.sk; P[:,2]=np.maximum(P[:,2],np.array([np.interp(0.4,th,Z[min(len(ys)-1,max(0,int((ys[0]-y)/(ys[0]-ys[-1])*(len(ys)-1))))]) if y<ys[0] else 0 for y in P[:,1]])+.028)
        W=12; x=np.linspace(-1,1,W); V=[];uv=[];wt=[]
        for i in range(N):
            for j in range(W): V.append([P[i,0]+x[j]*(.045+.022*t[i]),P[i,1]+.004*np.sin(j*1.7),P[i,2]-.014*x[j]**2+.007*np.sin(x[j]*7+t[i]*3)]); uv.append([x[j]*.12+.3,1-t[i]]); k=np.zeros(len(BN),np.float32); u=st(0,.55,t[i]); k[BI['spine_03']]=1-u; k[BI['spine_01']]=u*(1-st(.5,1,t[i])); k[BI['pelvis']]=u*st(.5,1,t[i]); wt.append(k)
        V=np.array(V); I,Jj=np.meshgrid(np.arange(N-1),np.arange(W-1),indexing='ij'); q=np.stack([I*W+Jj,(I+1)*W+Jj,(I+1)*W+Jj+1,I*W+Jj+1],-1).reshape(-1,4); p.finish(name+str(s),V,q,np.array(wt),'#ffffff',.006,'cloth',map,None,.9,True,uv=np.array(uv))
def collar(p,col):
    J=p.J; c=J['neck_01']+[0,.018,.010]; V=p.V[:13380]; a=np.linspace(.16,2*np.pi-.16,49); R=[]
    for t in a: d=np.array([np.sin(t),np.cos(t)]); m=np.abs(V[:,1]-c[1])<.018; q=V[m][:,[0,2]]-[0,c[2]]; q=q[np.hypot(q[:,0],q[:,1])<.11]; R.append((q@d).max())
    R=np.array(R); rows=[]; fr=np.exp(-np.minimum(a,2*np.pi-a)**2/.35)
    for k,(up,out) in enumerate([(-.012,.012),(.022,.010),(.026,.015),(.010,.024),(-.014,.036)]): rows.append(np.stack([np.sin(a)*(R+out+.012*fr*(k==4)),c[1]+up-.018*np.cos(a)-.030*fr*(k==4),c[2]+np.cos(a)*(R+out+.010*fr*(k>2))],1))
    v=np.concatenate(rows); n=len(a); I,K=np.meshgrid(np.arange(4),np.arange(n-1),indexing='ij'); q=np.stack([I*n+K,(I+1)*n+K,(I+1)*n+K+1,I*n+K+1],-1).reshape(-1,4); w=np.zeros((len(v),len(BN)),np.float32); w[:,BI['spine_03']]=.7; w[:,BI['neck_01']]=.3; v,q,w=subdiv(v,q,w,smooth=.6); p.finish('collar',v,q,w,col,.004,'cloth')
def kerchief(p,col,name='kerchief'):
    J=p.J; c=J['neck_01']+[0,.030,.012]; V=p.V[:13380]; L=[]; a=np.linspace(0,2*np.pi,33); pts=[]
    for t in a: d=np.array([np.sin(t),np.cos(t)]); m=np.abs(V[:,1]-c[1])<.02; q=V[m][:,[0,2]]-[0,c[2]]; q=q[np.hypot(q[:,0],q[:,1])<.12]; r=(q@d).max()+.010; pts.append([d[0]*r,c[1]+.012-.040*(np.cos(t)*.5+.5)**2,c[2]+d[1]*r])
    w=np.zeros((33,len(BN)),np.float32); w[:,BI['neck_01']]=.5; w[:,BI['spine_03']]=.5; k=p.tube('',pts,.0135*(1+.25*np.sin(a*7)*.6),col,W=w,seg=14,flat=.62); k['V']+=k['N']*(noise3(k['V']*np.array([1,1.6,1]),62,3,2)*.0052)[:,None]; L.append(k); f=np.array(pts[0])
    kn=p.tube('',[f+[0,.004,.004],f+[0,-.004,.016],f+[0,-.014,.018]],[.010,.017,.010],col,W=w[:3],seg=10); L.append(kn)
    for s in(-1,1): e=[f+np.array([s*.010*i+s*.004,-.014*i-.004*i*i*.4,.018-.002*i]) for i in range(6)]; L.append(p.tube('',e,np.array([.006,.014,.019,.020,.013,.002]),col,W=np.repeat(w[:1],6,0),seg=10,flat=.25))
    p.merge(name,L,tex='cloth',gloss=.8,tag='cloth')

def build(which):
    if 'chema' in which:
        p=Person(dict(id='chema',hatcap=1,sex='male',h=1.71,age=.42,skin='#b98359',hair='#2b2320',browc='#2a201b',brow=1.35,beard=.55,race=dict(caucasian=.40,asian=.35,african=.25),weight=dict(average=.45,max=.55),muscle=dict(average=.5,max=.5),t={'nose/nose-scale-horiz-incr':.45,'nose/nose-volume-incr':.35,'cheek/*-cheek-volume-incr':.4,'head/head-square':.4,'eyes/*-eye-bag-incr':.3,'stomach/stomach-pregnant-incr':.22},legw=1.08))
        p.skin(lambda c:(c[1]>.42 and abs(c[0])<.26 and c[1]<p.J['neck_01'][1]-.05))
        p.cap(.010,'back'); p.moustache('#2b2320',.012,1.12)
        p.shell('shirt',torso(p,.92,p.J['pelvis'][1]-.10),.022,seam(p,'#e9e2d0',plack='#d9cfb8'),smooth=9,drape=drapeT(p,p.J['spine_03'][1]+.02,.16),fold=folds(p,0.0018,2),push=.010,trim=trimT(p,p.J['pelvis'][1]-.10,.92)); n0=p.J['neck_01'][1]; g=p.patch('shirt',-.017,.017,p.J['pelvis'][1]-.095,n0-.055,'#d6cab0',6,40); p.buttons(g,6,'#6b5236'); 
        p.shell('trousers',legs(p,.66),lambda v:.004+.012*st(p.J['pelvis'][1]+.02,p.J['pelvis'][1]-.10,v[:,1]),seam(p,'#41566e'),smooth=6,drape=widen(p),fold=trouser_folds(p,0.0150),push=.007,trim=trimL(p,.66)); kerchief(p,'#b02a1e'); sandals(p,'#6a4122'); p.save()
    if 'yo' in which:
        p=Person(dict(id='yo',hatcap=1,sex='male',h=1.73,age=.05,skin='#c9956e',hair='#3b2618',brow=1.0,race=dict(caucasian=.5,asian=.3,african=.2),weight=dict(average=.8,min=.2),t={'head/head-oval':.4},legw=1.02))
        p.skin(lambda c:((c[1]>.25 and abs(c[0])<.26 and c[1]<p.J['neck_01'][1]-.05) or c[1]<.105)); p.cap(.018,'side',rough=1.6)
        p.shell('shirt',torso(p,1.12,p.J['pelvis'][1]-.055),.019,seam(p,'#d8cdb4',plack='#c5b797'),smooth=8,drape=drapeT(p,p.J['spine_02'][1]+.05,.10),fold=folds(p,0.0019,5),push=.015,trim=trimT(p,p.J['pelvis'][1]-.055,1.12)); n0=p.J['neck_01'][1]; g=p.patch('shirt',-.016,.016,p.J['pelvis'][1]-.05,n0-.05,'#c6b994',6,40); p.buttons(g,6,'#4a3422'); 
        p.shell('trousers',legs(p,.93),lambda v:.004+.010*st(p.J['pelvis'][1]+.02,p.J['pelvis'][1]-.10,v[:,1]),seam(p,'#6d6a4a'),smooth=6,drape=widen(p),fold=trouser_folds(p,0.0165,7),push=.006,trim=trimL(p,.93)); feet(p,'#6b4526','boot',.135); kerchief(p,'#8a5a9c'); p.save()
    if 'lupita' in which:
        m=embroidery('lupita_skirt','#20406f',['#c93f6b','#f0e6d2','#e2a02f','#4f8a5a'],seed=2)
        p=Person(dict(id='lupita',sex='female',h=1.60,age=.0,skin='#c48f68',hair=HAIRB,lip='#a8443f',brow=.85,race=dict(caucasian=.42,asian=.40,african=.18),weight=dict(average=.7,max=.3),t={'eyes/*-eye-scale-incr':.35,'cheek/*-cheek-bones-incr':.3,'mouth/mouth-scale-horiz-incr':.2,'mouth/mouth-lowerlip-volume-incr':.4,'nose/nose-point-up':.2}))
        p.skin(lambda c:(c[1]>.30 and abs(c[0])<.24 and c[1]<p.J['spine_03'][1]-.0)); p.cap(.015,'back'); t=np.linspace(0,5.2*np.pi,90); c=np.array([0,p.ey+.040,p.hz-.118]); R=.045*np.clip(1-t/(5.8*np.pi),.12,1); pts=c+np.stack([np.cos(t)*R,np.sin(t)*R,-.034*(t/t.max())],1); p.merge('bun',[p.tube('',pts,np.linspace(.019,.010,90),HAIRB,bone='head',seg=9)],tex='hair',gloss=.42,tag='hair')
        yk=lambda v: np.where((np.sin(np.arctan2(v[:,0],v[:,2])*26)*np.sin(v[:,1]*330)>0)[:,None],C('#c93f6b'),np.where((np.sin(v[:,1]*165)>.2)[:,None],C('#e2a02f'),C('#f0e6d2')))
        p.shell('blouse',torso(p,.62,p.J['spine_01'][1]-.02,p.J['neck_01'][1]-.030),.016,'#ffffff',map=embroidery('lupita_yoke','#ece3cf',['#c93f6b','#20406f','#e2a02f','#4f8a5a'],1024,512,'yoke'),uvf=yokeuv(p),smooth=9,drape=drapeT(p,p.J['spine_03'][1]-.02,.02),fold=folds(p,0.0019,9),push=.008,trim=trimT(p,p.J['spine_01'][1]-.02,.62))
        p.skirt('skirt',p.J['spine_01'][1]+.035,.16,'#ffffff',flare=2.05,pleats=26,amp=.017,map=m); apron(p,'#ece4d2',p.J['spine_01'][1]+.03,.46,.86,sash='#c93f6b'); sandals(p,'#7a4a28'); p.save()
    if 'nieves' in which:
        m=embroidery('nieves_skirt','#4b1f33',['#a8433f','#d9b48a','#c9862f','#5b7a52'],seed=4); r=embroidery('nieves_rebozo','#23355e',['#3d5a94','#16244a','#c9bfa8'],512,512,'stripe')
        p=Person(dict(id='nieves',sex='female',h=1.51,age=1.0,skin='#c0926f',hair='#b9b2a6',browc='#8f877b',brow=.8,lip='#94604e',race=dict(caucasian=.40,asian=.45,african=.15),weight=dict(average=.8,max=.2),t={'head/head-age-incr':.35,'nose/nose-hump-incr':.3,'eyes/*-eye-bag-incr':.4,'mouth/mouth-laugh-lines-in':.5}))
        p.skin(lambda c:(c[1]>.30 and abs(c[0])<.22 and c[1]<p.J['spine_03'][1]+.03)); p.cap(.011,'side',part=True)
        for d in(-1,1):
            b=np.array([d*.062,p.ey-.030,p.hz-.045]); P=[b,b+[d*.012,-.05,-.010],b+[d*.022,-.12,.030],b+[d*.012,-.19,.085],b+[d*.006,-.28,.110],b+[d*.002,-.37,.112],b+[0,-.44,.108]]; w=np.zeros((7,len(BN)),np.float32); k=np.array([1,1,.7,.25,0,0,0]); w[:,BI['head']]=k; w[:,BI['spine_03']]=1-k; p.braid(P,.0165,'#b9b2a6',w,'#3f7a52',name='braid'+str(d))
        p.shell('blouse',torso(p,1.75,p.J['spine_01'][1]-.02,p.J['neck_01'][1]+.0),.014,seam(p,'#ddd0b6'),smooth=8,fold=folds(p,0.0016,4),push=.007,trim=trimT(p,p.J['spine_01'][1]-.02,1.75)); p.skirt('skirt',p.J['spine_01'][1]+.03,.085,'#ffffff',flare=1.75,pleats=24,amp=.015,map=m); shawl(p,r); sandals(p,'#4a2d1a'); p.save()
    if 'rosa' in which:
        m=embroidery('rosa_skirt','#8f2219',['#e6b24a','#f1e4c8','#e08a2e','#4d8a52'],seed=6); a=embroidery('rosa_apron','#efe2c4',['#c98a2c','#8f2219'],512,512,'check')
        p=Person(dict(id='rosa',sex='female',h=1.57,age=.30,skin='#b9835f',hair=HAIRB,lip='#9c4038',brow=1.05,race=dict(caucasian=.32,asian=.50,african=.18),weight=dict(average=.25,max=.75),t={'cheek/*-cheek-volume-incr':.5,'head/head-round':.4,'nose/nose-scale-horiz-incr':.3,'mouth/mouth-scale-horiz-incr':.25}))
        p.skin(lambda c:(c[1]>.30 and abs(c[0])<.27 and c[1]<p.J['spine_03'][1]+.03)); p.cap(.012,'side',part=True)
        for d in(-1,1):
            b=np.array([d*.064,p.ey-.030,p.hz-.045]); P=[b,b+[d*.014,-.05,-.010],b+[d*.030,-.12,.040],b+[d*.022,-.19,.110],b+[d*.014,-.27,.150],b+[d*.010,-.36,.152],b+[d*.006,-.42,.146]]; w=np.zeros((7,len(BN)),np.float32); k=np.array([1,1,.7,.25,0,0,0]); w[:,BI['head']]=k; w[:,BI['spine_03']]=1-k; p.braid(P,.019,HAIRB,w,'#c93f6b',name='braid'+str(d))
        yk=lambda v: np.where((np.sin(np.arctan2(v[:,0],v[:,2])*22)*np.sin(v[:,1]*280)>0)[:,None],C('#a5291c'),np.where((np.sin(v[:,1]*140)>.1)[:,None],C('#3f7a4a'),C('#efe4cd')))
        p.shell('huipil',torso(p,.66,p.J['spine_01'][1]-.03,p.J['neck_01'][1]-.012),.018,'#ffffff',map=embroidery('rosa_yoke','#e9dec6',['#a5291c','#e08a2e','#3f7a4a','#3f7a4a'],1024,512,'yoke'),uvf=yokeuv(p,.40),smooth=10,drape=drapeT(p,p.J['spine_03'][1]-.01,.03),fold=folds(p,0.0019,12),push=.009,trim=trimT(p,p.J['spine_01'][1]-.03,.66)); p.skirt('skirt',p.J['spine_01'][1]+.03,.13,'#ffffff',flare=1.85,pleats=24,amp=.018,map=m); apron(p,'#ffffff',p.J['spine_01'][1]+.025,.42,.92,a,sash='#8f2219'); sandals(p,'#6a3f22'); p.save()
    if 'itzel' in which:
        p=Person(dict(id='itzel',hatcap=1,sex='female',h=1.65,age=.03,skin='#b07b55',hair=HAIRB,lip='#93493c',brow=1.1,race=dict(caucasian=.25,asian=.45,african=.30),weight=dict(average=.9,min=.1),muscle=dict(average=.6,max=.4),t={'cheek/*-cheek-bones-incr':.45,'eyes/*-eye-scale-incr':.2,'mouth/mouth-lowerlip-volume-incr':.4,'mouth/mouth-upperlip-volume-incr':.3},legw=1.0))
        p.skin(lambda c:((c[1]>.20 and abs(c[0])<.24 and c[1]<p.J['neck_01'][1]-.05) or c[1]<.11)); p.cap(.012,'back'); b=np.array([0,p.ey-.028,p.hz-.100]); P=[b,b+[0,-.03,-.030],b+[0,-.10,-.050],b+[0,-.20,-.060],b+[0,-.30,-.058],b+[0,-.36,-.052]]; w=np.zeros((6,len(BN)),np.float32); k=np.array([1,1,.6,.2,0,0]); w[:,BI['head']]=k; w[:,BI['spine_03']]=1-k; p.braid(P,.021,HAIRB,w,'#c9862f')
        p.shell('shirt',torso(p,1.45,p.J['pelvis'][1]-.05),.018,seam(p,'#7d8461',plack='#6d7352'),smooth=8,drape=drapeT(p,p.J['spine_02'][1]+.04,.08),fold=folds(p,0.0019,15),push=.014,trim=trimT(p,p.J['pelvis'][1]-.05,1.45)); n0=p.J['neck_01'][1]; g=p.patch('shirt',-.015,.015,p.J['pelvis'][1]-.045,n0-.05,'#737a58',6,40); p.buttons(g,6,'#3a2c1a'); p.shell('trousers',legs(p,.90),lambda v:.004+.009*st(p.J['pelvis'][1]+.02,p.J['pelvis'][1]-.10,v[:,1]),seam(p,'#97794f'),smooth=6,drape=widen(p),fold=trouser_folds(p,0.0165,17),push=.006,trim=trimL(p,.90)); feet(p,'#54331d','boot',.14); kerchief(p,'#c26a1f'); p.save()
    if 'nacho' in which:
        p=Person(dict(id='nacho',sex='male',h=1.72,age=.25,skin='#bd8961',hair='#1b1310',brow=1.25,beard=.8,race=dict(caucasian=.45,asian=.35,african=.20),weight=dict(average=.6,max=.4),t={'head/head-rectangular':.4,'nose/nose-scale-vert-incr':.3,'chin/chin-width-incr':.4},legw=1.05))
        p.skin(lambda c:((c[1]>.25 and abs(c[0])<.26 and c[1]<p.J['neck_01'][1]-.05) or c[1]<.105)); p.cap(.017,'back',rough=1.3); p.moustache('#1b1310',.004,.92); p.shell('shirt',torso(p,.80,p.J['pelvis'][1]-.05),.018,'#ffffff',map=embroidery('nacho_shirt','#e6dcc6',['#2f6f74','#e6dcc6','#2f6f74'],256,1024,'bars'),uvf=lambda v: np.stack([v[:,0]*1.5+.5,(v[:,1]-.8)/.8],1),smooth=8,drape=drapeT(p,p.J['spine_02'][1]+.04,.06),fold=folds(p,0.0016,21),push=.014,trim=trimT(p,p.J['pelvis'][1]-.05,.80)); n0=p.J['neck_01'][1]; g=p.patch('shirt',-.016,.016,n0-.17,n0-.05,'#d8cdb4',6,16); p.buttons(g,3,'#33405a'); collar(p,'#d8cdb4'); p.shell('trousers',legs(p,.93),lambda v:.004+.010*st(p.J['pelvis'][1]+.02,p.J['pelvis'][1]-.10,v[:,1]),seam(p,'#33405a'),smooth=6,drape=widen(p),fold=trouser_folds(p,0.0165,23),push=.006,trim=trimL(p,.93)); feet(p,'#3a2416','boot',.12); p.save()
    # ---- Salvador
    if 'dalva' in which: # a baiana: white lace, beads, a wrapped head
        m=embroidery('dalva_skirt','#efe8d8',['#e3d9c2','#d7cbb0','#cfc2a4','#dfd4bb'],seed=12); a=embroidery('dalva_yoke','#f3ecdd',['#ddd2b8','#cfc3a6','#e6dcc6','#d9cdb2'],1024,512,'yoke')
        p=Person(dict(id='dalva',hatcap=1,sex='female',h=1.60,age=.62,skin='#6f4329',hair='#1a1210',lip='#7a352e',brow=1.0,race=dict(african=.85,caucasian=.15),weight=dict(average=.15,max=.85),t={'cheek/*-cheek-volume-incr':.6,'head/head-round':.4,'mouth/mouth-scale-horiz-incr':.35,'mouth/mouth-lowerlip-volume-incr':.4,'eyes/*-eye-scale-incr':.2}))
        p.skin(lambda c:(c[1]>.30 and abs(c[0])<.28 and c[1]<p.J['spine_03'][1]+.0)); p.cap(.008,'back')
        p.shell('bata',torso(p,.86,p.J['spine_01'][1]-.06,p.J['neck_01'][1]-.040),.026,'#ffffff',map=a,uvf=yokeuv(p,.44),smooth=11,drape=drapeT(p,p.J['spine_03'][1]+.02,.22),fold=folds(p,0.0024,21),push=.012,trim=trimT(p,p.J['spine_01'][1]-.06,.86))
        p.skirt('skirt',p.J['spine_01'][1]+.03,.055,'#ffffff',flare=2.5,pleats=30,amp=.021,map=m)
        L=[]
        for i,(col,d,r) in enumerate([('#c23a22',.0,.0055),('#e2a02f',.026,.0055),('#f3ecdc',.050,.006),('#2f6fa8',.078,.006),('#3f8a52',.108,.0065)]): # strings of beads
            c0=p.J['neck_01']+np.array([0,.020,.010]); V=p.V[:13380]; t=np.linspace(0,2*np.pi,61); pts=[]
            for q in t: u=(np.cos(q)*.5+.5); y=c0[1]-d*1.55*u**1.6-.028*u; w=np.array([np.sin(q),np.cos(q)]); mm=(np.abs(V[:,1]-y)<.016)&(np.abs(V[:,0])<.20); pp=V[mm][:,[0,2]]-[0,c0[2]]; k=.070+d*.50*u; ang=np.abs(np.arctan2(pp[:,0],pp[:,1])-np.arctan2(w[0],w[1])); near=pp[np.minimum(ang,2*np.pi-ang)<.16]; rr=np.hypot(near[:,0],near[:,1]).max() if len(near) else k; rr=min(rr,.21); pts.append([w[0]*min(rr,k+.012)+0,y,c0[2]+w[1]*rr+w[1]*.030])
            W=np.zeros((61,len(BN)),np.float32); W[:,BI['spine_03']]=1; L.append(p.tube('',np.array(pts),r*(1+.55*np.sin(np.arange(61)*np.pi)),col,W=W,seg=8))
        p.merge('contas',L,tex='metal',gloss=.35,tag='cloth'); sandals(p,'#7a4a28'); p.save()
    if 'ze' in which: # the fisherman
        p=Person(dict(id='ze',hatcap=1,sex='male',h=1.74,age=.62,skin='#7b4c30',hair='#8f877b',browc='#5a5048',brow=1.2,beard=.35,race=dict(african=.70,caucasian=.30),weight=dict(average=.85,min=.15),muscle=dict(average=.4,max=.6),t={'head/head-rectangular':.3,'nose/nose-scale-horiz-incr':.3,'eyes/*-eye-bag-incr':.35,'cheek/*-cheek-bones-incr':.3},legw=1.0))
        p.skin(lambda c:(c[1]>.42 and abs(c[0])<.26 and c[1]<p.J['neck_01'][1]-.07)); p.cap(.006,'back'); p.moustache('#a39a8c',.004,.95)
        p.shell('shirt',torso(p,.60,p.J['pelvis'][1]-.05),.018,'#ffffff',map=embroidery('ze_shirt','#ece4d0',['#2f6fa8','#ece4d0','#2f6fa8'],256,1024,'bars'),uvf=lambda v: np.stack([v[:,0]*1.5+.5,(v[:,1]-.8)/.8],1),smooth=8,drape=drapeT(p,p.J['spine_02'][1]+.04,.10),fold=folds(p,0.0020,31),push=.012,trim=trimT(p,p.J['pelvis'][1]-.05,.60))
        p.shell('trousers',legs(p,.52),lambda v:.004+.012*st(p.J['pelvis'][1]+.02,p.J['pelvis'][1]-.10,v[:,1]),seam(p,'#8a6a45'),smooth=6,drape=widen(p),fold=trouser_folds(p,0.0140,33),push=.007,trim=trimL(p,.52)); sandals(p,'#3f2a1a'); p.save()
    if 'bia' in which: # the drummer
        p=Person(dict(id='bia',sex='female',h=1.66,age=.02,skin='#85563a',hair='#17100c',lip='#8f4038',brow=1.0,race=dict(african=.72,caucasian=.20,asian=.08),weight=dict(average=.9,min=.1),muscle=dict(average=.55,max=.45),t={'eyes/*-eye-scale-incr':.35,'mouth/mouth-lowerlip-volume-incr':.5,'mouth/mouth-upperlip-volume-incr':.35,'cheek/*-cheek-bones-incr':.35},legw=.98))
        p.skin(lambda c:((c[1]>.28 and abs(c[0])<.22 and c[1]<p.J['spine_03'][1]+.05) or c[1]<.105)); p.cap(.014,'back')
        for i in range(13): # braids falling round the shoulders
            an=np.pi*(.34+i/12*1.32); b=np.array([np.sin(an)*.074,p.ey+.012-.004*np.cos(i),p.hz-.028-np.cos(an)*-.070]); out=np.array([np.sin(an),0,np.cos(an)*-1*-1]); P=[b,b+out*.018+[0,-.05,0],b+out*.030+[0,-.12,0],b+out*.034+[0,-.20,-.004],b+out*.030+[0,-.27,-.006]]; w=np.zeros((5,len(BN)),np.float32); k=np.array([1,1,.85,.6,.45]); w[:,BI['head']]=k; w[:,BI['spine_03']]=1-k; p.braid(P,.0105,'#17100c',w,['#e2a02f','#c23a22','#3f8a52'][i%3],name='tr'+str(i))
        p.shell('top',torso(p,.18,p.J['spine_01'][1]-.05,p.J['neck_01'][1]-.030),.012,'#ffffff',map=embroidery('bia_top','#e0a22c',['#c23a22','#e0a22c','#c23a22'],256,512,'bars'),uvf=lambda v: np.stack([v[:,0]*1.5+.5,(v[:,1]-.8)/.8],1),smooth=8,drape=drapeT(p,p.J['spine_03'][1]-.02,.05),fold=folds(p,0.0017,41),push=.009,trim=trimT(p,p.J['spine_01'][1]-.05,.18))
        p.shell('trousers',legs(p,.84),lambda v:.004+.013*st(p.J['pelvis'][1]+.02,p.J['pelvis'][1]-.10,v[:,1]),seam(p,'#2f7a4c'),smooth=6,drape=widen(p),fold=trouser_folds(p,0.0160,43),push=.007,trim=trimL(p,.84)); feet(p,'#e6dcc6','boot',.105); p.save()
    # ---- Nagasaki
    def happimap(name,base,band,inner,lo,hi,kind,w=512,h=1024): # front in the lower half of the picture, back in the upper
        S=3; im=np.ones((h*S,w*S,3),np.float32)*C(base)[::-1]; B=[float(q) for q in C(band)[::-1]]; I=[float(q) for q in C(inner)[::-1]]; D=[float(q)*.72 for q in C(band)[::-1]]
        P=lambda x,y,bk=0: [int((x/.5+.5)*w*S),int((1-((y-lo)/(hi-lo)*.5+(.5 if bk else 0)))*h*S)]
        def poly(pts,c,bk=0): cv2.fillPoly(im,[np.array([P(a,b,bk) for a,b in pts],np.int32)],c,cv2.LINE_AA)
        def line(a,b,c,t,bk=0): cv2.line(im,tuple(P(*a,bk)),tuple(P(*b,bk)),c,t*S,cv2.LINE_AA)
        for bk in(0,1):
            if kind=='stitch':
                for q in range(-9,10):
                    for r in range(40):
                        y=lo+.02+r*.017; x=q*.028+(.014 if r%2 else 0); line((x-.004,y),(x+.004,y),B,2,bk)
            if kind=='waves':
                for r in range(3):
                    for q in range(-8,9):
                        x=q*.036+(.018 if r%2 else 0); y=lo+.030+r*.018
                        for R in(.017,.011,.005): c=P(x,y,bk); cv2.ellipse(im,tuple(c),(int(R/.5*w*S),int(R/(hi-lo)*.5*h*S)),0,180,360,B,2*S,cv2.LINE_AA)
        poly([(-.052,hi),(.052,hi),(.004,hi-.235),(-.004,hi-.235)],I)
        poly([(.050,hi),(.092,hi),(.030,hi-.27),(.030,lo),(-.004,lo),(-.004,hi-.235)],B); poly([(-.050,hi),(-.092,hi),(-.036,hi-.27),(-.004,hi-.31),(.014,hi-.20)],B)
        for a,b in(((.050,hi),(-.004,hi-.235)),((.092,hi),(.030,hi-.27)),((.030,hi-.27),(.030,lo)),((-.050,hi),(.0,hi-.215)),((-.092,hi),(-.036,hi-.27)),((-.004,lo),(-.004,hi-.31))): line(a,b,D,2)
        c=P(0,hi-.20,1); cv2.circle(im,tuple(c),int(.062/.5*w*S),B,3*S,cv2.LINE_AA)
        for q in range(5): a=q*2*np.pi/5; cv2.circle(im,(int(c[0]+np.sin(a)*.030/.5*w*S),int(c[1]-np.cos(a)*.030/.5*w*S)),int(.017/.5*w*S),B,-1,cv2.LINE_AA)
        im=cv2.resize(im,(w,h),interpolation=cv2.INTER_AREA); r=np.random.default_rng(5); im=np.clip(im*(1+.05*np.sin(np.arange(w)*1.7)[None,:,None]*np.sin(np.arange(h)*1.7)[:,None,None])+cv2.resize(r.standard_normal((h//2,w//2)).astype(np.float32),(w,h))[...,None]*.02,0,1); cv2.imwrite(OUT+name+'.webp',(im*255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,86]); return name+'.webp'
    def happi(p,base,band,low,sleeve,seed,kind='',inner='#efe7d4'): # a short coat crossed in front, with its collar band
        J=p.J; n0=J['neck_01'][1]; hi=n0+.02; lo=low-.02; m=happimap(p.o['id']+'_happi',base,band,inner,lo,hi,kind)
        p.shell('happi',torso(p,sleeve,low,n0+.004),.022,'#ffffff',map=m,uvf=lambda v: np.stack([np.clip(v[:,0],-.24,.24)/.5+.5,np.clip((v[:,1]-lo)/(hi-lo),.002,.998)*.5+np.where(v[:,2]>0,0,.5)],1),smooth=9,drape=drapeT(p,J['spine_02'][1]+.04,.10),fold=folds(p,0.0021,seed),push=.012,trim=trimT(p,low,sleeve))
    def obi(p,col,y,h=.030,name='obi'):
        a=np.linspace(-np.pi,np.pi,72); src=[x for x in p.parts if x['name']=='happi'][0]['V']; m=np.abs(src[:,1]-y)<.022; pp=src[m][:,[0,2]]; X=np.sort(np.abs(pp[np.abs(pp[:,1])<.06][:,0])); g=np.diff(X); k=np.where((g>.012)&(X[:-1]>.10))[0]; xm=X[k[0]] if len(k) else min(X.max(),.175); pp=pp[np.abs(pp[:,0])<=xm+.002]; R=[]
        for q in a: w=np.array([np.sin(q),np.cos(q)]); R.append((pp@w).max())
        # support function to outline
        R=np.array(R); dR=np.gradient(R,a); x=R*np.sin(a)+dR*np.cos(a); z=R*np.cos(a)-dR*np.sin(a); L=[]
        w=np.zeros((72,len(BN)),np.float32); w[:,BI['spine_01']]=1
        for i,dy in enumerate((-h*.5,h*.5)): L.append(p.tube('',np.stack([x*1.02,np.full(72,y+dy)+.004*np.sin(a*2+i),z*1.03],1),h*.52*(1+.04*np.sin(a*11+i*2)),col,W=w,seg=12,flat=.20))
        f=np.array([.030,y,R[36]*1.03+.006]); L.append(p.tube('',[f+[-.012,.004,.0],f+[0,0,.010],f+[.012,-.004,.0]],[.010,.017,.010],col,W=w[:3],seg=10))
        for s_ in(-1,1): e=[f+np.array([s_*.006*i,-.018*i-.003*i*i,.006+.001*i]) for i in range(6)]; L.append(p.tube('',e,np.array([.007,.012,.014,.014,.012,.004]),col,W=np.repeat(w[:1],6,0),seg=10,flat=.25))
        p.merge(name,L,tex='cloth',gloss=.8,tag='cloth')
    if 'haru' in which: # the kite maker
        p=Person(dict(id='haru',sex='female',h=1.60,age=.02,skin='#dcae88',hair='#17110f',lip='#b0564c',brow=.9,race=dict(asian=.95,caucasian=.05),weight=dict(average=.75,min=.25),t={'eyes/*-eye-scale-incr':.25,'head/head-oval':.4,'mouth/mouth-lowerlip-volume-incr':.2},legw=1.02))
        p.skin(lambda c:((c[1]>.25 and abs(c[0])<.24 and c[1]<p.J['neck_01'][1]-.09) or c[1]<.105)); p.cap(.016,'side'); b=np.array([0,p.ey+.018,p.hz-.104]); P=[b,b+[0,.014,-.030],b+[0,-.02,-.066],b+[0,-.09,-.082],b+[0,-.17,-.074],b+[0,-.22,-.060]]; w=np.zeros((6,len(BN)),np.float32); w[:,BI['head']]=1; p.merge('pony',[p.tube('',np.array(P),np.array([.015,.020,.026,.024,.016,.005]),'#17110f',W=w,seg=12,flat=.75)],tex='hair',gloss=.42,tag='hair')
        happi(p,'#2a4a78','#e9e0ca',p.J['pelvis'][1]-.10,1.42,51,'stitch'); obi(p,'#b3301c',p.J['spine_01'][1]+.005,.026)
        p.shell('trousers',legs(p,.88),lambda v:.004+.011*st(p.J['pelvis'][1]+.02,p.J['pelvis'][1]-.10,v[:,1]),seam(p,'#3c4658'),smooth=6,drape=widen(p),fold=trouser_folds(p,0.0150,53),push=.006,trim=trimL(p,.88)); feet(p,'#efe7d6','boot',.115); p.save()
    if 'ume' in which: # the castella shop
        m=embroidery('ume_skirt','#5c3a52',['#8a5a76','#c9b28a','#a8788f','#6f8a6a'],seed=8)
        p=Person(dict(id='ume',sex='female',h=1.50,age=1.0,skin='#d8ad88',hair='#c4beb3',browc='#8f877b',brow=.7,lip='#a8645a',race=dict(asian=.96,caucasian=.04),weight=dict(average=.7,max=.3),t={'head/head-age-incr':.35,'eyes/*-eye-bag-incr':.4,'mouth/mouth-laugh-lines-in':.5,'cheek/*-cheek-volume-incr':.4}))
        p.skin(lambda c:(c[1]>.30 and abs(c[0])<.22 and c[1]<p.J['spine_03'][1]+.05)); p.cap(.014,'back'); t=np.linspace(0,5.2*np.pi,90); c=np.array([0,p.ey+.062,p.hz-.104]); R=.040*np.clip(1-t/(5.8*np.pi),.12,1); pts=c+np.stack([np.cos(t)*R,np.sin(t)*R*.9,-.030*(t/t.max())],1); p.merge('bun',[p.tube('',pts,np.linspace(.018,.010,90),'#c4beb3',bone='head',seg=9)],tex='hair',gloss=.42,tag='hair')
        happi(p,'#6a4560','#efe7d4',p.J['spine_01'][1]-.05,1.60,61); p.skirt('skirt',p.J['spine_01'][1]+.03,.075,'#ffffff',flare=1.12,pleats=10,amp=.006,map=m); apron(p,'#f1ebdd',p.J['spine_01'][1]+.06,.42,1.0,sash='#efe7d4'); sandals(p,'#8a5a34'); p.save()
    if 'kenji' in which: # the boatman
        p=Person(dict(id='kenji',hatcap=0,sex='male',h=1.68,age=.50,skin='#c69468',hair='#3a3430',browc='#2a2420',brow=1.3,beard=.45,race=dict(asian=.95,caucasian=.05),weight=dict(average=.6,max=.4),muscle=dict(average=.4,max=.6),t={'head/head-square':.4,'nose/nose-scale-horiz-incr':.2,'eyes/*-eye-bag-incr':.3},legw=1.04))
        p.skin(lambda c:((c[1]>.25 and abs(c[0])<.26 and c[1]<p.J['neck_01'][1]-.09) or c[1]<.105)); p.cap(.010,'back',rough=1.4)
        happi(p,'#1f3350','#d9cdb2',p.J['pelvis'][1]-.12,1.30,71,'waves'); obi(p,'#b3301c',p.J['pelvis'][1]+.06,.020)
        p.shell('trousers',legs(p,.93),lambda v:.004+.010*st(p.J['pelvis'][1]+.02,p.J['pelvis'][1]-.10,v[:,1]),seam(p,'#4a4a44'),smooth=6,drape=widen(p),fold=trouser_folds(p,0.0150,73),push=.006,trim=trimL(p,.93)); feet(p,'#2a2a2e','boot',.135); p.save()
build(sys.argv[1:] or ['chema','yo','lupita','nieves','rosa','itzel','nacho'])
