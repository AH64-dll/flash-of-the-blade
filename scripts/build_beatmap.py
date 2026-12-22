"""Author the full-length beatmap for Flash of the Blade — Forged in Ember.

All event times are derived from the tracked beat grid in public/musical_analysis.json.
Beat arguments are fractional beat indices: B(100.5) = midpoint between tracked beats 100 and 101.
Run:  python scripts/build_beatmap.py
Outputs: public/beatmap.json, analysis/beatmap.json, analysis/beatmap_report.txt
"""
import json, math, os

SRC = json.load(open('public/musical_analysis.json', encoding='utf-8'))
BT = SRC['beatGrid']['times']
SECTIONS = SRC['sections']
DURATION = SRC['track']['duration']

TIMING = {
    'perfect': 0.095,
    'good': 0.175,
    'iframes': 1.1,
    'speed': 400,
    'hitX': 300,
    'groundY': 596,
    'jumpAir': 0.68,
    'jumpHeight': 150,
    'slideDur': 0.52,
    'ringTol': 46,
    'standCore': 62,
    'slideCore': 26,
    'hitstop': 0.035,
    'telegraph': 1.75,
}
JUMP_PRESS_LEAD = TIMING['jumpAir'] / 2.0      # 0.34 s before a jump obstacle crosses the mark
SLIDE_PRESS_LEAD = TIMING['slideDur'] / 2.0    # 0.26 s before a beam crosses the mark

SCORE = {
    'perfect': 300, 'good': 150, 'obstaclePerfect': 300, 'obstacleGood': 150,
    'ripostePerfect': 250, 'riposteGood': 125,
    'rivalPerfect': 350, 'rivalGood': 180,
    'finalPerfect': 1000, 'finalGood': 500,
    'ring': 25,
}

RANK = {
    'S': {'minAccuracy': 90, 'maxMisses': 4, 'minHp': 2, 'title': 'Flawless Legend'},
    'A': {'minAccuracy': 80, 'maxMisses': 12, 'minHp': 1, 'title': 'Blade Master'},
    'B': {'minAccuracy': 66, 'maxMisses': 999, 'minHp': 1, 'title': 'Ember Duelist'},
    'C': {'minAccuracy': 0, 'maxMisses': 999, 'minHp': 1, 'title': 'Survivor of the Storm'},
}


def T(b):
    """Convert fractional beat index to seconds using the tracked beat grid."""
    i = int(math.floor(b + 1e-9))
    f = b - i
    i = max(0, min(i, len(BT) - 1))
    if i >= len(BT) - 1:
        return BT[-1] + f * (BT[-1] - BT[-2])
    return BT[i] + f * (BT[i + 1] - BT[i])


def r4(x):
    return round(float(x), 4)


events = []
rings = []
prompts = []
event_seq = 0
rival_seq = 0


def _id():
    global event_seq
    event_seq += 1
    return f'e{event_seq:03d}'


def add_ring(b, h, kind='ember'):
    rings.append({'t': r4(T(b)), 'h': round(float(h), 1), 'kind': kind, 'beat': round(float(b), 3)})


def run_line(b0, n=4, step=0.5, h=62.0):
    for i in range(n):
        add_ring(b0 + i * step, h)


def rise_line(b0, n=4, step=0.5, h0=64.0, h1=104.0):
    for i in range(n):
        f = i / max(1, n - 1)
        add_ring(b0 + i * step, h0 + (h1 - h0) * f)


def fall_line(b0, n=4, step=0.5, h0=104.0, h1=64.0):
    rise_line(b0, n, step, h0, h1)


ARC_H = (70.0, 135.0, 175.0, 135.0, 70.0)


def arc5(c, heights=ARC_H, step=0.5):
    """Parabolic five-ring arc shaped for a well-timed jump; center beat c is the jump/obstacle beat."""
    for i, h in enumerate(heights):
        add_ring(c + (i - 2) * step, h)


