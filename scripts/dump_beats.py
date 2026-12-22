import json
d = json.load(open('public/musical_analysis.json'))
bt = d['beatGrid']['times']
for i in range(0, len(bt), 8):
    s = ' '.join(f'{j}:{bt[j]:6.2f}' for j in range(i, min(i + 8, len(bt))))
    print(s)
