import re, glob, json

src = ''.join(open(f, encoding='utf-8').read() for f in glob.glob('src/*.ts'))
# collect literals appearing inside playSfx(...) calls (single line, up to 140 chars)
found = set()
for m in re.finditer(r'playSfx\((.{0,140})', src):
    seg = m.group(1).split(');')[0]
    for n in re.findall(r"'([a-z0-9_]+)'", seg):
        found.add(n)
# pick() arrays
for m in re.finditer(r"pick\(\[([^\]]+)\]\)", src):
    for n in re.findall(r"'([a-z0-9_]+)'", m.group(1)):
        found.add(n)
man = json.load(open('analysis/sfx_manifest.json'))
names = [k[:-4] for k in man]
print('used:', sorted(x for x in found if x in names))
print('unused in code:', sorted(n for n in names if n not in found))
