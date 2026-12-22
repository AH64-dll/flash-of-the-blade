"""Trim, layer and normalize sourced real SFX into public/sfx/*.wav.
All source sounds are CC0 (Freesound / Kenney / OpenGameArt) except the Mixkit-free? (none used here).
No sound is synthesized; ffmpeg only trims, fades, layers and normalizes.
"""
import subprocess, os, json, glob
os.makedirs('public/sfx', exist_ok=True)
FS = 'analysis/fs_raw'
KN = 'analysis/kenney'
OGA100 = 'analysis/oga_100'
RPGA = 'analysis/oga_rpg/RPG Sound Pack'

def run(args):
    r = subprocess.run(args, capture_output=True, text=True)
    if r.returncode != 0:
        print('FFMPEG ERROR', r.stderr[-800:])
        raise SystemExit(1)

def proc(src, dst, start=0.0, end=None, loud=-16.0, fade_in=0.004, fade_out=0.035, extra_filter=''):
    dur_args = ['-ss', str(start)] + (['-t', str(end - start)] if end is not None else [])
    length = end - start if end is not None else 1.0
    fi = min(fade_in, length * 0.2); fo = min(fade_out, length * 0.3)
    af = f"asetpts=PTS-STARTPTS,afade=t=in:st=0:d={fi:.3f}" + (f",afade=t=out:st={max(0,length-fo):.3f}:d={fo:.3f}" if end is not None else '')
    if extra_filter:
        af += ',' + extra_filter
    af += f",loudnorm=I={loud}:TP=-1.5:LRA=6"
    run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error'] + dur_args + ['-i', src, '-af', af, '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', f'public/sfx/{dst}.wav'])

def layer(parts, dst, loud=-15.0, length=None, fade_out=0.04):
    """parts: list of (file, start, duration, delay_ms, volume_db)"""
    inputs = []; flt = []
    for i, (f, s, d, delay, vol) in enumerate(parts):
        inputs += ['-ss', str(s), '-t', str(d), '-i', f]
        chain = f"[{i}:a]asetpts=PTS-STARTPTS,volume={vol}dB"
        if delay:
            ms = int(delay)
            chain += f",adelay={ms}|{ms}"
        flt.append(chain + f"[a{i}]")
    mix = ''.join(f"[a{i}]" for i in range(len(parts))) + f"amix=inputs={len(parts)}:normalize=0:duration=longest"
    if length:
        mix += f",atrim=0:{length},asetpts=PTS-STARTPTS"
    mix += f",afade=t=out:st={max(0,(length or 1.5)-fade_out):.3f}:d={fade_out},loudnorm=I={loud}:TP=-1.5:LRA=6[out]"
    flt.append(mix)
    run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error'] + inputs + ['-filter_complex', ';'.join(flt), '-map', '[out]', '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', f'public/sfx/{dst}.wav'])

