import sherpa_onnx as so, numpy as np, soundfile as sf, re, unicodedata
from scipy.signal import resample_poly
S='sherpa-onnx-supertonic-3-tts-int8-2026-05-11/'
def sup():
    m=so.OfflineTtsSupertonicModelConfig(duration_predictor=S+'duration_predictor.int8.onnx',text_encoder=S+'text_encoder.int8.onnx',vector_estimator=S+'vector_estimator.int8.onnx',vocoder=S+'vocoder.int8.onnx',tts_json=S+'tts.json',unicode_indexer=S+'unicode_indexer.bin',voice_style=S+'voice.bin')
    return so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(supertonic=m,num_threads=2),max_num_sentences=1))
def piper(n):
    import glob
    v=so.OfflineTtsVitsModelConfig(model=glob.glob(n+'/*.onnx')[0],tokens=n+'/tokens.txt',data_dir=n+'/espeak-ng-data',lexicon='')
    return so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(vits=v,num_threads=2),max_num_sentences=1))
def say(t,x,sid=0,speed=1.0,steps=10,lang='es',seed=None):
    g=so.GenerationConfig(); g.sid=sid; g.speed=speed; g.num_steps=steps
    try: g.extra={'lang':lang}
    except Exception as e: pass
    try: a=t.generate(x,g)
    except TypeError: a=t.generate(x,sid=sid,speed=speed)
    return np.array(a.samples,dtype=np.float32),a.sample_rate
W='sherpa-onnx-whisper-small/'
def asr(lang='es'):
    return so.OfflineRecognizer.from_whisper(encoder=W+'small-encoder.int8.onnx',decoder=W+'small-decoder.int8.onnx',tokens=W+'small-tokens.txt',language=lang,task='transcribe',num_threads=2)
def hear(r,y,sr):
    if sr!=16000: y=resample_poly(y,16000,sr) if sr!=22050 else resample_poly(y,320,441)
    y=np.concatenate([np.zeros(4000),y,np.zeros(6000)]).astype(np.float32); s=r.create_stream(); s.accept_waveform(16000,y); r.decode_stream(s); return s.result.text.strip()
def norm(s): s=unicodedata.normalize('NFD',s.lower()); return re.sub(r'\s+',' ',re.sub(r'[^a-z0-9 ]',' ',''.join(c for c in s if unicodedata.category(c)!='Mn'))).strip()
def f0(y,sr):
    n=int(.04*sr);h=int(.01*sr);o=[]
    for i in range(0,len(y)-n*2,h):
        x=y[i:i+n*2]*np.hanning(n*2);e=(x**2).mean()
        if e<1e-4: continue
        a=np.fft.irfft(np.abs(np.fft.rfft(x,8192))**2)[:n*2];a/=a[0]+1e-9;lo,hi=int(sr/400),int(sr/65);k=lo+a[lo:hi].argmax()
        if a[k]>.45: o.append(sr/k)
    return float(np.median(o)) if o else 0
