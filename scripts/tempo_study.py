import numpy as np, librosa
from scipy.signal import find_peaks

SR=22050; hop=256
y, sr = librosa.load('analysis/source.wav', sr=SR, mono=True)
onset_env = librosa.onset.onset_strength(y=y, sr=sr, hop_length=hop, aggregate=np.median)
# tempogram
for name, t0, t1 in [('full',0,245),('intro',8,17),('heavy1',17,35),('verse1',35,70),('chorus1',70,110),('mid',110,170),('break',170,191),('final',191,243)]:
    a,b=int(t0*SR/hop),int(t1*SR/hop)
    oe=onset_env[a:b]
    ac=librosa.autocorrelate(oe, max_size=len(oe))
    lag=np.arange(len(ac))
    bpm=60.0/(lag*hop/SR)
    m=(bpm>50)&(bpm<260)
    # peaks
    pk,_=find_peaks(ac[m], distance=3)
    idx=np.where(m)[0][pk]
    top=idx[np.argsort(ac[idx])[-8:]][::-1]
    print(name, [(round(float(bpm[i]),2), round(float(ac[i]/ac[0]),3)) for i in top])

# Try tempo estimation with tighter beat track
for bpm in [107, 108, 110, 111, 111.5, 112, 112.5, 113, 214, 215, 216, 222, 224]:
    oe = librosa.onset.onset_strength(y=y, sr=sr, hop_length=hop)
    tempo, beats = librosa.beat.beat_track(onset_envelope=oe, sr=sr, hop_length=hop, bpm=bpm, tightness=200, trim=False)
    bt = librosa.frames_to_time(beats, sr=sr, hop_length=hop)
    print('seed', bpm, '-> tempo', np.round(tempo,2), 'beats', len(beats), 'median dt', round(float(np.median(np.diff(bt))),4), 'bpm', round(60/float(np.median(np.diff(bt))),2), 'first', np.round(bt[:5],3), 'last', round(float(bt[-1]),2))
