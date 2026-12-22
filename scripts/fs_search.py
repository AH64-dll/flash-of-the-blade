import re, sys, urllib.parse, requests, html, json, os
from bs4 import BeautifulSoup
UA = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125 Safari/537.36'}

def search(q, n=10, extra=''):
    url = 'https://freesound.org/search/?q=' + urllib.parse.quote_plus(q) + '&f=' + urllib.parse.quote('license:"Creative Commons 0"') + extra
    r = requests.get(url, headers=UA, timeout=30)
    soup = BeautifulSoup(r.text, 'html.parser')
    out = []
    for el in soup.select('.bw-search__result .bw-player'):
        out.append({'id': el.get('data-sound-id'), 'user': el.get('data-username'), 'title': el.get('data-title'), 'dur': float(el.get('data-duration') or 0), 'mp3': el.get('data-mp3'), 'dl': int(el.get('data-num-downloads') or 0)})
    return out[:n]

if __name__ == '__main__':
    queries = sys.argv[1:]
    res = {}
    for q in queries:
        try:
            items = search(q)
        except Exception as e:
            items = [{'error': str(e)}]
        res[q] = items
        print(f'## {q}')
        for it in items:
            if 'error' in it: print(it); continue
            print(f"  {it['id']:>7} | {it['dur']:5.2f}s | dl {it['dl']:>6} | {it['user']} | {it['title']}")
    json.dump(res, open('analysis/fs_search_results.json', 'w'), indent=1)