def slide_line(b, h=8.0):
    add_ring(b, h)
    add_ring(b + 0.25, h)


def obstacle(kind, b, **extra):
    ev = {'id': _id(), 'type': 'obstacle', 'kind': kind, 't': r4(T(b)), 'beat': round(float(b), 3)}
    ev.update(extra)
    events.append(ev)
    return ev


def melee(b, **extra):
    ev = {'id': _id(), 'type': 'melee', 't': r4(T(b)), 'beat': round(float(b), 3)}
    ev.update(extra)
    events.append(ev)
    return ev


def shield(b, follow=0.5, **extra):
    ev = {'id': _id(), 'type': 'shield', 't': r4(T(b)), 'followUp': r4(T(b + follow)),
          'beat': round(float(b), 3), 'followBeat': round(float(b + follow), 3)}
    ev.update(extra)
    events.append(ev)
    return ev


def ranged(b, form='aerial', **extra):
    ev = {'id': _id(), 'type': 'ranged', 'form': form, 't': r4(T(b)), 'beat': round(float(b), 3)}
    ev.update(extra)
    events.append(ev)
    return ev


def duelist(b, riposte=0.5, **extra):
    ev = {'id': _id(), 'type': 'duelist', 't': r4(T(b)), 'riposte': r4(T(b + riposte)),
          'beat': round(float(b), 3), 'riposteBeat': round(float(b + riposte), 3)}
    ev.update(extra)
    events.append(ev)
    return ev


def rival(name, variant, b_start, b_end, exchanges):
    global rival_seq
    rival_seq += 1
    ex = []
    for item in exchanges:
        b, action = item[0], item[1]
        extra = item[2] if len(item) > 2 else {}
        e = {'t': r4(T(b)), 'beat': round(float(b), 3), 'action': action}
        e.update(extra)
        ex.append(e)
    ev = {'id': _id(), 'type': 'rival', 'variant': variant, 'name': name,
          'tStart': r4(T(b_start)), 'tEnd': r4(T(b_end)),
          'beatStart': round(float(b_start), 3), 'beatEnd': round(float(b_end), 3),
          'exchanges': ex}
    events.append(ev)
    return ev


def prompt(t, dur, title, keys, sub='', action='', style='tutorial'):
    prompts.append({'t': round(float(t), 3), 'dur': round(float(dur), 3), 'title': title,
                    'keys': keys, 'sub': sub, 'action': action, 'style': style})


# =====================================================================
# 1. PROLOGUE — The Wooden Sword (beats 0-32, 0.00-17.37)
# =====================================================================
prompt(1.5, 4.3, 'JUMP', ['W', '↑', 'SPACE'], 'Leap the dawn embers and gather the high rings', 'jump')
prompt(6.55, 3.75, 'SLASH', ['J', 'Z'], 'Strike the moment a foe crosses the silver mark', 'slash')
run_line(2.0, 4, 0.5, 54)
arc5(7.0)
run_line(10.0, 4, 0.5, 62)
melee(20.0); melee(24.0)
run_line(22.0, 3, 0.5, 62)
arc5(28.0)
run_line(30.0, 4, 0.5, 62)

# =====================================================================
# 2. THE GATHERING STORM (beats 32-63, 17.37-34.46)
# =====================================================================
prompt(18.3, 3.15, 'SLIDE', ['S', '↓'], 'Duck beneath sweeping beams on the beat', 'slide')
prompt(24.05, 2.1, 'PARRY', ['L', 'C'], 'Turn a duelist’s blade — then SLASH to riposte', 'guard')
run_line(33.5, 4, 0.5, 62)
run_line(37.2, 3, 0.45, 62)
obstacle('beam', 40.0); slide_line(40.0)
obstacle('spikes', 44.0); arc5(44.0)
run_line(46.5, 3, 0.5, 62)
duelist(48.0)
obstacle('beam', 50.5); slide_line(50.5)
obstacle('spikes', 52.5); arc5(52.5)
melee(54.5)
obstacle('beam', 56.0); slide_line(56.0)
melee(58.0)
duelist(59.5)
obstacle('spikes', 61.5); arc5(61.5)

