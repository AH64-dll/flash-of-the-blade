import asyncio, json, os, sys, time
from playwright.async_api import async_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4173/'
OUT = 'analysis/shots/full'
os.makedirs(OUT, exist_ok=True)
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
        await page.click('#btn-start')
        await page.wait_for_timeout(300)
        await page.evaluate(BOT)
        t0 = time.time()
        milestones = [22, 55, 74, 106, 123, 140, 162, 177, 197, 212, 222, 243.9]
        done = set()
        last_log = 0
        victory = False
        while time.time() - t0 < 275:
            await page.wait_for_timeout(400)
            st = await page.evaluate("""() => { const f = window.__fotb; const g = f.game; return { phase: f.phase, t: g.now, hp: g.stats.hp, perf: g.stats.perfect, good: g.stats.good, miss: g.stats.miss, combo: g.stats.combo, maxCombo: g.stats.maxCombo, score: g.stats.score, rings: g.stats.rings, judged: g.stats.judged, req: g.stats.requiredTotal, ripP: g.stats.ripostePerfect, ripG: g.stats.riposteGood }; }""")
            t = st['t']
            if time.time() - last_log > 15:
                last_log = time.time()
                print(f"[{time.time()-t0:6.1f}s] t={t:7.2f} phase={st['phase']} hp={st['hp']} P={st['perf']} G={st['good']} M={st['miss']} judged={st['judged']}/{st['req']} combo={st['combo']} max={st['maxCombo']} score={st['score']} rings={st['rings']}", flush=True)
            for m in milestones:
                if m not in done and t >= m:
                    done.add(m)
                    await page.screenshot(path=f'{OUT}/t{int(m*10):04d}.png')
                    print(f"  -> milestone {m} screenshot ({time.time()-t0:.1f}s)", flush=True)
            if st['phase'] != 'playing' and st['phase'] != 'paused':
                victory = st['phase'] == 'victory'
                break
        await page.wait_for_timeout(600)
        await page.screenshot(path=f'{OUT}/final_screen.png')
        final = await page.evaluate("""() => { const f = window.__fotb; const g = f.game; const r = g.buildResults(g.now); const txt = id => document.getElementById(id)?.textContent; return { phase: f.phase, results: r, dom: { rank: txt('res-rank'), title: txt('res-rank-title'), score: txt('res-score'), acc: txt('res-acc'), combo: txt('res-combo'), hp: txt('res-hp'), rip: txt('res-riposte'), rings: txt('res-rings'), p: txt('res-perfect'), g: txt('res-good'), m: txt('res-miss') } }; }""")
        print('FINAL:', json.dumps(final, indent=1, ensure_ascii=False))
        print('victory:', victory, 'elapsed', round(time.time() - t0, 1))
        print('--- logs ---')
        for l in logs[:50]: print(l)
        await browser.close()

asyncio.run(main())
