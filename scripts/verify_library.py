"""Check the packaged soundtrack and all recorded effects after npm run build."""

from pathlib import Path
import base64
import re

root = Path(__file__).resolve().parents[1]
public = root / "public"
dist = root / "dist"
song = Path("soundtrack/flash.mp3")
effects = list((public / "sfx").glob("*.wav"))
assert len(effects) == 42, "Expected 42 recorded sound effects"
assert [p.relative_to(dist) for p in dist.rglob("*.mp3")] == [song]
for item in [song, *(p.relative_to(public) for p in effects)]:
    assert (dist / item).read_bytes() == (public / item).read_bytes(), item
print("Soundtrack and 42 effects match their source files")

offline = root / "Flash-of-the-Blade-with-Music.html"
if offline.exists():
    embedded = re.findall(rb"data:audio/mpeg;base64,([A-Za-z0-9+/=]+)", offline.read_bytes())
    assert len(embedded) == 1
    assert base64.b64decode(embedded[0], validate=True) == (public / song).read_bytes()
    print("Standalone soundtrack matches the source file")
