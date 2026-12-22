import re, requests, os, json
css = open('analysis/fonts.css', encoding='utf-8').read()
blocks = re.findall(r'/\* (latin) \*/\s*@font-face\s*\{(.*?)\}', css, re.S)
out_css = []
meta = []
for lang, body in blocks:
    fam = re.search(r"font-family: '([^']+)'", body).group(1)
    style = re.search(r'font-style: (\w+)', body).group(1)
    weight = re.search(r'font-weight: (\d+)', body).group(1)
    url = re.search(r'url\((https://[^)]+)\)', body).group(1)
    fname = f"{fam.replace(' ', '')}-{weight}{'i' if style == 'italic' else ''}.woff2"
    path = f"public/fonts/{fname}"
    if not os.path.exists(path):
        r = requests.get(url, timeout=30)
        open(path, 'wb').write(r.content)
    out_css.append(f"@font-face{{font-family:'{fam}';font-style:{style};font-weight:{weight};font-display:swap;src:url('./fonts/{fname}') format('woff2');}}")
    meta.append({'family': fam, 'style': style, 'weight': weight, 'file': fname, 'bytes': os.path.getsize(path)})
open('src/fonts.css', 'w', encoding='utf-8').write('\n'.join(out_css) + '\n')
print('\n'.join(out_css))
print(json.dumps(meta, indent=1))
