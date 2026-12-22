import json
m = json.load(open('public/beatmap.json', encoding='utf-8'))
tm = m['timing']
rings = m['rings']; events = m['events']

def jh(dt):
    if dt < 0 or dt > tm['jumpAir']:
        return 0.0
    p = dt / tm['jumpAir']
    return 4 * tm['jumpHeight'] * p * (1 - p)

def core_run(t):
    return 62.0

def core_jump(t, press):
    return 62.0 + jh(t - press)

def core_slide(t, press):
    return 26.0 if 0 <= t - press <= tm['slideDur'] else 62.0

# check each obstacle jump arc: press at obstacle t - 0.34
bad = []
for e in events:
    if e['type'] == 'obstacle' and e['kind'] != 'beam':
        press = e['t'] - 0.34
        near = [r for r in rings if -0.6 < r['t'] - e['t'] < 1.4]
        col = [r for r in near if abs(core_jump(r['t'], press) - r['h']) <= tm['ringTol']]
        print(f"obstacle {e['kind']:6s} @ {e['t']:7.2f}: arc rings {len(near)} collected {len(col)}")
    if e['type'] == 'obstacle' and e['kind'] == 'beam':
        press = e['t'] - 0.1
        near = [r for r in rings if -0.1 < r['t'] - e['t'] < 0.35]
        col = [r for r in near if abs(core_slide(r['t'], press) - r['h']) <= tm['ringTol']]
        if near:
            print(f"beam @ {e['t']:7.2f}: slide rings {len(near)} collected {len(col)}  (heights {[r['h'] for r in near]})")

# find isolated arcs (5 rings around some center) and test best jump
for e in events:
    if e['type'] == 'rival':
        press_prev = None
        for ex in e['exchanges']:
            if ex['action'] == 'jump':
                press = ex['t']
                near = [r for r in rings if -0.6 < r['t'] - press < 1.2]
                col = [r for r in near if abs(core_jump(r['t'], press) - r['h']) <= tm['ringTol']]
                print(f"rival{e['variant']} jump @ {ex['t']:.2f}: rings {len(near)} collected {len(col)}", [(round(r['t']-press,2), r['h']) for r in near])
            if ex['action'] == 'slide':
                press = ex['t']
                near = [r for r in rings if -0.1 < r['t'] - press < 0.35]
                col = [r for r in near if abs(core_slide(r['t'], press) - r['h']) <= tm['ringTol']]
                print(f"rival{e['variant']} slide @ {ex['t']:.2f}: rings {len(near)} collected {len(col)}")