jobs = {
 # sword slashes / air
 'slash_1': (f'{FS}/slash_1.mp3', 0.06, 0.42, -14.5, 'highpass=f=120'),
 'slash_2': (f'{FS}/slash_3.mp3', 0.00, 0.40, -14.5, 'highpass=f=100'),
 'slash_3': (f'{FS}/slash_4.mp3', 0.02, 0.39, -14.5, 'highpass=f=120'),
 'slash_heavy': (f'{FS}/slash_heavy.mp3', 0.28, 1.02, -14.0, 'highpass=f=80'),
 'blade_wave': (f'{FS}/blade_wave.mp3', 0.04, 0.36, -15.5, 'highpass=f=140'),
 'throw_1': (f'{FS}/throw_1.mp3', 0.17, 0.58, -15.5, 'highpass=f=120'),
 'throw_2': (f'{FS}/throw_2.mp3', 0.14, 0.64, -16.0, 'highpass=f=120'),
 'dagger_hit': (f'{FS}/dagger_hit.mp3', 0.28, 0.74, -14.5, ''),
 # steel
 'parry_1': (f'{FS}/parry_1.mp3', 0.00, 0.62, -13.5, 'highpass=f=140'),
 'parry_2': (f'{FS}/parry_2.mp3', 0.00, 0.78, -14.0, 'highpass=f=140'),
 'parry_3': (f'{FS}/parry_3.mp3', 0.00, 0.50, -14.0, 'highpass=f=150'),
 'parry_4': (f'{FS}/parry_4.mp3', 0.04, 0.58, -14.5, 'highpass=f=180'),
 'shield_hit': (f'{FS}/shield_guard.mp3', 0.00, 0.52, -14.5, 'highpass=f=100'),
 'armor_crash': (f'{FS}/scrap_crash.mp3', 0.00, 1.15, -15.5, 'highpass=f=120'),
 'unsheathe': (f'{KN}/kenney_rpg-audio/Audio/drawKnife2.ogg', 0.00, 0.45, -16.0, 'highpass=f=120'),
 # movement
 'jump_1': (f'{FS}/jump.mp3', 0.00, 0.31, -17.5, 'highpass=f=100'),
 'jump_2': (f'{KN}/kenney_rpg-audio/Audio/cloth3.ogg', 0.02, 0.34, -18.0, 'highpass=f=120'),
 'land_1': (f'{FS}/land.mp3', 0.00, 0.26, -17.5, ''),
 'land_2': (f'{KN}/kenney_impact-sounds/Audio/impactSoft_medium_000.ogg', 0.00, 0.22, -19.0, 'lowpass=f=1600'),
 'slide_1': (f'{FS}/slide.mp3', 0.04, 0.64, -16.5, 'highpass=f=120,volume=6dB'),
 'dodge_1': (f'{FS}/dodge.mp3', 0.00, 0.33, -17.0, 'highpass=f=120'),
 'dash_1': (f'{FS}/dash.mp3', 0.00, 0.19, -16.5, 'highpass=f=150'),
 'whoosh_1': (f'{FS}/whoosh_quick.mp3', 0.15, 0.42, -17.5, 'highpass=f=180'),
 # collectibles
 'coin_1': (f'{FS}/coin_1.mp3', 0.00, 0.17, -15.5, 'highpass=f=300'),
 'coin_2': (f'{FS}/coin_2.mp3', 0.00, 0.30, -15.5, 'highpass=f=300'),
 'chime_1': (f'{FS}/chime.mp3', 0.00, 1.05, -16.5, 'highpass=f=180'),
 'gem_1': (f'{FS}/gem.mp3', 0.00, 1.15, -15.5, 'highpass=f=180'),
 'item_get': (f'{FS}/item_get.mp3', 0.00, 1.10, -15.5, 'highpass=f=160'),
 # hurt
 'hurt_1': (f'{FS}/hurt_1.mp3', 0.00, 0.38, -14.5, 'highpass=f=100'),
 'hurt_2': (f'{FS}/hurt_2.mp3', 0.00, 0.42, -13.5, 'highpass=f=100'),
 'hurt_3': (f'{FS}/player_hurt_3.mp3', 0.04, 0.46, -14.5, 'highpass=f=100'),
 # UI
 'ui_click': (f'{KN}/kenney_interface-sounds/Audio/click_001.ogg', 0.00, None, -19.0, 'highpass=f=200'),
 'ui_back': (f'{KN}/kenney_interface-sounds/Audio/back_001.ogg', 0.00, None, -19.0, 'highpass=f=200'),
 'ui_confirm': (f'{KN}/kenney_interface-sounds/Audio/confirmation_001.ogg', 0.00, None, -18.0, 'highpass=f=160'),
 'ui_tick': (f'{KN}/kenney_interface-sounds/Audio/select_001.ogg', 0.00, None, -19.0, 'highpass=f=300'),
 'ui_pluck': (f'{KN}/kenney_rpg-audio/Audio/handleCoins2.ogg', 0.00, None, -19.0, 'highpass=f=200'),
}
for dst, (src, start, end, loud, extra) in jobs.items():
    if end is None:
        proc(src, dst, start=start, end=None, loud=loud, extra_filter=extra)
    else:
        proc(src, dst, start=start, end=end, loud=loud, extra_filter=extra)

# Layered real-SFX composites
layer([(f'{KN}/kenney_rpg-audio/Audio/knifeSlice.ogg', 0, 0.34, 0, -2), (f'{KN}/kenney_impact-sounds/Audio/impactPunch_heavy_000.ogg', 0, 0.28, 0, -5)], 'enemy_hit_1', loud=-14.5, length=0.34)
layer([(f'{KN}/kenney_rpg-audio/Audio/knifeSlice2.ogg', 0, 0.34, 0, -2), (f'{KN}/kenney_impact-sounds/Audio/impactPunch_heavy_001.ogg', 0, 0.26, 0, -5)], 'enemy_hit_2', loud=-14.5, length=0.34)
layer([(f'{KN}/kenney_rpg-audio/Audio/knifeSlice2.ogg', 0, 0.42, 0, -2), (f'{RPGA}/inventory/chainmail2.wav', 0, 0.42, 0, -7), (f'{KN}/kenney_impact-sounds/Audio/impactSoft_heavy_000.ogg', 0, 0.32, 0, -6)], 'enemy_die', loud=-15.0, length=0.46)
layer([(f'{FS}/glass_break.mp3', 0.28, 0.85, 0, -1), (f'{FS}/metal_clang.mp3', 0.14, 0.70, 0, -2), (f'{FS}/parry_4.mp3', 0.05, 0.52, 0, -5), (f'{KN}/kenney_impact-sounds/Audio/impactPunch_heavy_000.ogg', 0, 0.25, 0, -6)], 'shield_break', loud=-14.0, length=0.82, fade_out=0.12)
layer([(f'{OGA100}/gong_01.ogg', 0.0, 1.42, 0, -2), (f'{FS}/player_hurt_3.mp3', 0.04, 0.46, 40, -5), (f'{KN}/kenney_impact-sounds/Audio/impactSoft_heavy_000.ogg', 0, 0.35, 60, -7)], 'death', loud=-14.5, length=1.55, fade_out=0.35)
layer([(f'{FS}/success.mp3', 0.55, 2.6, 0, 0), (f'{KN}/kenney_rpg-audio/Audio/drawKnife2.ogg', 0, 0.45, 0, -10)], 'victory', loud=-15.5, length=2.6, fade_out=0.25)

# report
out = {}
for f in sorted(glob.glob('public/sfx/*.wav')):
    r = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration,size', '-of', 'csv=p=0', f], capture_output=True, text=True)
    dur, size = r.stdout.strip().split(',')[:2]
    out[os.path.basename(f)] = {'duration': round(float(dur), 3), 'bytes': int(size)}
json.dump(out, open('analysis/sfx_manifest.json', 'w'), indent=1)
print(json.dumps(out, indent=1))
