"""Build the verified musical analysis and beat grid for Flash of the Blade (2015 Remaster).
Uses the downloaded reference audio in analysis/source.wav (duration 245.573 s).
"""
import json, numpy as np, librosa
from scipy.ndimage import gaussian_filter1d

SR = 22050
HOP = 256
y, sr = librosa.load('analysis/source.wav', sr=SR, mono=True)
duration = len(y) / sr
onset_env = librosa.onset.onset_strength(y=y, sr=sr, hop_length=HOP)
# Constrained dynamic-programming beat tracker, seeded at the verified ~111 BPM pulse
tempo, beat_frames = librosa.beat.beat_track(onset_envelope=onset_env, sr=sr, hop_length=HOP, bpm=111, tightness=100, trim=False)
beats = librosa.frames_to_time(beat_frames, sr=sr, hop_length=HOP)
# Keep only musical beats within the track
beats = beats[(beats >= 0) & (beats <= duration)]
beat_times = [round(float(x), 4) for x in beats]

# Frame-level features
S = np.abs(librosa.stft(y, n_fft=2048, hop_length=HOP))
freqs = librosa.fft_frequencies(sr=sr, n_fft=2048)
rms = librosa.feature.rms(S=S, frame_length=2048, hop_length=HOP)[0]
centroid = librosa.feature.spectral_centroid(S=S, sr=sr)[0]
zcr = librosa.feature.zero_crossing_rate(y, frame_length=2048, hop_length=HOP)[0]
times = librosa.frames_to_time(np.arange(len(rms)), sr=sr, hop_length=HOP)
midi = librosa.feature.chroma_cqt(y=y, sr=sr, hop_length=HOP, bins_per_octave=36)
# Pitch/melodic contour proxy: energy weighted log-frequency spectral peak in vocal/guitar range
fmin_idx = np.searchsorted(freqs, 180)
fmax_idx = np.searchsorted(freqs, 2400)
sub = S[fmin_idx:fmax_idx]
weight = sub ** 2
logf = np.log2(np.maximum(freqs[fmin_idx:fmax_idx], 1.0))
cent_mel = (weight * logf[:, None]).sum(axis=0) / (weight.sum(axis=0) + 1e-9)
cent_mel = cent_mel - gaussian_filter1d(cent_mel, sigma=int(3.0 * SR / HOP))  # relative contour (detrended)
contour_smooth = gaussian_filter1d(cent_mel, sigma=int(0.8 * SR / HOP))

def band_mean(lo, hi):
    m = (freqs >= lo) & (freqs < hi)
    return S[m].mean(axis=0)

bands = {'sub': band_mean(20, 120), 'bass': band_mean(120, 350), 'mid': band_mean(350, 2000), 'high': band_mean(2000, 8000), 'air': band_mean(8000, 11000)}

