import asyncio, os, sys
from playwright.async_api import async_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4173/'
OUT = 'docs/screenshots'
TMP = 'analysis/shots/docs'
os.makedirs(OUT, exist_ok=True)
os.makedirs(TMP, exist_ok=True)
BOT = open('scripts/bot.js', encoding='utf-8').read()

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
        await page.wait_for_timeout(1100)
        await page.screenshot(path=f'{TMP}/title.png')
        await page.click('#btn-start')
        await page.wait_for_timeout(400)
        await page.evaluate(BOT)
        await page.evaluate("() => { window.__fotb.game.applyDamage = function() { return false; }; }")
        shots = [
            ('prologue', 10.15, 0.82),
            ('rival', 192.8, 1.8),
            ('bridge', 181.0, 1.35),
            ('mirrors', 121.7, 1.6),
        ]
        for name, jump_to, wait in shots:
            await page.evaluate("""(target) => { const a = window.__fotb.audio; a.startCtx -= (target - a.gameTime()); }""", jump_to)
            await page.wait_for_timeout(int(wait * 1000))
            await page.screenshot(path=f'{TMP}/{name}.png')
            print('captured', name)
        # print title checks
        chk = await page.evaluate("""() => ({ title: document.querySelector('.panel-title')?.textContent, sl: document.getElementById('loading-status').textContent, titleHidden: document.getElementById('screen-title').classList.contains('hidden') })""")
        print(chk)
        for l in logs[:20]: print(l)
        await browser.close()

asyncio.run(main())