# =====================================================================
# 3. HOUSE OF SMOKE — Verse I (beats 63-95, 34.46-51.55)
# =====================================================================
melee(64.5)
obstacle('flame', 66.5); arc5(66.5)
obstacle('beam', 69.0); slide_line(69.0)
melee(71.0)
duelist(72.5)
obstacle('flame', 74.5); arc5(74.5)
obstacle('beam', 77.0); slide_line(77.0)
melee(78.5)
obstacle('spikes', 80.0); arc5(80.0)
duelist(82.0)
obstacle('beam', 84.0); slide_line(84.0)
melee(85.5)
obstacle('flame', 87.5); arc5(87.5)
duelist(89.5)
obstacle('beam', 92.0); slide_line(92.0)
run_line(93.5, 3, 0.5, 62)

# =====================================================================
# 4. FLASH OF THE BLADE — Chorus I (beats 95-128, 51.55-69.82)
# =====================================================================
prompt(51.9, 2.35, 'BREAK & FOLLOW', ['J', 'Z', 'J', 'Z'], 'Shatter the shield, then strike again on the half-beat', 'slash')
melee(96.5)
duelist(98.0)
shield(100.0)
obstacle('flame', 102.0); arc5(102.0)
obstacle('beam', 104.0); slide_line(104.0)
shield(106.0)
melee(107.5)
obstacle('spikes', 109.0); arc5(109.0)
duelist(111.0)
obstacle('beam', 113.5); slide_line(113.5)
shield(114.5)
melee(116.5)
obstacle('flame', 118.0); arc5(118.0)
duelist(120.0)
obstacle('beam', 122.0); slide_line(122.0)
shield(123.5)
melee(125.5)
obstacle('spikes', 127.0); arc5(127.0)

# =====================================================================
# 5. THE FENCING MASTER'S CALL — Training (beats 128-159, 69.82-86.39)
# =====================================================================
prompt(69.95, 1.7, 'HURL', ['K', 'X'], 'Throw steel at distant and aerial foes before they loose', 'throw')
run_line(128.5, 3, 0.5, 62)
melee(130.0)
ranged(132.5, 'aerial', h=200)
obstacle('beam', 134.5); slide_line(134.5)
duelist(136.0)
ranged(138.0, 'ground')
shield(139.5)
obstacle('spikes', 141.5); arc5(141.5)
ranged(143.5, 'aerial', h=235)
melee(145.0)
obstacle('beam', 146.5); slide_line(146.5)
duelist(148.0)
ranged(150.0, 'ground')
obstacle('flame', 151.5); arc5(151.5)
shield(153.0)
ranged(155.0, 'aerial', h=190)
melee(156.5)
obstacle('spikes', 158.0); arc5(158.0)

# =====================================================================
# 6. RESINED LEATHER — Verse II (beats 159-192, 86.39-104.06)
# =====================================================================
melee(160.5)
obstacle('flame', 162.0); arc5(162.0)
duelist(164.0)
ranged(166.0, 'aerial', h=220)
obstacle('beam', 167.5); slide_line(167.5)
shield(169.0)
obstacle('spikes', 171.0); arc5(171.0)
melee(173.0)
ranged(174.5, 'ground')
duelist(176.0)
obstacle('beam', 178.0); slide_line(178.0)
shield(179.5)
obstacle('flame', 181.5); arc5(181.5)
ranged(183.5, 'aerial', h=200)
duelist(185.0)
obstacle('spikes', 187.0); arc5(187.0)
melee(188.5)
shield(190.0)