# Sections (boundaries snapped to verified beat grid / transcript anchors)
sections = [
    dict(id='prologue', title='I · The Wooden Sword', short='The Wooden Sword', start=0.0, startBeat=0, narrative='A boy chases dragons in the dawn meadow with a wooden blade. Clean guitar, then the first drums.', contour='rising', energy=0.30, palette='dawn'),
    dict(id='gathering', title='II · The Gathering Storm', short='The Gathering Storm', start=17.37, startBeat=32, narrative='The main riff marches in. Distant banners gather beyond the meadow wall.', contour='rising', energy=0.62, palette='dawnstorm'),
    dict(id='verse1', title='III · House of Smoke', short='House of Smoke', start=34.46, startBeat=63, narrative='Verse I — a home in smoking ruins, a vow written in embers.', contour='falling', energy=0.70, palette='burning'),
    dict(id='chorus1', title='IV · Flash of the Blade', short='Flash of the Blade', start=51.55, startBeat=95, narrative='Chorus I — steel answers steel. The swordsman is forged.', contour='rising', energy=0.90, palette='crimson'),
    dict(id='training', title='V · The Fencing Master’s Call', short='Fencing Master’s Call', start=69.82, startBeat=128, narrative='Cut, thrust and parry to the master’s cadence in the old salle d’armes.', contour='wave', energy=0.74, palette='amber'),
    dict(id='verse2', title='VI · Resined Leather', short='Resined Leather', start=86.39, startBeat=159, narrative='Verse II — iron mask, lessons of fearlessness, vengeance in the screams of evil men.', contour='rising', energy=0.76, palette='amber'),
    dict(id='chorus2', title='VII · One Man and His Honour', short='One Man and His Honour', start=104.06, startBeat=193, narrative='Chorus II — the fortress ramparts under a blood moon.', contour='falling', energy=0.92, palette='bloodmoon'),
    dict(id='hall', title='VIII · Hall of Mirrors', short='Hall of Mirrors', start=121.20, startBeat=223, narrative='Instrumental break — thrown steel answers distant sentinels among mirrored pillars.', contour='rising', energy=0.86, palette='violetstorm'),
    dict(id='solo1', title='IX · Storm of Steel', short='Storm of Steel', start=137.10, startBeat=253, narrative='Guitar solo I — flurries of parries and ripostes against the crimson duelists.', contour='wave', energy=0.95, palette='storm'),
    dict(id='solo2', title='X · Ascent Through Thunder', short='Ascent Through Thunder', start=156.70, startBeat=289, narrative='Guitar solo II — an ascending run of platforms, aerial slashes and blade-waves.', contour='rising', energy=0.97, palette='stormfire'),
    dict(id='bridge', title='XI · The Corner Forgotten', short='The Corner Forgotten', start=174.54, startBeat=321, narrative='The storm breaks. Clean arpeggios over a quiet, ash-lit garden — one man remembering why he carries the blade.', contour='falling', energy=0.34, palette='ashenmoon'),
    dict(id='final1', title='XII · Flash of the Blade — Final Stand', short='Final Stand', start=190.53, startBeat=351, narrative='Final chorus I — the rival waits at the gate; every lesson converges into one duel.', contour='rising', energy=1.00, palette='inferno'),
    dict(id='final2', title='XIII · One Man and His Honour', short='Final Chorus', start=208.33, startBeat=383, narrative='Final chorus II — the last gauntlet, a sky tearing open, every blade point honed to the final stroke.', contour='falling', energy=1.00, palette='inferno'),
    dict(id='coda', title='XIV · One Man’s Legend', short='Coda', start=225.74, startBeat=415, narrative='Outro — the storm exhales. One final arc of rings, one last flash, and the swordsman walks into legend.', contour='falling', energy=0.68, palette='goldendawn'),
]
for i, sec in enumerate(sections):
    end = sections[i + 1]['start'] if i + 1 < len(sections) else round(duration, 4)
    sec['end'] = end
    sec['duration'] = round(end - sec['start'], 3)
    sec['startBeatIndex'] = int(np.argmin(np.abs(beats - sec['start'])))
    sec['endBeatIndex'] = int(np.argmin(np.abs(beats - end)))

# Energy curve sampled every 0.5s
step = 0.5
energy_curve = []
for i in range(int(np.ceil(duration / step))):
    t0, t1 = i * step, (i + 1) * step
    a, b = np.searchsorted(times, t0), np.searchsorted(times, t1)
    if b <= a: continue
    energy_curve.append({
        't': round(t0, 2),
        'rms': round(float(rms[a:b].mean()), 4),
        'centroid': round(float(centroid[a:b].mean()), 1),
        'sub': round(float(bands['sub'][a:b].mean()), 2),
        'bass': round(float(bands['bass'][a:b].mean()), 2),
        'mid': round(float(bands['mid'][a:b].mean()), 2),
        'high': round(float(bands['high'][a:b].mean()), 2),
        'air': round(float(bands['air'][a:b].mean()), 2),
    })
# Normalize RMS to a 0..1 energy value (smoothed)
rvals = np.array([e['rms'] for e in energy_curve])
p5, p95 = np.percentile(rvals, [5, 95])
for e in energy_curve:
    e['energy'] = round(float(np.clip((e['rms'] - p5) / (p95 - p5), 0, 1)), 3)

# Beat-level pitch contour & energy for beatmap authoring
beat_points = []
for i, bt in enumerate(beat_times):
    a = int(bt * SR / HOP); b = min(len(contour_smooth), a + int((SR / HOP) * 0.54))
    beat_points.append({
        'i': i, 't': bt,
        'contour': round(float(contour_smooth[min(a, len(contour_smooth)-1)]), 4),
        'e': round(float(rms[min(a, len(rms)-1):max(b, min(len(rms), a+1))].mean()), 4),
        'centroid': round(float(centroid[min(a, len(centroid)-1)]), 1),
    })
