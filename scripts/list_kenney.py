import zipfile, glob, os
for z in glob.glob('analysis/kenney/*.zip'):
    d='analysis/kenney/'+os.path.basename(z)[:-4]
    with zipfile.ZipFile(z) as f: f.extractall(d)
    names=[]
    for root,_,files in os.walk(d):
        for fn in files:
            if fn.lower().endswith(('.ogg','.wav','.mp3')): names.append(os.path.relpath(os.path.join(root,fn),d))
    print('\n##', os.path.basename(z), len(names))
    print('\n'.join(sorted(names)))
