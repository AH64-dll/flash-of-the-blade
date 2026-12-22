import zipfile, os
for z,d in [('analysis/rpg_sound_pack.zip','analysis/oga_rpg'),('analysis/100-CC0-SFX.zip','analysis/oga_100')]:
    with zipfile.ZipFile(z) as f: f.extractall(d)
    print('##', z)
    for root,_,files in os.walk(d):
        for fn in sorted(files):
            print(os.path.relpath(os.path.join(root,fn),d))
