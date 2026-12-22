import numpy as np, librosa
SR=22050; hop=256
y, sr = librosa.load('analysis/source.wav', sr=SR, mono=True)
oe = librosa.onset.onset_strength(y=y, sr=sr, hop_length=hop)
for tight in [25,50,75,100,150,200,300,500]:
    tempo, beats = librosa.beat.beat_track(onset_envelope=oe, sr=sr, hop_length=hop, bpm=111, tightness=tight, trim=False)
    bt = librosa.frames_to_time(beats, sr=sr, hop_length=hop)
    def at(t):
        i=np.argmin(np.abs(bt-t)); return bt[i]
    print('tight',tight,'n',len(bt),'tempo',np.round(tempo,2),' | anchors:', ' '.join(f'{t}->{at(t):.2f}' for t in [8.5,17.2,34.3,51.4,68.9,86.3,104.1,120.9,137.0,174.5,190.6,208.3,226.0,243.5]))
