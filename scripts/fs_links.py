import re, sys
s = open(sys.argv[1], encoding='utf-8', errors='ignore').read()
print('size', len(s))
for pat in [r'https://cdn\.freesound\.org/previews/[^"\']+', r'Creative Commons[^<]{0,80}', r'CC0[^<]{0,30}', r'<title>[^<]+']:
    vals = list(dict.fromkeys(re.findall(pat, s)))
    print(pat, vals[:6])
