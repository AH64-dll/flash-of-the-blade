import asyncio, os, sys
from playwright.async_api import async_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4173/'
OUT = 'analysis/shots/quick'
os.makedirs(OUT, exist_ok=True)
BOT = open('scripts/bot.js', encoding='utf-8').read()

SHOTS = [
    ('a_banners', 21.0, 1.15),
    ('b_flame_shield', 53.6, 1.35),
    ('c_rival', 192.9, 1.9),
    ('d_rift_gauntlet', 216.9, 1.45),
    ('e_final_label', 242.2, 0.95),
]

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
        await page.click('#btn-start')
        await page.wait_for_timeout(500)
        await page.evaluate(BOT)
        await page.evaluate("() => { window.__fotb.game.applyDamage = function() { return false; }; }")
        for name, jump_to, wait in SHOTS:
            await page.evaluate("""(target) => { const a = window.__fotb.audio; a.startCtx -= (target - a.gameTime()); }""", jump_to)
            await page.wait_for_timeout(int(wait * 1000))
            await page.screenshot(path=f'{OUT}/{name}.png')
            print('shot', name)
        for l in logs[:30]: print(l)
        await browser.close()

asyncio.run(main())
