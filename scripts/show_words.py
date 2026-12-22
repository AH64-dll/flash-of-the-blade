import json
for m in ['small.en', 'medium']:
    d = json.load(open(f'analysis/transcript_{m}.json'))
    print('==', m)
    for s in d['segments']:
        if 20 < s['start'] < 230:
            ws = s['words']
            first = ' '.join(f"{w['w'].strip()}@{w['s']:.2f}" for w in ws[:4])
            last = ' '.join(f"{w['w'].strip()}@{w['s']:.2f}" for w in ws[-2:])
            print(f"{s['start']:.2f}-{s['end']:.2f} | {first} ... {last}")
