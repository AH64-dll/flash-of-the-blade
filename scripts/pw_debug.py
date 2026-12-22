import asyncio, sys
from playwright.async_api import async_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4173/'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe', headless=True, args=['--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1440, 'height': 810})
        pg.on('console', lambda m: print('[console]', m.type, m.text))
        pg.on('pageerror', lambda e: print('[pageerror]', e))
        pg.on('requestfailed', lambda r: print('[reqfail]', r.url, r.failure))
        await pg.goto(URL, wait_until='domcontentloaded')
        for i in range(8):
            await pg.wait_for_timeout(1500)
            st = await pg.evaluate("""() => ({ status: document.getElementById('loading-status')?.textContent, pct: document.getElementById('loading-pct')?.textContent, phase: window.__fotb?.phase, titleHidden: document.getElementById('screen-title')?.classList.contains('hidden') })""")
            print(i, st)
        await pg.screenshot(path='analysis/shots/debug.png')
        await b.close()
asyncio.run(main())