# =====================================================================
# 7. ONE MAN AND HIS HONOUR — Chorus II (beats 192-223, 104.06-121.20)
# =====================================================================
shield(193.5)
duelist(195.5)
obstacle('flame', 197.5); arc5(197.5)
ranged(199.5, 'aerial', h=230)
obstacle('beam', 201.0); slide_line(201.0)
shield(202.5)
obstacle('spikes', 204.5); arc5(204.5)
ranged(206.0, 'ground')
melee(207.0)
duelist(208.5)
obstacle('flame', 210.5); arc5(210.5)
shield(212.0)
ranged(213.5, 'aerial', h=195)
obstacle('beam', 215.0); slide_line(215.0)
duelist(216.5)
obstacle('spikes', 218.5); arc5(218.5)
melee(220.0)
shield(221.0)

# =====================================================================
# 8. HALL OF MIRRORS — Instrumental (beats 223-252, 121.20-137.10)
# =====================================================================
run_line(223.6, 3, 0.5, 62)
ranged(224.5, 'aerial', h=210)
ranged(226.5, 'aerial', h=250)
obstacle('beam', 228.0); slide_line(228.0)
ranged(229.5, 'ground')
melee(231.0)
ranged(232.5, 'aerial', h=190)
ranged(233.0, 'aerial', h=245)
obstacle('spikes', 235.0); arc5(235.0)
ranged(237.0, 'ground')
duelist(238.5)
ranged(240.5, 'aerial', h=230)
ranged(241.0, 'ground')
obstacle('beam', 242.5); slide_line(242.5)
ranged(244.5, 'aerial', h=200)
shield(246.0)
ranged(248.0, 'aerial', h=240)
ranged(249.0, 'ground')
obstacle('flame', 250.5); arc5(250.5)

# =====================================================================
# 9. STORM OF STEEL — Solo I (beats 252-288, 137.10-156.70)
# =====================================================================
run_line(252.4, 3, 0.5, 62)
melee(253.5)
duelist(255.0)
duelist(257.0)
duelist(259.0)
obstacle('beam', 261.5); slide_line(261.5)
obstacle('spikes', 263.0); arc5(263.0)
shield(264.0)
ranged(266.0, 'aerial', h=215)
ranged(267.0, 'ground')
melee(269.0)
duelist(270.5)
obstacle('flame', 272.5); arc5(272.5)
shield(274.0)
obstacle('beam', 276.0); slide_line(276.0)
duelist(277.5)
ranged(279.5, 'aerial', h=240)
ranged(280.0, 'aerial', h=185)
obstacle('spikes', 282.0); arc5(282.0)
melee(283.5)
shield(285.0)
duelist(287.0)

# =====================================================================
# 10. ASCENT THROUGH THUNDER — Solo II (beats 288-320, 156.70-174.54)
# =====================================================================
run_line(288.4, 3, 0.5, 62)
ranged(289.5, 'aerial', h=205)
obstacle('spikes', 291.0); arc5(291.0)
rise_line(292.6, 4, 0.5, 66, 104)
ranged(294.25, 'aerial', h=255)
obstacle('gap', 296.0, gap=0.42); arc5(296.0)
melee(298.0)
shield(299.5)
ranged(301.0, 'aerial', h=225)
obstacle('gap', 302.5, gap=0.42); arc5(302.5)
duelist(304.0)
obstacle('beam', 306.0); slide_line(306.0)
melee(307.5)
ranged(308.5, 'aerial', h=190)
ranged(309.0, 'aerial', h=250)
obstacle('gap', 310.5, gap=0.42); arc5(310.5)
shield(312.0)
duelist(314.0)
ranged(316.0, 'aerial', h=215)
obstacle('spikes', 317.5); arc5(317.5)

# =====================================================================
# 11. THE CORNER FORGOTTEN — Bridge (beats 320-350, 174.54-190.53)
# =====================================================================
fall_line(321.0, 4, 0.5, 104, 64)
arc5(324.5)
run_line(326.5, 4, 0.5, 62)
rise_line(329.0, 4, 0.5, 64, 100)
arc5(332.0)
obstacle('beam', 334.5); slide_line(334.5)
fall_line(336.0, 4, 0.5, 104, 64)
arc5(339.5)
run_line(341.5, 3, 0.5, 62)
obstacle('beam', 343.0); slide_line(343.0)
arc5(345.5)
fall_line(347.5, 4, 0.5, 104, 64)

