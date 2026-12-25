import json,os,re,sys,base64,unicodedata
from concurrent.futures import ThreadPoolExecutor
sys.argv=[sys.argv[0]]+sys.argv[1:]; CC=sys.argv[1]
from synth import path
import subprocess
OUT=f'../../game/voice/{CC}'; os.makedirs(OUT,exist_ok=True); os.makedirs('mp3',exist_ok=True)
def line(s):
    s=re.sub('[_～]','',s.lower()).replace('。','.').replace('？','?').replace('！','!'); return re.sub(r'\s+',' ',re.sub('[.,;:…、]','',s)).strip()
def plain(s):
    s=re.sub('[¿?¡!]','',line(s)).strip()
    if CC=='jp': return s
    return unicodedata.normalize('NFC',''.join(c for c in unicodedata.normalize('NFD',s) if not '\u0300'<=c<='\u036f'))
def mp3(p):
    o='mp3/'+os.path.basename(p)[:-4]+'.mp3'
    if not os.path.exists(o) or os.path.getmtime(o)<os.path.getmtime(p): subprocess.run(['ffmpeg','-y','-loglevel','error','-i',p,'-ar','24000','-ac','1','-c:a','libmp3lame','-b:a','40k','-write_xing','0','-id3v2_version','0',o],check=True)
    return open(o,'rb').read()
L=json.load(open(f'list_{CC}.json')); tot=0
with ThreadPoolExecutor(2) as ex:
    for k in L['s']:
        def col(X,f,w):
            seen=set(); Y=[]
            for x in X:
                q=f(x)
                if q and q not in seen and not x.startswith('_は'): seen.add(q); Y.append((q,x))
            return list(ex.map(lambda a:(a[0],mp3(path(CC+k,a[1],w))),Y))
        S=col(L['s'][k],line,0); W=col(L['w'].get(k,[]),plain,1); d=b''.join(b for _,b in S)+b''.join(b for _,b in W)
        js='export default '+json.dumps({'s':[[a,len(b)] for a,b in S],'w':[[a,len(b)] for a,b in W],'d':base64.b64encode(d).decode()},ensure_ascii=False,separators=(',',':'))+';\n'; open(f'{OUT}/{k}.js','w').write(js); tot+=len(js); print(CC,k,len(S),len(W),len(js)//1024,'KB')
print('total',tot//1024,'KB')
