import numpy as np, librosa
from scipy.signal import find_peaks
SR=22050; hop=128
y, sr = librosa.load('analysis/source.wav', sr=SR, mono=True)
# percussive onset env
D = librosa.stft(y, n_fft=2048, hop_length=hop)
S = np.abs(D)
H, P = librosa.decompose.hpss(S, margin=(1.0, 1.0))
oe_p = librosa.onset.onset_strength(S=librosa.amplitude_to_db(P), sr=sr, hop_length=hop)
oe = librosa.onset.onset_strength(y=y, sr=sr, hop_length=hop)
t = librosa.frames_to_time(np.arange(len(oe)), sr=sr, hop_length=hop)
for name, env in [('full',oe), ('perc',oe_p)]:
    pk, props = find_peaks(env, height=np.percentile(env, 90), distance=int(0.11*SR/hop))
    print(name, 'peaks count', len(pk))
    for a,b in [(8,22),(22,36),(36,54),(54,70),(86,105),(104,122),(136,175),(174,191),(190,228),(226,245)]:
        sel = pk[(t[pk]>=a)&(t[pk]<=b)]
        sel = sel[np.argsort(env[sel])[-14:]]
        sel = np.sort(sel)
        print(f'  {a}-{b}:', ' '.join(f'{t[i]:.2f}' for i in sel))