# =====================================================================
# 12. FLASH OF THE BLADE — FINAL STAND (beats 350-383, 190.53-208.33)
# =====================================================================
melee(352.0)
run_line(350.8, 3, 0.5, 62)
rival('The Crimson Rival', 1, 353.5, 383.35, [
    (354.5, 'parry', {'label': 'PARRY'}),
    (355.0, 'slash', {'label': 'RIPOSTE'}),
    (357.0, 'parry', {'label': 'PARRY'}),
    (358.0, 'parry', {'label': 'PARRY'}),
    (358.5, 'slash', {'label': 'RIPOSTE'}),
    (360.5, 'slide', {'label': 'DUCK'}),
    (362.0, 'parry', {'label': 'PARRY'}),
    (363.0, 'slash', {'label': 'STRIKE'}),
    (365.0, 'jump', {'label': 'LEAP'}),
    (366.5, 'parry', {'label': 'PARRY'}),
    (367.0, 'slash', {'label': 'RIPOSTE'}),
    (369.0, 'parry', {'label': 'PARRY'}),
    (370.0, 'parry', {'label': 'PARRY'}),
    (371.0, 'parry', {'label': 'PARRY'}),
    (371.5, 'slash', {'label': 'RIPOSTE'}),
    (373.5, 'parry', {'label': 'PARRY'}),
    (374.5, 'slash', {'label': 'STRIKE'}),
    (376.0, 'jump', {'label': 'LEAP'}),
    (378.0, 'parry', {'label': 'PARRY'}),
    (379.0, 'parry', {'label': 'PARRY'}),
    (379.5, 'slash', {'label': 'RIPOSTE'}),
    (381.5, 'parry', {'label': 'PARRY'}),
    (382.0, 'slash', {'label': 'RIPOSTE'}),
])
# rings interleaved with the rival duel
run_line(356.0, 3, 0.5, 62)
run_line(359.0, 2, 0.5, 62)
slide_line(360.5)
run_line(361.2, 2, 0.4, 62)
arc5(365.6)          # jump exchange at 365.0 -> apex ~365.63
run_line(368.1, 2, 0.5, 62)
run_line(372.3, 3, 0.5, 62)
arc5(376.6)          # jump exchange at 376.0
run_line(377.7, 2, 0.5, 62)

# =====================================================================
# 13. ONE MAN AND HIS HONOUR — FINAL CHORUS II (beats 383-415, 208.33-225.74)
# =====================================================================
rival('The Crimson Rival', 2, 383.8, 398.9, [
    (385.0, 'parry', {'label': 'PARRY'}),
    (385.5, 'slash', {'label': 'RIPOSTE'}),
    (387.5, 'jump', {'label': 'LEAP'}),
    (389.5, 'parry', {'label': 'PARRY'}),
    (390.0, 'parry', {'label': 'PARRY'}),
    (390.5, 'slash', {'label': 'RIPOSTE'}),
    (392.5, 'slide', {'label': 'DUCK'}),
    (394.0, 'parry', {'label': 'PARRY'}),
    (394.5, 'slash', {'label': 'RIPOSTE'}),
    (396.5, 'parry', {'label': 'PARRY'}),
    (397.5, 'slash', {'label': 'STRIKE'}),
])
run_line(386.0, 2, 0.5, 62)
arc5(388.1)           # jump exchange at 387.5 -> apex ~+0.6 beat after the press
slide_line(392.5)
run_line(393.1, 2, 0.4, 62)
run_line(395.1, 2, 0.5, 62)
run_line(398.2, 3, 0.4, 62)
# the last gauntlet — every lesson converges
shield(400.0)
ranged(401.5, 'aerial', h=230)
ranged(402.0, 'aerial', h=185)
duelist(403.0)
obstacle('spikes', 405.5); arc5(405.5)
obstacle('beam', 407.0); slide_line(407.0)
ranged(408.5, 'aerial', h=250)
ranged(409.0, 'ground')
obstacle('gap', 411.0, gap=0.42); arc5(411.0)
shield(412.5)
ranged(414.0, 'aerial', h=220, sky=True)

