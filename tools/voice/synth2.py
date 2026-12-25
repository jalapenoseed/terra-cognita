import json,os,sys,re,time
from lib import *
from synth import clean,path
CC=sys.argv[1]
CAST={'br':{'yo':(8,.92),'ze':(9,.90),'dalva':(2,.90),'bia':(0,.93)},'jp':{'yo':(8,.90),'haru':(3,.90),'kenji':(7,.90),'ume':(4,.86)}}[CC]; LANG={'br':'pt','jp':'ja'}[CC]
KJ=dict(l.split('=') for l in '''わたし=私|なまえ=名前|おなまえ=お名前|ねこ=猫|しろい=白い|くろい=黒い|しろ=白|くろ=黒|あか=赤|あお=青|あかい=赤い|あおい=青い|きいろ=黄色|きいろい=黄色い|ちいさい=小さい|おおきい=大きい|いろ=色|なにいろ=何色|そら=空|うみ=海|ふね=船|やま=山|はし=橋|めがねばし=眼鏡橋|とりい=鳥居|ふるい=古い|ぼうえんきょう=望遠鏡|まち=町|むら=村|しま=島|はた=旗|けむり=煙|むかし=昔|いま=今|くすのき=楠木|いきて=生きて|にし=西|ひがし=東|みなみ=南|きた=北|とおい=遠い|おちゃ=お茶|みず=水|つち=土|たね=種|みせ=店|ながさき=長崎|にほん=日本|みなと=港|ことば=言葉|なに=何|たべて=食べて|てつだって=手伝って|きました=来ました|きます=来ます|とびます=飛びます|みて=見て|1945ねん=1945年|はちがつ=八月|ここのか=九日|せん=千|ごひゃく=五百|ななじゅう=七十|いち=一|ねん=年|しけん=試験|また=また|さわって=触って|つぎ=次|いえ=家|たくさん=たくさん|でじま=出島|でも=でも|ひとつ=一つ|ふたつ=二つ|みっつ=三つ|よっつ=四つ|いつつ=五つ|むっつ=六つ|ななつ=七つ|やっつ=八つ|ここのつ=九つ|みどり=緑|ひと=人|みんな=みんな|げんき=元気|ちず=地図|とうがらし=唐辛子|はちがつ=八月|いいえ=いいえ|え=えっ|き=木'''.split('|'))
SOLO={'は':'わ','を':'お','へ':'え','き':'木','え':'え'}
def ja(x,w):
    x=x.replace('～','').strip()
    if w and x in SOLO: return SOLO[x]
    o=''
    for tok in re.split(r'(\s+|_|[。、？！…])',x):
        if not tok or tok=='_' or tok.isspace(): continue
        o+=KJ.get(tok,tok)
    return o
def text(x,w):
    if CC=='jp': q=ja(x,w); return q if re.search('[。？！…]$',q) else q+'。'
    q=x[0].upper()+x[1:]
    if w and re.match(r'(o que|onde|quanto|como)',x): q+='?'
    return q if re.search('[.?!…]$',q) else q+'.'
if __name__=='__main__':
    L=json.load(open(f'list_{CC}.json')); t=sup(); J=[(k,x,0) for k in L['s'] for x in L['s'][k]]+[(k,x,1) for k in L['w'] for x in L['w'][k]]; t0=time.time(); n=0
    for i,(k,x,w) in enumerate(J):
        p=path(CC+k,x,w)
        if os.path.exists(p): continue
        sid,sp=CAST[k]; y=None
        for _ in range(3):
            y,sr=say(t,text(x,w),sid,sp*(.92 if w else 1),8,LANG); y=clean(y,sr)
            if y is not None: break
        if y is None: print('silent',k,x); continue
        sf.write(p,y,sr); n+=1
        if n%20==0: open(f'prog_{CC}.txt','w').write(f'{i+1}/{len(J)} {time.time()-t0:.0f}s')
    open(f'prog_{CC}.txt','w').write(f'done {len(J)} {time.time()-t0:.0f}s')
