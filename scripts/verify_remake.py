"""Playwright checks for the compiled game. Run with --full for a real-time playthrough."""

import time, os, shutil, argparse
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("--url", default="http://localhost:4173/")
parser.add_argument("--full", action="store_true")
parser.add_argument("--shots", default="analysis/shots/remake")
args = parser.parse_args()
os.makedirs(args.shots, exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=shutil.which("chromium") or shutil.which("google-chrome"), headless=True
    )
    page = browser.new_page(viewport={"width": 1280, "height": 720})
    page.route("**/audio/**", lambda route: route.abort())
    errors = []
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda x: errors.append([x.status, x.url]) if x.status >= 400 else None)

    def snap(name):
        page.screenshot(path=os.path.join(args.shots, name + ".jpg"), quality=93)

    def phase(p):
        page.wait_for_function('window.blade?.phase==="' + p + '"', timeout=20000)

    def ev(src, *a):
        return page.evaluate(src, *a)

    page.goto(args.url + "?verify", wait_until="domcontentloaded")
    phase("title")
    assert ev("blade.sound.decoded") == 42
    assert ev("blade.sound.hasSong && !blade.sound.cuesOnly")
    assert ev("Math.abs(blade.sound.song.duration-blade.chart.duration)<0.1 && Math.abs(blade.sound.trim)<0.03")
    print("Audio",ev("[blade.sound.song.duration,blade.sound.trim,blade.sound.ctx.sampleRate]"))

    print(
        "Ready",
        args.url,
        ev("[blade.chart.duration,blade.chart.events.length,blade.chart.rings.length]"),
        flush=True,
    )
    snap("menu")
    if not args.full:
        page.click("[data-open=settings]")
        page.locator("#settings-pane [data-setting=offset]").press("ArrowRight")
        assert ev("blade.sound.delay") == 0.005
        page.click("#reset-settings")
        page.keyboard.press("Escape")
        page.click("#track-button")
        assert ev("blade.sound.cuesOnly")
        page.click("#track-button")
        assert not ev("blade.sound.cuesOnly")
        page.locator("#track-button").blur()
        page.keyboard.press("Enter")
        phase("playing")
        page.keyboard.press("p")
        phase("paused")
        page.wait_for_function("blade.sound.ctx.state==='suspended'")
        t = ev("blade.sound.time")
        page.wait_for_timeout(600)
        assert t == ev("blade.sound.time")
        print("Pause drift", ev("blade.sound.time") - t)
        page.keyboard.press("Escape")
        phase("playing")
        page.keyboard.press("r")
        page.wait_for_function("blade.sound.time>3.335")
        page.keyboard.down("ArrowUp")
        page.wait_for_timeout(720)
        page.keyboard.up("ArrowUp")
        assert ev("blade.game.routes===1 && blade.game.motionAt(blade.game.now).ledge")
        snap("sky")
        page.keyboard.press("r")
        page.wait_for_function("blade.sound.time>3.335")
        page.keyboard.press("w")
        page.wait_for_timeout(550)
        assert ev("blade.game.routes===0 && blade.game.route.high===false")
        for key, at in [("j", 6.59), ("z", 9.17)]:
            page.wait_for_function("blade.sound.time>" + str(at))
            page.keyboard.press(key)
        page.wait_for_timeout(190)
        assert ev("blade.game.steel===1 && blade.game.sky===0")
        print("Both routes and real keyboard input passed")
        page.keyboard.press("r")
        phase("death")
        snap("defeat")
        assert ev("blade.game.hp===0")
        page.click("#proceed")
        phase("playing")
        assert ev("blade.game.hp===4 && blade.game.score===0")
        page.keyboard.press("Escape")
        page.click("#leave")
        phase("title")
        page.click("[data-open=chapters]")
        snap("rehearsal")
        assert page.locator("#chapters button").count() == 14
        page.locator("#chapters button").nth(11).click()
        phase("playing")
        page.wait_for_function("blade.game.now>blade.game.from+1.6")
        assert ev(
            "blade.game.chapter===11 && blade.game.rehearsing && blade.game.sky===3 && blade.game.hp===4 && blade.game.miss>0"
        )
        page.keyboard.press("r")
        page.wait_for_function("blade.game.miss===0 && blade.game.now<blade.game.from")
        assert ev("blade.game.chapter===11 && blade.game.rehearsing")
        page.keyboard.press("p")
        page.click("#leave")
        page.click("#btn-start")
        phase("playing")
        assert ev("blade.game.chapter===0 && !blade.game.rehearsing && blade.game.sky===0")
        page.keyboard.press("p")
        page.click("#leave")
        phase("title")
        print("Chapter rehearsal, reset and return to scored run passed")
        for w, h in [(390, 844), (1366, 768), (1280, 720)]:
            page.set_viewport_size({"width": w, "height": h})
            snap("title-" + str(w))
        print("Death, restart, return, layout passed")
    else:
        page.click("#btn-start")
        phase("playing")
        start = time.monotonic()
        ev("""()=>{
          const {sound:a,game:g}=blade;
          let i=0,prev=0;
          const frames=[],latency=[];
          window.summary={frames,latency};
          const key={jump:"KeyW",slash:"KeyJ",throw:"KeyK",slide:"KeyS",parry:"KeyL"};
          function play(ts){
            if(blade.phase!=='playing')return;
            if(prev)frames.push(ts-prev);prev=ts;
            const n=g.chart.events[i];
            if(n&&a.time>=n.t-.009){
              const act=n.choice&&g.sky?'jump':n.choice&&g.steel?'parry':n.action;
              latency.push(Math.round(1000*(a.time-n.t)));
              document.dispatchEvent(new KeyboardEvent('keydown',{code:key[act]}));
              const ms=act==='jump'?234:45;
              setTimeout(()=>document.dispatchEvent(new KeyboardEvent('keyup',{code:key[act]})),ms);
              i++;
            }
            requestAnimationFrame(play);
          }
          requestAnimationFrame(play);
        }""")
        last = -1
        while time.monotonic() - start < 345:
            s = ev(
                """()=>{const g=blade.game;return [blade.phase,g.chapter,g.now,g.hp,g.perfect,g.good,g.miss,g.routes,g.sealsSpent,g.collected]}"""
            )
            if s[0] != "playing":
                break
            if s[1] != last:
                print("chapter", s, flush=True)
                last = s[1]
                page.wait_for_timeout(2350)
                peak=ev("Math.max(...blade.sound.spectrum)")
                print("Music analyser peak",peak,flush=True)
                assert peak>0
                snap("chapter-%02d" % (1 + last))
            page.wait_for_timeout(360)
        snap("results")
        print("Wall seconds", round(time.monotonic() - start, 2), "Final", s)
        print(
            ev("""()=>{const g=blade.game;let arr=summary.frames.sort((a,b)=>a-b);
            return {fps:Math.round(1000*arr.length/arr.reduce((a,b)=>a+b)),medianFrame:arr[arr.length>>1],
            count:summary.latency.length,maxLate:Math.max(...summary.latency),rank:g.rank,score:g.score,accuracy:g.accuracy,combo:g.best,missedRings:g.ringHits.map((x,i)=>x?0:g.chart.rings[i].b).filter(x=>x)}}""")
        )
        assert s[0] == "victory" and s[6] == 0 and s[7] == 13 and s[8] == 11
        page.click("#proceed")
        phase("playing")
    print("Errors", errors)
    assert not errors
    browser.close()