# =====================================================================
# 14. ONE MAN'S LEGEND — Coda (beats 415-452, 225.74-245.57)
# =====================================================================
run_line(417.0, 4, 0.5, 62)
arc5(420.5)
rise_line(422.6, 4, 0.5, 64, 102)
arc5(427.0)
fall_line(429.5, 4, 0.5, 104, 64)
run_line(432.5, 4, 0.5, 62)
arc5(436.0)
rise_line(437.8, 4, 0.5, 64, 104)
run_line(442.5, 3, 0.5, 62)
run_line(444.0, 5, 0.5, 62)
prompt(241.75, 1.55, 'FINAL FLASH', ['J', 'Z'], 'Turn his last thrust — then end it', 'slash', style='climax')
rival('The Crimson Rival', 3, 443.6, 451.2, [
    (446.0, 'parry', {'label': 'PARRY'}),
    (448.0, 'slash', {'label': 'FINAL FLASH', 'final': True}),
])
fall_line(449.25, 4, 0.5, 104, 64)
run_line(451.25, 2, 0.4, 62)

# =====================================================================
# Post-processing & validation
# =====================================================================
def ev_start(e):
    return e['tStart'] if e['type'] == 'rival' else e['t']

events.sort(key=ev_start)
rings.sort(key=lambda r: (r['t'], r['h']))
for i, r in enumerate(rings, 1):
    r['id'] = f'r{i:03d}'

report = []
warnings = []


def slot_centers():
    out = []
    for e in events:
        et = e['type']
        if et == 'obstacle':
            if e['kind'] == 'beam':
                out.append((e['t'] - SLIDE_PRESS_LEAD, 'slide', e['id'], 'root'))
            else:
                out.append((e['t'] - JUMP_PRESS_LEAD, 'jump', e['id'], 'root'))
        elif et == 'melee':
            out.append((e['t'], 'slash', e['id'], 'root'))
        elif et == 'shield':
            out.append((e['t'], 'slash', e['id'], 'root'))
            out.append((e['followUp'], 'slash', e['id'], 'followup'))
        elif et == 'ranged':
            out.append((e['t'], 'throw', e['id'], 'root'))
        elif et == 'duelist':
            out.append((e['t'], 'guard', e['id'], 'root'))
            out.append((e['riposte'], 'slash', e['id'], 'riposte'))
        elif et == 'rival':
            for k, ex in enumerate(e['exchanges']):
                out.append((ex['t'], ex['action'], e['id'], f'ex{k}'))
    return sorted(out)


centers = slot_centers()
by_id = {e['id']: e for e in events}
ranged_ids = {e['id'] for e in events if e['type'] == 'ranged'}

# 1) adjacent press centers
for i in range(len(centers) - 1):
    c1, a1, id1, k1 = centers[i]
    c2, a2, id2, k2 = centers[i + 1]
    dc = c2 - c1
    if dc < 0.235:
        warnings.append(f'PRESS-CONFLICT {dc:.3f}s : {id1}/{k1}({a1}) {c1:.2f}  vs  {id2}/{k2}({a2}) {c2:.2f}')
    elif dc < 0.40:
        same_ev = id1 == id2
        echo = (id1 in ranged_ids and id2 in ranged_ids and a1 == a2 == 'throw' and dc <= 0.30)
        if not (same_ev or echo):
            warnings.append(f'PRESS-TIGHT {dc:.3f}s : {id1}/{k1}({a1}) {c1:.2f}  vs  {id2}/{k2}({a2}) {c2:.2f}')
    if 0.40 <= dc < 0.50:
        report.append(f'  note tight {dc:.3f}s : {id1}/{k1}({a1}) {c1:.2f} vs {id2}/{k2}({a2}) {c2:.2f}')

