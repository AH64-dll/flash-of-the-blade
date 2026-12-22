import asyncio, json, os, sys, time
from playwright.async_api import async_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4173/'
OUT = 'analysis/shots/tour'
os.makedirs(OUT, exist_ok=True)
BOT = open('scripts/bot.js', encoding='utf-8').read()

# (name, jump-target-time-offset described as absolute song time to jump to, extra wait seconds)
SHOTS = [
    ('s01_prologue_banner', 0.9, 1.6),
    ('s01_prologue_dummy', 10.2, 1.05),
    ('s02_gathering_slide', 21.0, 1.15),
    ('s02_gathering_duelist', 25.2, 1.25),
    ('s03_verse1_flame', 35.8, 1.1),
    ('s04_chorus1_shield', 53.6, 1.35),
    ('s04_chorus1_mid', 60.2, 1.3),
    ('s05_training_wraith', 71.2, 1.5),
    ('s06_verse2_mid', 92.2, 1.3),
    ('s07_chorus2_bloodmoon', 104.4, 1.5),
    ('s07_chorus2_mid', 110.4, 1.25),
    ('s08_hall_ranged', 121.6, 1.5),
    ('s09_solo1_duelist', 139.4, 1.4),
    ('s10_solo2_ascent', 158.6, 1.5),
    ('s10_solo2_gap', 160.4, 1.1),
    ('s11_bridge_garden', 174.9, 1.6),
    ('s11_bridge_arc', 181.2, 1.4),
    ('s12_final1_rival', 192.9, 1.9),
    ('s12_final1_duel', 197.6, 1.1),
    ('s13_final2_rival', 209.2, 2.2),
    ('s13_final2_gauntlet', 216.9, 1.45),
    ('s14_coda_dawn', 226.2, 1.7),
    ('s14_coda_stairs', 236.0, 1.5),
    ('s14_coda_rival', 241.2, 1.35),
]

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
        await page.goto(URL, wait_until='domcontentloaded')
        await page.wait_for_selector('#screen-title:not(.hidden)', timeout=60000)
        await page.click('#btn-start')
        await page.wait_for_timeout(500)
        await page.evaluate(BOT)
        # make the tour invulnerable so teleports don't kill the run
        await page.evaluate("""() => {
            const g = window.__fotb.game;
            g.applyDamage = function(t) { return false; };
            g._tourInvuln = true;
        }""")
        for name, jump_to, wait in SHOTS:
            await page.evaluate("""(target) => {
                const f = window.__fotb; const a = f.audio;
                const cur = a.gameTime();
                a.startCtx -= (target - cur);
                // reset camera/banner noise, keep scene clean
                if (f.game && f.game.player) { f.game.player.invulnUntil = -1e9; }
            }""", jump_to)
            await page.wait_for_timeout(int(wait * 1000))
            await page.screenshot(path=f'{OUT}/{name}.png')
            st = await page.evaluate("""() => { const g = window.__fotb.game; return { t: +g.now.toFixed(2), sec: g.sectionIdx, hp: g.stats.hp, perf: g.stats.perfect, good: g.stats.good, miss: g.stats.miss, score: g.stats.score, combo: g.stats.combo }; }""")
            print(name, st)
        print('--- console logs ---')
        for l in logs[:40]: print(l)
        await browser.close()

asyncio.run(main())
