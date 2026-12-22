import asyncio, json, os, sys, time
from playwright.async_api import async_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4173/'
OUT = 'analysis/shots/flow'
os.makedirs(OUT, exist_ok=True)
BOT = open('scripts/bot.js', encoding='utf-8').read()

async def state(page):
    return await page.evaluate("""() => { const f = window.__fotb; const g = f.game; return {
        phase: f.phase, ctx: f.audio.ctx?.state, gt: f.audio.gameTime(), now: g.now, hp: g.stats.hp, score: g.stats.score,
        combo: g.stats.combo, judged: g.stats.judged, miss: g.stats.miss, perf: g.stats.perfect }; }""")

async def main():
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
        print('loaded; fonts:', await page.evaluate("() => [document.fonts.check('700 20px \"Cinzel Decorative\"'), document.fonts.check('italic 500 18px \"Cormorant Garamond\"'), document.fonts.check('700 20px \"Barlow Condensed\"')]"))

        # --- Pause / drift test
        await page.click('#btn-start')
        await page.wait_for_timeout(1200)
        await page.keyboard.press('KeyP')
        await page.wait_for_timeout(350)
        s1 = await state(page)
        await page.wait_for_timeout(1500)
        s2 = await state(page)
        print('paused:', s1['phase'], s1['ctx'], 'frozen gt:', round(s1['gt'], 4), '->', round(s2['gt'], 4), 'delta', round(s2['gt'] - s1['gt'], 5))
        await page.screenshot(path=f'{OUT}/01_pause.png')
        # sliders in pause
        await page.evaluate("""() => { const inp = document.querySelector('#screen-pause input[data-setting="music"]'); inp.value = '55'; inp.dispatchEvent(new Event('input', { bubbles: true })); }""")
        await page.keyboard.press('Escape')
        await page.wait_for_timeout(700)
        s3 = await state(page)
        print('resumed:', s3['phase'], s3['ctx'], 'gt:', round(s3['gt'], 3), 'expected ~', round(s2['gt'] + 0.7, 3), 'drift:', round(s3['gt'] - s2['gt'] - 0.7, 3))
        sync = await page.evaluate("""() => ({ titleMusic: document.querySelector('#screen-title input[data-setting=music]').value, pauseMusic: document.querySelector('#screen-pause input[data-setting=music]').value, disp: [...document.querySelectorAll('[data-display=music]')].map(e => e.textContent), saved: JSON.parse(localStorage.getItem('fotb-forged-in-ember-settings-v1')) })""")
        print('settings sync:', sync)
        # set offset test
        await page.keyboard.press('KeyP')
        await page.wait_for_timeout(200)
        await page.evaluate("""() => { const inp = document.querySelector('#screen-pause input[data-setting="offset"]'); inp.value = '40'; inp.dispatchEvent(new Event('input', { bubbles: true })); }""")
        off = await page.evaluate("""() => ({ disp: [...document.querySelectorAll('[data-display=offset]')].map(e => e.textContent), engine: window.__fotb.audio.getOffsetSec(), gt: window.__fotb.audio.gameTime(), now: window.__fotb.game.now })""")
        print('offset:', off)
        # reset offset to 0 and resume
        await page.evaluate("""() => { const inp = document.querySelector('#screen-pause input[data-setting="offset"]'); inp.value = '0'; inp.dispatchEvent(new Event('input', { bubbles: true })); }""")
        await page.click('#btn-resume')
        await page.wait_for_timeout(300)
        print('after resume btn:', (await state(page))['phase'])

        # --- Death flow
        await page.keyboard.press('KeyR')
        await page.wait_for_timeout(700)
        await page.evaluate("""() => { const g = window.__fotb.game; g.applyDamage(g.now + 5, 'test'); g.applyDamage(g.now + 7, 'test'); }""")
        await page.wait_for_timeout(200)
        await page.evaluate("""() => { const g = window.__fotb.game; g.applyDamage(g.now + 9, 'test'); g.applyDamage(g.now + 11, 'test'); }""")
        await page.wait_for_timeout(600)
        ds = await state(page)
        dtext = await page.evaluate("""() => ({ visible: !document.getElementById('screen-death').classList.contains('hidden'), progress: document.getElementById('death-progress').textContent, section: document.getElementById('death-section').textContent, score: document.getElementById('death-score').textContent, combo: document.getElementById('death-combo').textContent })""")
        print('death:', ds['phase'], ds['hp'], dtext)
        await page.screenshot(path=f'{OUT}/02_death.png')
        # press R to retry
        await page.keyboard.press('KeyR')
        await page.wait_for_timeout(900)
        rs = await state(page)
        print('after R retry:', rs['phase'], 'hp', rs['hp'], 'score', rs['score'], 'gt', round(rs['gt'], 2), 'death screen hidden:', await page.evaluate("() => document.getElementById('screen-death').classList.contains('hidden')"))

        # --- Results flow (jump near the end with invulnerability so UI can be checked)
        await page.wait_for_timeout(300)
        await page.evaluate("""() => {
            const f = window.__fotb; const g = f.game;
            g.applyDamage = function() { return false; };
            // silence skip-induced failures so the synthetic result sheet is clean
            g.resolveSlotMiss = function(slot) { slot.status = slot.bonus ? 'expired' : 'miss'; };
            g.resolveObstacles = function() {};
            Object.assign(g.stats, { score: 148320, maxCombo: 87, hp: 3, hpLost: 1, perfect: 161, good: 19, miss: 4, judged: 184,
                requiredTotal: 184, ripostePerfect: 21, riposteGood: 3, rings: 236, combo: 12 });
            const a = f.audio;
            a.startCtx -= ((g.duration - 1.45) - a.gameTime());
        }""")
        await page.wait_for_timeout(2700)
        vs = await state(page)
        rtext = await page.evaluate("""() => ({ visible: !document.getElementById('screen-results').classList.contains('hidden'), rank: document.getElementById('res-rank').textContent, title: document.getElementById('res-rank-title').textContent, score: document.getElementById('res-score').textContent, acc: document.getElementById('res-acc').textContent, combo: document.getElementById('res-combo').textContent, hp: document.getElementById('res-hp').textContent, rip: document.getElementById('res-riposte').textContent, rings: document.getElementById('res-rings').textContent, p: document.getElementById('res-perfect').textContent, g: document.getElementById('res-good').textContent, m: document.getElementById('res-miss').textContent })""")
        print('victory:', vs['phase'], rtext)
        await page.wait_for_timeout(500)
        await page.screenshot(path=f'{OUT}/03_results.png')
        # click Replay
        await page.click('#btn-replay')
        await page.wait_for_timeout(800)
        print('after Replay:', await state(page))
        # pause -> title
        await page.keyboard.press('KeyP')
        await page.wait_for_timeout(250)
        await page.click('#btn-pause-title')
        await page.wait_for_timeout(450)
        ts = await page.evaluate("""() => ({ phase: window.__fotb.phase, titleVisible: !document.getElementById('screen-title').classList.contains('hidden'), best: document.getElementById('title-best').textContent })""")
        print('title:', ts)
        await page.screenshot(path=f'{OUT}/04_title_after.png')
        print('--- logs ---')
        for l in logs[:30]: print(l)
        await browser.close()

asyncio.run(main())
