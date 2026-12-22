import glob, os, librosa, numpy as np, warnings
warnings.filterwarnings('ignore')
rows=[]
for f in sorted(glob.glob('analysis/fs_raw/*.mp3')):
    y,sr=librosa.load(f,sr=None,mono=True)
    dur=len(y)/sr
    peak=20*np.log10(np.max(np.abs(y))+1e-9); rms=20*np.log10(np.sqrt(np.mean(y**2))+1e-9)
    # onset-ish: find first frame above 10% of peak
    ab=np.abs(y); thr=ab.max()*0.1; nz=np.where(ab>thr)[0]
    first=nz[0]/sr if len(nz) else 0; last=nz[-1]/sr if len(nz) else dur
    # tail: last 50ms rms
    rows.append((os.path.basename(f)[:-4], dur, first, last, peak, rms, sr))
print(f"{'name':18s} {'dur':>5s} {'first':>5s} {'last':>5s} {'peakdB':>6s} {'rmsdB':>6s} {'sr':>6s}")
for r in rows:
    print(f"{r[0]:18s} {r[1]:5.2f} {r[2]:5.2f} {r[3]:5.2f} {r[4]:6.1f} {r[5]:6.1f} {r[6]:6d}")
# Kenney specific files
print('\nKenney:')
for f in ['analysis/kenney/kenney_rpg-audio/Audio/knifeSlice.ogg','analysis/kenney/kenney_rpg-audio/Audio/knifeSlice2.ogg','analysis/oga_rpg/RPG Sound Pack/inventory/chainmail1.ogg','analysis/oga_rpg/RPG Sound Pack/inventory/chainmail2.ogg','analysis/kenney/kenney_rpg-audio/Audio/cloth1.ogg','analysis/kenney/kenney_rpg-audio/Audio/cloth2.ogg','analysis/kenney/kenney_rpg-audio/Audio/metalPot2.ogg','analysis/kenney/kenney_rpg-audio/Audio/drawKnife2.ogg','analysis/kenney/kenney_rpg-audio/Audio/handleCoins.ogg','analysis/kenney/kenney_impact-sounds/Audio/impactPunch_heavy_000.ogg','analysis/kenney/kenney_impact-sounds/Audio/impactPunch_heavy_001.ogg','analysis/kenney/kenney_impact-sounds/Audio/impactSoft_heavy_000.ogg','analysis/kenney/kenney_impact-sounds/Audio/impactMetal_heavy_000.ogg','analysis/kenney/kenney_impact-sounds/Audio/impactMetal_light_000.ogg','analysis/kenney/kenney_impact-sounds/Audio/impactPlate_heavy_000.ogg','analysis/kenney/kenney_impact-sounds/Audio/impactGlass_heavy_000.ogg','analysis/kenney/kenney_impact-sounds/Audio/impactBell_heavy_000.ogg','analysis/kenney/kenney_impact-sounds/Audio/impactGeneric_light_000.ogg','analysis/kenney/kenney_impact-sounds/Audio/footstep_concrete_000.ogg','analysis/kenney/kenney_interface-sounds/Audio/click_001.ogg','analysis/kenney/kenney_interface-sounds/Audio/click_002.ogg','analysis/kenney/kenney_interface-sounds/Audio/confirmation_001.ogg','analysis/kenney/kenney_interface-sounds/Audio/back_001.ogg','analysis/kenney/kenney_interface-sounds/Audio/select_001.ogg','analysis/kenney/kenney_interface-sounds/Audio/pluck_001.ogg']:
    y,sr=librosa.load(f,sr=None,mono=True); dur=len(y)/sr
    peak=20*np.log10(np.max(np.abs(y))+1e-9); rms=20*np.log10(np.sqrt(np.mean(y**2))+1e-9)
    print(f"{os.path.basename(f):28s} {dur:5.2f}s peak {peak:5.1f} rms {rms:5.1f}")
# jingles durations
print('\nJingles:')
for f in sorted(glob.glob('analysis/kenney/kenney_music-jingles/Audio/Steel jingles/*.ogg')+glob.glob('analysis/kenney/kenney_music-jingles/Audio/Hit jingles/*.ogg')+glob.glob('analysis/kenney/kenney_music-jingles/Audio/Pizzicato jingles/*.ogg')):
    y,sr=librosa.load(f,sr=None,mono=True); dur=len(y)/sr
    print(os.path.relpath(f,'analysis/kenney/kenney_music-jingles/Audio'), f'{dur:.2f}', end=' | ')
print()


