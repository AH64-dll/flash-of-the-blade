import glob, os, subprocess, json
def dur(f):
    r = subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','default=nw=1:nk=1',f], capture_output=True, text=True)
    try: return float(r.stdout.strip().splitlines()[0])
    except: return -1
for f in sorted(glob.glob('analysis/kenney/kenney_rpg-audio/Audio/*.ogg')):
    if any(k in f for k in ['knifeSlice','cloth','drawKnife','metal','chain','swing','chop','footstep','handleCoins']):
        print(os.path.basename(f), round(dur(f),2))
for f in sorted(glob.glob('analysis/kenney/kenney_impact-sounds/Audio/*.ogg')):
    if any(k in f for k in ['impactPunch_heavy_000','impactPunch_heavy_001','impactSoft_heavy_000','impactMetal_heavy_000','impactMetal_light_000','impactPlate_heavy_000','impactGlass_heavy_000','impactBell_heavy_000','impactGeneric_light_000','footstep_concrete_000']):
        print(os.path.basename(f), round(dur(f),2))
for f in ['analysis/kenney/kenney_interface-sounds/Audio/click_001.ogg','analysis/kenney/kenney_interface-sounds/Audio/click_002.ogg','analysis/kenney/kenney_interface-sounds/Audio/confirmation_001.ogg','analysis/kenney/kenney_interface-sounds/Audio/back_001.ogg','analysis/kenney/kenney_interface-sounds/Audio/select_001.ogg','analysis/kenney/kenney_interface-sounds/Audio/pluck_001.ogg','analysis/oga_100/gong_01.ogg','analysis/oga_100/bell_01.ogg','analysis/oga_100/metal_01.ogg','analysis/oga_100/metal_05.ogg','analysis/oga_100/hit_01.ogg','analysis/oga_100/hit_03.ogg']:
    print(os.path.basename(f), round(dur(f),2))
for f in sorted(glob.glob('analysis/kenney/kenney_music-jingles/Audio/Steel jingles/*.ogg'))[:17]:
    print(os.path.basename(f), round(dur(f),2))
