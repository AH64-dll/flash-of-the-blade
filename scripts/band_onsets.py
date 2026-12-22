import numpy as np, librosa
from scipy.signal import find_peaks
SR=22050; hop=128
y, sr = librosa.load('analysis/source.wav', sr=SR, mono=True)
D=librosa.stft(y,n_fft=2048,hop_length=hop); S=np.abs(D); freqs=librosa.fft_frequencies(sr=sr,n_fft=2048)
def env_band(lo,hi):
    X=S[(freqs>=lo)&(freqs<hi)]
    X=librosa.amplitude_to_db(X+1e-6)
    d=np.diff(X,axis=1); d[d<0]=0
    return d.mean(axis=0)
band_defs={'low(30-150)':(30,150),'mid(150-2000)':(150,2000),'high(2000-8000)':(2000,8000)}
t=librosa.frames_to_time(np.arange(S.shape[1]-1),sr=sr,hop_length=hop)
for a,b in [(8,19),(32,36),(49,53),(66.5,70),(83,88),(101,105),(118,122),(134,138),(171,176),(188,193),(224,228),(240,245)]:
    print(f'--- {a}-{b}')
    for name,(lo,hi) in band_defs.items():
        e=env_band(lo,hi); m=(t>=a)&(t<=b); em=e[m]; tm=t[m]
        pk,_=find_peaks(em, distance=int(0.09*SR/hop), prominence=np.percentile(em,70))
        pk=pk[np.argsort(em[pk])[-10:]]; pk=np.sort(pk)
        print(f'{name:18s}', ' '.join(f'{tm[i]:.3f}({em[i]:.1f})' for i in pk))
