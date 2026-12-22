import sys, asyncio, os
from playwright.async_api import async_playwright

async def main(slug, outdir='analysis/kenney'):
    os.makedirs(outdir, exist_ok=True)
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe', headless=True)
        ctx = await browser.new_context(accept_downloads=True)
        page = await ctx.new_page()
        await page.goto(f'https://kenney.nl/assets/{slug}', wait_until='domcontentloaded', timeout=60000)
        await page.click('a.btn[data-popup]')
        await page.wait_for_timeout(500)
        async with page.expect_download(timeout=60000) as dl_info:
            await page.click('#donate-text')
        dl = await dl_info.value
        path = os.path.join(outdir, dl.suggested_filename)
        await dl.save_as(path)
        print('SAVED', path, os.path.getsize(path))
        await browser.close()

asyncio.run(main(sys.argv[1]))
