import numpy as np, librosa
SR=22050; hop=128
y, sr = librosa.load('analysis/source.wav', sr=SR, mono=True)
oe = librosa.onset.onset_strength(y=y, sr=sr, hop_length=hop)
oe = np.maximum(oe,0); env = oe/ (np.mean(oe)+1e-9)
t = librosa.frames_to_time(np.arange(len(oe)), sr=sr, hop_length=hop)
dur = t[-1]
def score(bpm, phase, t0=0, t1=dur, sub=1.0):
    # beats at phase + k*(60/(bpm*sub))
    per = 60.0/(bpm*sub)
    k0=int(np.ceil((t0-phase)/per)); k1=int(np.floor((t1-phase)/per))
    ts=phase+k0*per+np.arange(k1-k0+1)*per
    ts=ts[(ts>=0)&(ts<=dur)]
    return np.interp(ts,t,env).mean()
# coarse grid
res=[]
for bpm in np.arange(104,116.001,0.05):
    for ph in np.arange(0,60/bpm,0.05):
        s=score(bpm,ph)
        res.append((s,bpm,ph))
res.sort(reverse=True)
print('global top', [(round(s,4),round(b,2),round(p,3)) for s,b,p in res[:10]])
# sections, refine bpm around 110-112 with best phase
for name,a,b in [('intro',0,17),('riff',17,34),('v1',34,51.5),('c1',51.5,69),('post1',69,86),('v2',86,104),('c2',104,121),('mid1',121,137),('solo',137,174),('bridge',174,190.5),('fc1',190.5,208.3),('fc2',208.3,226),('outro',226,245)]:
    res=[]
    for bpm in np.arange(104,118.001,0.05):
        for ph in np.arange(0,60/bpm,0.02):
            res.append((score(bpm,ph,a,b),bpm,ph))
    res.sort(reverse=True)
    # report top distinct BPM
    print(name, [(round(s,3),round(bb,2),round(p,2)) for s,bb,p in res[:4]])