# Global trend of contour in each section (rising/falling)
for sec in sections:
    ia, ib = sec['startBeatIndex'], sec['endBeatIndex']
    seg = np.array([bp['contour'] for bp in beat_points[ia:ib]])
    x = np.arange(len(seg))
    slope = float(np.polyfit(x, seg, 1)[0]) if len(seg) > 2 else 0.0
    sec['contourSlope'] = round(slope, 4)
    sec['measuredContour'] = 'rising' if slope > 0.004 else ('falling' if slope < -0.004 else 'wave')

# Tempo stats
diffs = np.diff(beats)
out = {
    'track': {
        'title': 'Flash of the Blade (2015 Remaster)',
        'artist': 'Iron Maiden',
        'album': 'Powerslave',
        'sourceUrl': 'https://www.youtube.com/watch?v=Qx0s8OqgBIw',
        'duration': round(float(duration), 4),
        'sampleRate': 48000,
        'key': 'D minor (Dorian/Aeolian colour)',
        'timeSignature': '4/4',
        'nominalBpm': round(float(60.0 / np.median(diffs)), 2),
        'tempoRangeBpm': [round(float(60.0 / np.percentile(diffs, 90)), 2), round(float(60.0 / np.percentile(diffs, 10)), 2)],
        'beatCount': len(beat_times),
        'firstBeat': beat_times[0],
        'lastBeat': beat_times[-1],
        'meanBeatInterval': round(float(np.mean(diffs)), 4),
    },
    'theme': {
        'lyricsSummary': 'A boy who once chased dragons with a wooden sword grows up when his home is burned and his family killed. Trained by a fencing master to cut, thrust and parry without fear, he becomes an instrument of vengeance who lives for the touch and feel of steel: one man and his honour.',
        'narrativeArc': ['Innocence (wooden sword, dawn meadow)', 'Loss (house in smoking ruins)', 'Discipline (the fencing master’s salle)', 'Vengeance (cutting through the fortress)', 'Transcendence (the final flash and the quiet coda)'],
        'lyricTimestamps': [
            {'label': 'Verse 1', 'start': 34.34, 'end': 51.4}, {'label': 'Chorus 1', 'start': 51.56, 'end': 69.0},
            {'label': 'Verse 2', 'start': 86.32, 'end': 103.6}, {'label': 'Chorus 2', 'start': 104.0, 'end': 121.0},
            {'label': 'Final Chorus 1', 'start': 190.5, 'end': 208.4}, {'label': 'Final Chorus 2', 'start': 208.4, 'end': 226.0},
        ],
        'sources': ['https://genius.com/Iron-maiden-flash-of-the-blade-lyrics', 'https://www.songfacts.com/facts/iron-maiden/flash-of-the-blade', 'https://en.wikipedia.org/wiki/Powerslave', 'http://metaltabs.com/tab/10126/index.html'],
    },
    'beatGrid': {'times': beat_times},
    'beatPoints': beat_points,
    'sections': sections,
    'energyCurve': energy_curve,
    'analysis': {
        'tooling': 'yt-dlp 2026.12.12 + ffmpeg 8.1 + librosa 0.11 (HPSS/onset/beat tracking) + faster-whisper (word timestamps)',
        'method': 'Constrained dynamic-programming beat tracking (librosa, seeded 111 BPM, tightness 100) on the 48 kHz audio decoded to 22.05 kHz mono; section boundaries cross-checked against vocal word timestamps and RMS/band energy at 0.5 s resolution; contour from energy-weighted log-frequency centroid (180–2400 Hz) detrended with a 3 s Gaussian window.',
        'notes': 'The live drum performance breathes slightly around the 111 BPM nominal pulse (beat intervals ~0.50–0.58 s), so gameplay uses the tracked beat grid rather than a rigid linear BPM.',
    },
}
json.dump(out, open('analysis/musical_analysis.json', 'w'), indent=1)
json.dump(out, open('public/musical_analysis.json', 'w'), indent=1)
print('track', out['track'])
for s in sections:
    print(f"{s['start']:7.2f}-{s['end']:7.2f} b{s['startBeat']:3d}-{s['endBeatIndex']:3d} | {s['title']:38s} | measured {s['measuredContour']} slope {s['contourSlope']}")
print('beats near anchors:')
for t in [0.186, 34.46, 51.55, 69.28, 69.82, 86.39, 104.06, 121.20, 137.10, 156.70, 174.54, 190.53, 208.33, 225.74, 243.39]:
    i = int(np.argmin(np.abs(beats - t)))
    print(t, '->', i, beat_times[i])
