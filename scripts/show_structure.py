import json
d = json.load(open('public/musical_analysis.json'))
bt = d['beatGrid']['times']
print('duration', d['track']['duration'], 'beats', len(bt))
for s in d['sections']:
    a, b = s['startBeatIndex'], s['endBeatIndex']
    print(f"\n== {s['id']} | {s['title']} | {s['start']:.2f}-{s['end']:.2f} | beats {a}-{b} ({b-a}) | palette {s['palette']} | contour {s['contour']} measured {s['measuredContour']}")
    print('   ', s['narrative'])
    # print beats with energies every beat in rows of 8
    for k in range(a, b, 8):
        seg = []
        for i in range(k, min(k+8, b+1)):
            if i < len(bt):
                seg.append(f"{i}@{bt[i]:.2f}")
        print('    ', ' '.join(seg))
print('\nenergy curve keys', d['energyCurve'][0])
