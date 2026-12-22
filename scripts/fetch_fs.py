import re, os, sys, json, requests, html
UA = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125 Safari/537.36'}
items = [
('slash_1','Nomagician',840716),('slash_2','Nomagician',840717),('slash_3','Wenpire',574820),('slash_4','Assetsmith',876166),
('slash_heavy','julianmateo_',522701),('slash_alt','el_boss',625658),('blade_wave','greyfeather',724716),
('throw_1','kylepyke',196563),('throw_2','Gingie',181679),('dagger_hit','NeoSpica',504618),('knife_wood','HonorHunter',271663),
('parry_1','JohnBuhr',326868),('parry_2','Christopherderp',364530),('parry_3','Bird_man',275159),('parry_4','AardsReal',842171),
('metal_clang','jasonLON',125404),('shield_guard','nekoninja',370203),('metal_hit','newagesoup',337874),
('shield_break_glass','LukaCafuka',758207),('glass_break','unfa',221528),('scrap_crash','SamsterBirdies',587443),
('jump','DeltaCode',680303),('jump_grunt','arther1974',808213),('land','KieranKeegan',422754),('slide','Joao_Janz',504383),
('dodge','colorsCrimsonTears',641893),('dash','Kastenfrosch',521999),('whoosh_quick','florianreichelt',683101),
('coin_1','Assetsmith',876168),('coin_2','Davidsraba',347174),('chime','gh0stfounder',853090),('gem','Qvantor',878614),
('item_get','Qvantor',878616),('sparkle','Qvantor',880771),
('hurt_1','mrickey13',515623),('hurt_2','mrickey13',515624),('player_hurt_3','RedSwan_Studios',678594),
('dying_grunts','SnowFightStudios',643671),('success','el_boss',677858),('tada','Qvantor',878609),
('fire_whoosh','hnhnh',244926),('sword_drawn','C-V',592023),
]
os.makedirs('analysis/fs_raw', exist_ok=True)
meta = {}
for key,user,sid in items:
    try:
        page_url = f'https://freesound.org/people/{user}/sounds/{sid}/'
        r = requests.get(page_url, headers=UA, timeout=30)
        s = r.text
        m = re.search(r'https://cdn\.freesound\.org/previews/\d+/%d_\d+-hq\.mp3' % sid, s)
        lic = 'Creative Commons 0' in s
        title = re.search(r'<title>Freesound - (.*?) by ', s)
        if not m:
            print('NO URL', key, sid); continue
        url = m.group(0)
        out = f'analysis/fs_raw/{key}.mp3'
        if not os.path.exists(out):
            rr = requests.get(url, headers=UA, timeout=60)
            open(out,'wb').write(rr.content)
        meta[key] = {'id': sid, 'user': user, 'page': page_url, 'preview': url, 'cc0': lic, 'title': html.unescape(title.group(1)) if title else '', 'bytes': os.path.getsize(out)}
        print(key, sid, 'cc0=', lic, 'bytes=', os.path.getsize(out), meta[key]['title'])
    except Exception as e:
        print('ERR', key, sid, e)
json.dump(meta, open('analysis/fs_raw/meta.json','w'), indent=1)
