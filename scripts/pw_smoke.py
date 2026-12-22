import asyncio, json, sys, time
from playwright.async_api import async_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4173/'
OUT = 'analysis/shots'
import os
os.makedirs(OUT, exist_ok=True)

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(
            executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',
            headless=True,
            args=['--autoplay-policy=no-user-gesture-required', '--disable-gpu', '--hide-scrollbars'],
        )
        ctx = await browser.new_context(viewport={'width': 1440, 'height': 810}, device_scale_factor=1)
        page = await ctx.new_page()
        logs = []
        page.on('console', lambda m: logs.append(f'[{m.type}] {m.text}'))
        page.on('pageerror', lambda e: logs.append(f'[pageerror] {e}'))
        t0 = time.time()
        await page.goto(URL, wait_until='domcontentloaded')
        await page.wait_for_selector('#screen-title:not(.hidden)', timeout=60000)
        print('title ready in', round(time.time() - t0, 2), 's')
        await page.wait_for_timeout(900)
        await page.screenshot(path=f'{OUT}/01_title.png')
        info = await page.evaluate("""() => {
            const f = window.__fotb;
            return { phase: f.phase, ctxState: f.audio.ctx?.state, sampleRate: f.audio.ctx?.sampleRate,
                     music: !!f.audio.musicBuffer, musicDur: f.audio.musicBuffer?.duration, sfx: f.audio.sfxBuffers.size,
                     events: f.map.events.length, rings: f.map.rings.length };
        }""")
        print('info', info)
        await page.click('#btn-start')
        await page.wait_for_timeout(400)
        await page.screenshot(path=f'{OUT}/02_start.png')
        await page.wait_for_timeout(2600)
        await page.screenshot(path=f'{OUT}/03_prologue.png')
        st = await page.evaluate("""() => {
            const f = window.__fotb; const g = f.game;
            return { phase: f.phase, ctxState: f.audio.ctx?.state, gameTime: g.now, audioTime: f.audio.gameTime(),
                     hp: g.stats.hp, score: g.stats.score, combo: g.stats.combo, section: g.sectionIdx, miss: g.stats.miss,
                     frames: g.now };
        }""")
        print('state', st)
        print('--- logs ---')
        for l in logs: print(l)
        await browser.close()

asyncio.run(main())
