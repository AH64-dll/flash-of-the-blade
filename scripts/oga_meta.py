import re
for f in ['analysis/oga_100.html', 'analysis/oga_rpg.html']:
    s = open(f, encoding='utf-8', errors='ignore').read()
    t = re.search(r'<title>(.*?)</title>', s)
    print(f, '->', t.group(1) if t else None)
    a = re.findall(r'href="(https://opengameart.org/users/[^"]+|/users/[^"]+)"', s)[:8]
    print('   users', sorted(set(a))[:8])
    l = re.findall(r'CC0|CC-BY[^<"]{0,6}', s)[:6]
    print('   lic', l)
    for m in re.finditer(r'<meta property="og:(title|description|url)" content="([^"]*)"', s):
        print('   ', m.group(1), ':', m.group(2)[:140])
