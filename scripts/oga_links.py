import re, html, sys
s = open(sys.argv[1], encoding='utf-8', errors='ignore').read()
links = sorted(set(html.unescape(x) for x in re.findall(r'https://opengameart\.org/sites/default/files/[^"\s<>]+', s)))
for x in links:
    if any(k in x.lower() for k in ['.zip', '.wav', '.ogg', '.mp3', '.rar', '.7z', '.flac']) and 'preview' not in x.lower() and '/styles/' not in x.lower():
        print(x)
lic = re.findall(r'CC0|CC-BY-SA[^<]{0,10}|CC-BY[^<]{0,10}|OGA-BY[^<]{0,10}', s)
print('licenses:', sorted(set(lic))[:10])
