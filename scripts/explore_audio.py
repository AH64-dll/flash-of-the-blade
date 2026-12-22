import json, sys, time
import numpy as np
import librosa
from scipy.ndimage import gaussian_filter1d

SR = 22050
y, sr = librosa.load('analysis/source.wav', sr=SR, mono=True)
dur = len(y) / sr
print('duration', dur)

# RMS / band energies per 0.5 s
hop = 512
S = np.abs(librosa.stft(y, n_fft=2048, hop_length=hop))
freqs = librosa.fft_frequencies(sr=sr, n_fft=2048)
rms = librosa.feature.rms(S=S, frame_length=2048, hop_length=hop)[0]
cent = librosa.feature.spectral_centroid(S=S, sr=sr)[0]
times = librosa.frames_to_time(np.arange(len(rms)), sr=sr, hop_length=hop)
bands = {}
for name, lo, hi in [('sub', 20, 120), ('bass', 120, 350), ('mid', 350, 2000), ('high', 2000, 8000), ('air', 8000, 11000)]:
    m = (freqs >= lo) & (freqs < hi)
    bands[name] = S[m].mean(axis=0)

# Tempo & beats
onset_env = librosa.onset.onset_strength(y=y, sr=sr, hop_length=hop)
for start_bpm in [80, 100, 110, 140, 160, 180, 200, 220]:
    tempo, beats = librosa.beat.beat_track(onset_envelope=onset_env, sr=sr, hop_length=hop, start_bpm=start_bpm, tightness=100)
    print('start_bpm', start_bpm, 'tempo', np.round(tempo, 2), 'nbeats', len(beats), 'first', librosa.frames_to_time(beats[:4], sr=sr, hop_length=hop))

# print 0.5-sec summary
print('sec  rms    cent  sub   bass  mid   high  air')
step = 0.5
n = int(dur / step)
for i in range(n):
    t0, t1 = i*step, (i+1)*step
    a, b = np.searchsorted(times, t0), np.searchsorted(times, t1)
    if b <= a: continue
    vals = [rms[a:b].mean(), cent[a:b].mean()] + [bands[k][a:b].mean() for k in ['sub','bass','mid','high','air']]
    print(f'{t0:6.1f} {vals[0]:.3f} {vals[1]:6.0f} ' + ' '.join(f'{v:.2f}' for v in vals[2:]))
