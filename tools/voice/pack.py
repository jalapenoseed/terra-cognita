import json,os,re,subprocess,base64,unicodedata,sys
from concurrent.futures import ThreadPoolExecutor
from synth import path
L=json.load(open('list.json')); OUT='../../game/voice'; os.makedirs(OUT,exist_ok=True); os.makedirs('mp3',exist_ok=True)
key=lambda s: re.sub(r'\s+',' ',re.sub(r'[.,;:…]','',s.lower())).strip()
def plain(s):
    s=re.sub(r'[¿?¡!]','',key(s)).strip().replace('ñ','\0'); return ''.join(c for c in unicodedata.normalize('NFD',s) if unicodedata.category(c)!='Mn').replace('\0','ñ')
def mp3(p):
    o='mp3/'+os.path.basename(p)[:-4]+'.mp3'
    if not os.path.exists(o) or os.path.getmtime(o)<os.path.getmtime(p): subprocess.run(['ffmpeg','-y','-loglevel','error','-i',p,'-ar','24000','-ac','1','-c:a','libmp3lame','-b:a','40k','-write_xing','0','-id3v2_version','0',o],check=True)
    return open(o,'rb').read()
with ThreadPoolExecutor(2) as ex:
    tot=0
    for k in L['s']:
        S=list(ex.map(lambda x:(key(x),mp3(path(k,x,0))),L['s'][k])); W=list(ex.map(lambda x:(plain(x),mp3(path(k,x,1))),L['w'][k])); d=b''.join(b for _,b in S)+b''.join(b for _,b in W)
        js='export default '+json.dumps({'s':[[a,len(b)] for a,b in S],'w':[[a,len(b)] for a,b in W],'d':base64.b64encode(d).decode()},ensure_ascii=False,separators=(',',':'))+';\n'; open(f'{OUT}/{k}.js','w').write(js); tot+=len(js); print(k,len(S),len(W),len(js)//1024,'KB')
print('total',tot//1024,'KB')
