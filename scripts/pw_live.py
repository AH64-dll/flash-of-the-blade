import asyncio, json, os, sys, time
from playwright.async_api import async_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'https://ah64-dll.github.io/flash-of-the-blade/'
OUT = 'analysis/shots/live'
os.makedirs(OUT, exist_ok=True)
BOT = open('scripts/bot.js', encoding='utf-8').read()

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe', headless=True,
                                          args=['--autoplay-policy=no-user-gesture-required', '--disable-gpu', '--hide-scrollbars'])
        ctx = await browser.new_context(viewport={'width': 1440, 'height': 810}, device_scale_factor=1)
        page = await ctx.new_page()
        logs = []
        fails = []
        page.on('console', lambda m: logs.append(f'[{m.type}] {m.text}'))
        page.on('pageerror', lambda e: logs.append(f'[pageerror] {e}'))
        page.on('requestfailed', lambda r: fails.append(f'{r.url} :: {r.failure}'))
        t0 = time.time()
        resp = await page.goto(URL, wait_until='domcontentloaded', timeout=60000)
        print('status', resp.status if resp else None, 'url', page.url)
        await page.wait_for_selector('#screen-title:not(.hidden)', timeout=90000)
        print('title ready in', round(time.time() - t0, 2), 's')
        await page.wait_for_timeout(900)
        await page.screenshot(path=f'{OUT}/live_title.png')
        info = await page.evaluate("""() => { const f = window.__fotb; return { phase: f.phase, music: f.audio.musicBuffer?.duration, sfx: f.audio.sfxBuffers.size,
            events: f.map.events.length, rings: f.map.rings.length, sections: f.map.sections.length,
            req: f.map.meta.requiredActions, fonts: [document.fonts.check('700 20px \"Cinzel Decorative\"'), document.fonts.check('italic 500 18px \"Cormorant Garamond\"'), document.fonts.check('700 20px \"Barlow Condensed\"')] }; }""")
        print('info', info)
        await page.click('#btn-start')
        await page.wait_for_timeout(400)
        await page.evaluate(BOT)
        await page.wait_for_timeout(3200)
        await page.screenshot(path=f'{OUT}/live_gameplay.png')
        st = await page.evaluate("""() => { const f = window.__fotb; const g = f.game; return { phase: f.phase, ctx: f.audio.ctx.state, t: g.now, hp: g.stats.hp, score: g.stats.score, perf: g.stats.perfect, miss: g.stats.miss, req: g.stats.requiredTotal, section: g.sectionIdx }; }""")
        print('state', st)
        # seek near a later chapter to verify remote beatmap + assets drive later content
        await page.evaluate("""() => { const f = window.__fotb; f.game.applyDamage = () => false; const a = f.audio; a.startCtx -= ((104.3) - a.gameTime()); }""")
        await page.wait_for_timeout(2100)
        await page.screenshot(path=f'{OUT}/live_bloodmoon.png')
        st2 = await page.evaluate("""() => { const f = window.__fotb; const g = f.game; return { t: g.now, section: g.sectionIdx, pal: g.currentPalette(g.now).id }; }""")
        print('later', st2)
        print('request failures:', fails)
        print('console logs:', len(logs))
        for l in logs[:20]: print(l)
        await browser.close()

asyncio.run(main())