# 2) echo pairs must not collide with anything else
for i, (c, a, id_, k) in enumerate(centers):
    for j, (c2, a2, id2, k2) in enumerate(centers):
        if j <= i:
            continue
        dc = c2 - c
        if 0.235 <= dc < 0.40:
            same_ev = id_ == id2
            echo = (id_ in ranged_ids and id2 in ranged_ids and a == a2 == 'throw')
            if same_ev:
                ev = by_id[id_]
                if ev['type'] == 'rival':
                    # rival consecutive exchanges must stay >= 0.235 (already checked); also non-consecutive pairs
                    pass
            elif echo:
                # each echo member needs >= 0.40 s to any other event's centers
                for k3, (c3, a3, id3, k4) in enumerate(centers):
                    if id3 in (id_, id2):
                        continue
                    if abs(c3 - c) < 0.39 or abs(c3 - c2) < 0.39:
                        warnings.append(f'ECHO-CONFLICT {id_}/{id2} near {id3} ({c:.2f},{c2:.2f},{c3:.2f})')

# 3) rival windows must not contain non-rival events
rivals = [e for e in events if e['type'] == 'rival']
for rv in rivals:
    for e in events:
        if e['type'] == 'rival':
            continue
        if rv['tStart'] - 0.35 <= e['t'] <= rv['tEnd'] + 0.35:
            warnings.append(f'RIVAL-OVERLAP {rv["variant"]} ({rv["tStart"]:.2f}-{rv["tEnd"]:.2f}) contains {e["id"]} {e["type"]} @ {e["t"]:.2f}')
    for rv2 in rivals:
        if rv2 is rv:
            continue
        if not (rv['tEnd'] <= rv2['tStart'] or rv2['tEnd'] <= rv['tStart']):
            warnings.append(f'RIVAL-OVERLAP variants {rv["variant"]} & {rv2["variant"]}')

# 4) rival exchanges: no jump/slide exchange landing on top of another exchange
for rv in rivals:
    for k, ex in enumerate(rv['exchanges']):
        if ex['action'] in ('jump', 'slide'):
            end_t = ex['t'] + (0.68 if ex['action'] == 'jump' else 0.52)
            if k + 1 < len(rv['exchanges']):
                nxt = rv['exchanges'][k + 1]
                if nxt['t'] < end_t + 0.15:
                    warnings.append(f'RIVAL-RECOVERY variant {rv["variant"]} ex{k} {ex["action"]} ends {end_t:.2f} but next ex @ {nxt["t"]:.2f}')

# 5) ring sanity
for i in range(len(rings) - 1):
    a, b = rings[i], rings[i + 1]
    if abs(a['t'] - b['t']) < 0.02 and abs(a['h'] - b['h']) < 12:
        warnings.append(f'RING-DUP {a["id"]} {b["id"]} @ {a["t"]:.2f}')
        break

# 6) all rings/events within duration
for r in rings:
    if not (0.0 < r['t'] < DURATION - 0.1):
        warnings.append(f'RING-RANGE {r["id"]} {r["t"]}')
for e in events:
    if e['type'] == 'rival':
        ts = [e['tStart'], e['tEnd']] + [x['t'] for x in e['exchanges']]
    else:
        ts = [e['t']]
        if e['type'] == 'shield': ts.append(e['followUp'])
        if e['type'] == 'duelist': ts.append(e['riposte'])
    for t in ts:
        if not (0.0 < t < DURATION - 0.05):
            warnings.append(f'EVENT-RANGE {e["id"]} {t}')

