import asyncio, json, os, sys, time
from playwright.async_api import async_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4173/'
OUT = 'analysis/shots/qa'
os.makedirs(OUT, exist_ok=True)
BOT = open('scripts/bot.js', encoding='utf-8').read()

async def main():
    results = {}
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe', headless=True,
                                          args=['--autoplay-policy=no-user-gesture-required', '--disable-gpu', '--hide-scrollbars'])
        ctx = await browser.new_context(viewport={'width': 1440, 'height': 810}, device_scale_factor=1)
        page = await ctx.new_page()
        logs = []
        page.on('console', lambda m: logs.append(f'[{m.type}] {m.text}'))
        page.on('pageerror', lambda e: logs.append(f'[pageerror] {e}'))
        await page.goto(URL, wait_until='domcontentloaded')
        await page.wait_for_selector('#screen-title:not(.hidden)', timeout=60000)
        await page.wait_for_timeout(600)

        # 1) loading screen styling preview
        await page.evaluate("""() => {
            document.getElementById('screen-title').classList.add('hidden');
            document.getElementById('screen-loading').classList.remove('hidden');
            document.getElementById('loading-fill').style.width = '64%';
            document.getElementById('loading-pct').textContent = '64%';
            document.getElementById('loading-status').textContent = 'Forging blades & embers (26/42)…';
            document.getElementById('loading-bar').setAttribute('aria-valuenow', '64');
        }""")
        await page.wait_for_timeout(450)
        await page.screenshot(path=f'{OUT}/loading.png')
        await page.evaluate("""() => {
            document.getElementById('screen-loading').classList.add('hidden');
            document.getElementById('screen-title').classList.remove('hidden');
        }""")
        results['loading_shot'] = True

        # 2) real keyboard checks: Start via Enter, then Space jump, J slash, P pause, Esc resume
        await page.keyboard.press('Enter')
        await page.wait_for_timeout(600)
        st0 = await page.evaluate("() => ({ phase: window.__fotb.phase, gt: window.__fotb.game.now })")
        await page.keyboard.press('Space')
        await page.wait_for_timeout(120)
        st1 = await page.evaluate("() => { const p = window.__fotb.game.player; return { jumpStart: p.jumpStart, jumping: p.jumping, grounded: p.grounded }; }")
        await page.keyboard.press('KeyJ')
        await page.wait_for_timeout(90)
        st2 = await page.evaluate("() => { const p = window.__fotb.game.player; return { slashStart: p.slashStart, dir: p.slashDir }; }")
        await page.screenshot(path=f'{OUT}/keyboard_jump_slash.png')
        print('enter-start:', st0['phase'], 'jump:', round(st1['jumpStart'], 2), st1['jumping'], 'slash:', round(st2['slashStart'], 2))
        results['keyboard'] = st0['phase'] == 'playing' and st1['jumping'] and st2['slashStart'] > 0

        # 3) pause with P, drift, resume with Esc; calibrate check
        await page.keyboard.press('KeyP')
        await page.wait_for_timeout(300)
        a = await page.evaluate("() => ({ phase: window.__fotb.phase, gt: window.__fotb.audio.gameTime(), ctx: window.__fotb.audio.ctx.state })")
        await page.wait_for_timeout(900)
        b = await page.evaluate("() => ({ gt: window.__fotb.audio.gameTime() })")
        await page.keyboard.press('Escape')
        await page.wait_for_timeout(420)
        c = await page.evaluate("() => ({ phase: window.__fotb.phase, gt: window.__fotb.audio.gameTime(), ctx: window.__fotb.audio.ctx.state })")
        print('pause:', a['phase'], a['ctx'], 'drift while paused:', round(b['gt'] - a['gt'], 6), 'after resume:', c['phase'], c['ctx'], 'advanced:', round(c['gt'] - b['gt'], 3))
        results['pause'] = a['phase'] == 'paused' and abs(b['gt'] - a['gt']) < 1e-6 and c['phase'] == 'playing' and 0.25 < (c['gt'] - b['gt']) < 0.65

        # 4) classic death via real in-game damage + R retry
        await page.evaluate("""() => { const g = window.__fotb.game; const n = g.now; [5, 7, 9, 11].forEach(d => g.applyDamage(n + d, 'qa')); }""")
        await page.wait_for_timeout(650)
        d = await page.evaluate("""() => ({ phase: window.__fotb.phase, visible: !document.getElementById('screen-death').classList.contains('hidden'), pct: document.getElementById('death-progress').textContent, sec: document.getElementById('death-section').textContent })""")
        print('death:', d)
        results['death'] = d['phase'] == 'dead' and d['visible']
        await page.keyboard.press('KeyR')
        await page.wait_for_timeout(700)
        e = await page.evaluate("() => ({ phase: window.__fotb.phase, hp: window.__fotb.game.stats.hp, score: window.__fotb.game.stats.score, gt: window.__fotb.game.now })")
        print('retry:', e)
        results['retry'] = e['phase'] == 'playing' and e['hp'] == 4 and e['score'] == 0 and e['gt'] < 2.0

        # 5) viewport scaling checks
        for (w, h, name) in [(1024, 768, 'vp_1024'), (1920, 1080, 'vp_1920'), (1280, 720, 'vp_1280')]:
            await page.set_viewport_size({'width': w, 'height': h})
            await page.wait_for_timeout(350)
            box = await page.evaluate("""() => { const r = document.getElementById('stage').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, vw: innerWidth, vh: innerHeight, cw: document.getElementById('game').width, ch: document.getElementById('game').height }; }""")
            inside = box['x'] >= -1 and box['y'] >= -1 and box['x'] + box['w'] <= box['vw'] + 1 and box['y'] + box['h'] <= box['vh'] + 1
            print(name, 'stage box', {k: round(v, 1) for k, v in box.items()}, 'inside:', inside)
            await page.screenshot(path=f'{OUT}/{name}.png')
            results[name] = inside
        await page.set_viewport_size({'width': 1440, 'height': 810})

        # 6) tools: offset slider + volume persisted check
        await page.keyboard.press('KeyP')
        await page.wait_for_timeout(250)
        await page.evaluate("""() => { const inp = document.querySelector('#screen-pause input[data-setting=offset]'); inp.value = '-35'; inp.dispatchEvent(new Event('input', { bubbles: true })); const m = document.querySelector('#screen-pause input[data-setting=sfx]'); m.value = '70'; m.dispatchEvent(new Event('input', { bubbles: true })); }""")
        cfg = await page.evaluate("""() => ({ off: window.__fotb.audio.getOffsetSec(), disp: [...document.querySelectorAll('[data-display=offset]')].map(e => e.textContent), saved: JSON.parse(localStorage.getItem('fotb-forged-in-ember-settings-v1')) })""")
        print('calibration:', cfg)
        results['calibration'] = abs(cfg['off'] + 0.035) < 1e-6 and cfg['disp'][0] == '−35 ms' and cfg['saved']['offset'] == -35
        await page.evaluate("""() => { for (const inp of document.querySelectorAll('input[data-setting]')) { const dv = {music: 80, sfx: 85, offset: 0}[inp.dataset.setting]; inp.value = String(dv); inp.dispatchEvent(new Event('input', { bubbles: true })); } }""")
        await page.click('#btn-resume')
        await page.wait_for_timeout(200)

        # 7) victory flow via near-end jump with masked skip failures
        await page.evaluate("""() => {
            const f = window.__fotb; const g = f.game;
            g.applyDamage = function() { return false; };
            g.resolveSlotMiss = function(slot) { slot.status = slot.bonus ? 'expired' : 'miss'; };
            g.resolveObstacles = function() {};
            Object.assign(g.stats, { score: 148320, maxCombo: 87, hp: 3, hpLost: 1, perfect: 161, good: 19, miss: 4, judged: 184,
                requiredTotal: 184, ripostePerfect: 21, riposteGood: 3, rings: 236, combo: 12 });
            const a = f.audio; a.startCtx -= ((g.duration - 1.4) - a.gameTime());
        }""")
        await page.wait_for_timeout(2600)
        r = await page.evaluate("""() => ({ phase: window.__fotb.phase, visible: !document.getElementById('screen-results').classList.contains('hidden'), rank: document.getElementById('res-rank').textContent, hp: document.getElementById('res-hp').textContent, acc: document.getElementById('res-acc').textContent, p: document.getElementById('res-perfect').textContent, g: document.getElementById('res-good').textContent, m: document.getElementById('res-miss').textContent })""")
        print('victory:', r)
        results['victory'] = r['phase'] == 'victory' and r['visible'] and r['rank'] == 'S'
        await page.keyboard.press('KeyR')
        await page.wait_for_timeout(600)
        rr = await page.evaluate("() => ({ phase: window.__fotb.phase, gt: window.__fotb.game.now, hp: window.__fotb.game.stats.hp })")
        print('replay R:', rr)
        results['replay'] = rr['phase'] == 'playing' and rr['hp'] == 4
        await page.keyboard.press('KeyP')
        await page.wait_for_timeout(250)
        await page.click('#btn-pause-title')
        await page.wait_for_timeout(400)
        tt = await page.evaluate("() => ({ phase: window.__fotb.phase, title: !document.getElementById('screen-title').classList.contains('hidden'), best: document.getElementById('title-best').textContent })")
        print('title return:', tt)
        results['title_return'] = tt['phase'] == 'title' and tt['title']
        print('CONSOLE LOG COUNT:', len(logs))
        for l in logs[:20]: print(l)
        print('RESULTS:', json.dumps(results, indent=1))
        await browser.close()

asyncio.run(main())
