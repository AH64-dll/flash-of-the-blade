import json, numpy as np
d = json.load(open('public/musical_analysis.json'))
bp = d['beatPoints']
for s in d['sections']:
    a, b = s['startBeatIndex'], s['endBeatIndex']
    print('\n', s['id'], a, b, 'beats', b - a)
    wins = []
    for k in range(a, b - 3, 4):
        seg = np.array([bp[i]['contour'] for i in range(k, min(k + 4, b))])
        if len(seg) >= 3:
            slope = np.polyfit(np.arange(len(seg)), seg, 1)[0]
            wins.append(f"{k}:{slope:+.3f}")
    print('  4-beat slopes:', ' '.join(wins))
