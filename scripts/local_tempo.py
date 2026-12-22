import numpy as np, librosa
from scipy.signal import find_peaks
SR=22050; hop=256
y, sr = librosa.load('analysis/source.wav', sr=SR, mono=True)
oe = librosa.onset.onset_strength(y=y, sr=sr, hop_length=hop)
dur = len(y)/sr
fps = SR/hop
for t0 in range(10, 240, 10):
    a=int(t0*fps); b=min(len(oe), int((t0+14)*fps)); seg=oe[a:b]-np.mean(oe[a:b])
    ac=np.correlate(seg, seg, mode='full')[len(seg)-1:]; ac/=ac[0]+1e-9
    # search bpm 95-125 => lag 0.48-0.63 sec => frames 41.3-54.4
    lags=np.arange(len(ac)); bpm=60*fps/np.maximum(lags,1)
    m=(bpm>=100)&(bpm<=122)
    # parabolic interpolate top
    idx=np.where(m)[0]; top=idx[np.argmax(ac[idx])]
    # refine using broad harmonic sum? print top 3
    pk,_=find_peaks(ac[m], distance=2); topidx=np.where(m)[0][pk]; topidx=topidx[np.argsort(ac[topidx])[-3:]][::-1]
    print(f'{t0:3d}-{t0+14:3d}:', ' '.join(f'{60*fps/i:.2f}({ac[i]:.2f})' for i in topidx))
