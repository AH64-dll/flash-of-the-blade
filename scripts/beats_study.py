import numpy as np, librosa, json
SR=22050; hop=256
y, sr = librosa.load('analysis/source.wav', sr=SR, mono=True)
oe = librosa.onset.onset_strength(y=y, sr=sr, hop_length=hop)
tempo, beats = librosa.beat.beat_track(onset_envelope=oe, sr=sr, hop_length=hop, bpm=110, tightness=200, trim=False)
bt = librosa.frames_to_time(beats, sr=sr, hop_length=hop)
print('n', len(bt), 'tempo', tempo)
print('first 20', np.round(bt[:20],3))
print('last 10', np.round(bt[-10:],3))
d=np.diff(bt)
print('diff quantiles', np.round(np.quantile(d,[0,.1,.25,.5,.75,.9,1]),4))
for bar in range(0,115):
    i=bar*4
    if i < len(bt):
        if bar<10 or bar in range(14,22) or bar%4==0:
            print('bar',bar+1,'beat',i,round(float(bt[i]),3), 'dt', round(float(d[i]),3) if i<len(d) else '')
# index around known times
for t in [8.5,17.2,34.3,51.4,68.9,86.3,104.1,120.9,137.0,166.4,174.5,190.5,191.0,208.3,225.7,226.0,243.8]:
    i=np.searchsorted(bt,t)
    print('t',t,'-> beat idx',i,'times',np.round(bt[max(0,i-2):i+3],2))
