# Nonmusic fixture made solely from existing recorded game sounds, independently
# measured in half-second blocks. Never shipped, no change to the game bundle.
import shutil
from pathlib import Path
import json, wave, random, io
import numpy as np
from playwright.sync_api import sync_playwright

rng = random.Random(481)
sounds = []
for p in sorted(Path("public/sfx").glob("*.wav")):
    with wave.open(str(p)) as w:
        assert w.getsampwidth() == 2 and w.getframerate() == 48000
        part = np.frombuffer(w.readframes(w.getnframes()), dtype="<i2").reshape(-1, w.getnchannels())
        sounds.append(part.mean(axis=1).astype("<i2"))
x = np.concatenate(rng.choices(sounds, k=1000))[: 246 * 48000]
analysis = json.loads(Path("public/musical_analysis.json").read_text())
expected = np.sqrt(np.mean((x.astype(float).reshape(-1, 50, 480) / 32768) ** 2, axis=2)).mean(axis=1)
for v, rms in zip(analysis["energyCurve"], expected):
    v["rms"] = float(rms)
blank = int(0.36 * 48000)
buf = io.BytesIO()
with wave.open(buf, "wb") as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(48000)
    w.writeframes(b"\x00\x00" * blank + x.tobytes())
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=shutil.which("chromium") or shutil.which("google-chrome"))
    page = b.new_page()
    events = []
    page.on("pageerror", lambda e: events.append(str(e)))
    page.route("**/musical_analysis.json", lambda route: route.fulfill(json=analysis))
    page.goto("http://localhost:4173/?verify")
    page.wait_for_selector("#btn-start")
    page.on(
        "request",
        lambda req: (
            events.append(req.method + " " + req.url[:90])
            if req.method != "GET"
            or "fixture" in req.url
            or not req.url.startswith("http://localhost:4173/")
            else None
        ),
    )
    page.click("#track-button")
    assert not page.is_checked("#remember-song")
    page.check("#remember-song")
    page.set_input_files(
        "#song-file", dict(name="fixture.wav", mimeType="audio/wav", buffer=buf.getvalue())
    )
    page.wait_for_function(
        "blade.sound.hasSong || document.querySelector('#file-status').textContent.startsWith('The accents')"
    )
    print("Version check", page.locator("#file-status").text_content())
    assert page.evaluate("blade.sound.hasSong && Math.abs(blade.sound.trim-.36)<.02")
    page.wait_for_function("!document.querySelector('#options').open")
    page.reload()
    page.wait_for_selector("#btn-start")
    assert page.evaluate("blade.sound.hasSong && Math.abs(blade.sound.trim-.36)<.02")
    page.click("#track-button")
    page.check("#remember-song")
    page.set_input_files("#song-file", "public/sfx/ui_click.wav")
    page.wait_for_function(
        "document.querySelector('#file-status').textContent.includes('different length')"
    )
    assert page.evaluate("blade.sound.hasSong")
    page.click("#practice")
    assert not page.evaluate("blade.sound.hasSong")
    page.click("#track-button")
    page.click("#restore-song")
    page.wait_for_function("blade.sound.hasSong && !document.querySelector('#options').open")
    print("Reload, invalid replacement, practice and saved song restore passed")
    page.click("#btn-start")
    page.wait_for_function("blade.sound.time>1.5")
    print("Aligned leading silence", page.evaluate("blade.sound.trim"), "seconds")
    print("Audio analyser peak", page.evaluate("Math.max(...blade.sound.spectrum)"))
    assert page.evaluate("blade.sound.ctx.state==='running' && Math.max(...blade.sound.spectrum)>0")
    page.keyboard.press("p")
    page.wait_for_function("blade.sound.ctx.state==='suspended'")
    t = page.evaluate("blade.sound.time")
    page.wait_for_timeout(500)
    assert page.evaluate("blade.sound.time") == t
    page.keyboard.press("Escape")
    page.wait_for_function("blade.sound.time>2")
    page.keyboard.press("r")
    page.wait_for_function("blade.sound.time<.25")
    print("Restart time", page.evaluate("blade.sound.time"))
    page.keyboard.press("p")
    page.click("#leave")
    page.click("[data-open=chapters]")
    page.locator("#chapters button").nth(10).click()
    page.wait_for_function("blade.sound.time>175.2")
    assert page.evaluate("Math.max(...blade.sound.spectrum)>0")
    print(
        "Rehearsal chapter seek",
        page.evaluate("blade.sound.time"),
        "errors or unexpected network requests after choosing file",
        events,
    )
    page.keyboard.press("p")
    page.click("#leave")
    page.click("#track-button")
    page.click("#forget-song")
    page.wait_for_function("!blade.sound.hasSong && document.querySelector('#forget-song').hidden")
    page.reload()
    page.wait_for_selector("#btn-start")
    assert not page.evaluate("blade.sound.hasSong")
    page.click("#track-button")
    assert not page.is_checked("#remember-song")
    page.set_input_files(
        "#song-file", dict(name="fixture.wav", mimeType="audio/wav", buffer=buf.getvalue())
    )
    page.wait_for_function("blade.sound.hasSong && !document.querySelector('#options').open")
    page.reload()
    page.wait_for_selector("#btn-start")
    assert not page.evaluate("blade.sound.hasSong")
    print("Forget and session-only privacy passed")
    assert not events
    b.close()