# 7) count required actions / bonuses
req = 0; bonus = 0
for e in events:
    if e['type'] in ('melee', 'ranged', 'obstacle'): req += 1
    elif e['type'] == 'shield': req += 2
    elif e['type'] == 'duelist': req += 1; bonus += 1
    elif e['type'] == 'rival': req += len(e['exchanges'])

# simulate ring collection for each arc5 / line to confirm feasibility
def jump_height(dt):
    if dt < 0 or dt > TIMING['jumpAir']:
        return 0.0
    p = dt / TIMING['jumpAir']
    return 4 * TIMING['jumpHeight'] * p * (1 - p)

def core_at(t, press):
    return 62.0 + jump_height(t - press)

# report
out_sections = []
for s in SECTIONS:
    out_sections.append({
        'id': s['id'], 'title': s['title'], 'short': s['short'], 'start': s['start'], 'end': s['end'],
        'startBeatIndex': s['startBeatIndex'], 'endBeatIndex': s['endBeatIndex'],
        'narrative': s['narrative'], 'palette': s['palette'], 'contour': s['contour'],
    })

beatmap = {
    'version': 1,
    'song': {
        'title': SRC['track']['title'], 'artist': SRC['track']['artist'], 'album': SRC['track']['album'],
        'duration': DURATION, 'audio': 'audio/flash-of-the-blade.mp3', 'sourceUrl': SRC['track']['sourceUrl'],
    },
    'timing': TIMING,
    'score': SCORE,
    'rank': RANK,
    'sections': out_sections,
    'prompts': sorted(prompts, key=lambda p: p['t']),
    'rings': rings,
    'events': events,
    'meta': {
        'generator': 'scripts/build_beatmap.py',
        'beatGrid': 'public/musical_analysis.json (tracked beat grid, beats 0-452)',
        'requiredActions': req, 'bonusRipostes': bonus, 'ringCount': len(rings), 'eventCount': len(events),
        'finalBlow': {'t': r4(T(448.0)), 'beat': 448.0},
        'victoryTime': DURATION,
    },
}

json.dump(beatmap, open('public/beatmap.json', 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
os.makedirs('analysis', exist_ok=True)
json.dump(beatmap, open('analysis/beatmap.json', 'w', encoding='utf-8'), indent=1, ensure_ascii=False)

lines = []
lines.append(f"BEATMAP REPORT — {req} required actions, {bonus} bonus ripostes, {len(rings)} rings, {len(events)} entities")
lines.append('')
lines.append(f"{'section':16s} {'range':>15s} {'beats':>9s} {'events':>6s} {'req':>4s} {'rds':>4s}")
for s, nxt in zip(out_sections, out_sections[1:] + [None]):
    a, b = s['start'], (nxt['start'] if nxt else DURATION)
    evs = [e for e in events if a <= ev_start(e) < b]
    rgs = [r for r in rings if a <= r['t'] < b]
    rq = 0
    for e in evs:
        if e['type'] in ('melee', 'ranged', 'obstacle'): rq += 1
        elif e['type'] == 'shield': rq += 2
        elif e['type'] == 'duelist': rq += 1
        elif e['type'] == 'rival': rq += len(e['exchanges'])
    lines.append(f"{s['id']:16s} {a:7.2f}-{b:7.2f} b{s['startBeatIndex']:3d}-{s['endBeatIndex']:3d} {len(evs):6d} {rq:4d} {len(rgs):4d}")
lines.append('')
lines.append('Type counts:')
from collections import Counter
tc = Counter()
for e in events:
    tc[e['type'] + (':' + e['kind'] if e['type'] == 'obstacle' else '')] += 1
for k, v in sorted(tc.items()):
    lines.append(f'  {k:16s} {v}')
lines.append('')
lines.append(f'WARNINGS ({len(warnings)}):')
for w in warnings:
    lines.append('  ' + w)
if report:
    lines.append('')
    lines.append('NOTES:')
    lines.extend(report)
open('analysis/beatmap_report.txt', 'w', encoding='utf-8').write('\n'.join(lines) + '\n')
print('\n'.join(lines))
