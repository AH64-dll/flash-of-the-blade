# Flash of the Blade — Forged in Ember

A hand-drawn, ink-and-iron **rhythm-action auto-runner** choreographed from first note to last to **Iron Maiden — *Flash of the Blade (2015 Remaster)*** (Powerslave, 1984; 4:05.573).

You are a swordsman running through fourteen illustrated chapters — from a wooden sword in a dawn meadow to a blood-moon fortress, a mirror hall, a storm of steel, and one last duel against the Crimson Rival in a golden sunrise. Every foe, hazard, ring and musical accent is placed on the song's **tracked beat grid**. The world scrolls at a fixed speed; mistakes never slow, stun or knock you back.

**Play online:** https://ah64-dll.github.io/flash-of-the-blade/

![Title screen](docs/screenshots/title.jpg)

| Dawn prologue | Hall of Mirrors |
| --- | --- |
| ![Prologue](docs/screenshots/prologue.jpg) | ![Hall of Mirrors](docs/screenshots/mirrors.jpg) |
| **The Crimson Rival** | **Results** |
| ![Rival duel](docs/screenshots/rival.jpg) | ![Results](docs/screenshots/results.jpg) |

---

## Controls

| Action | Keys | What it does |
| --- | --- | --- |
| **Jump** | `W` / `↑` / `Space` | Clear flame, spike and chasm hazards; gather high ring arcs |
| **Slash** | `J` / `Z` | Cut footmen, break shields, finish the follow-up strike, riposte staggered duelists |
| **Hurl** | `K` / `X` | Throw a dagger at aerial wraiths and ground archers before they fire |
| **Parry** | `L` / `C` | Turn aside a duelist's or the rival's strike (then `Slash` to riposte) |
| **Slide** | `S` / `↓` | Duck under swinging iron beams |
| **Pause** | `P` / `Esc` | Zero-drift pause with Resume / Restart / Calibration / Volume / Title |
| **Restart** | `R` | Instant restart from play, pause, death or results |

`Enter` starts from the title screen; `Esc` returns to the title from death or results. All keys also work with the on-screen buttons.

---

## What's in the run

- **Exact full-length song** (245.573 s) on a single continuous stage, ending with a final "FINAL FLASH" stroke at beat 448 (243.39 s) and an afterglow of embers.
- **226 required rhythm actions, 26 optional ripostes and 409 ember rings**, all authored against the tracked beat grid:
  - **27 Ash Footmen** — standard melee foes, cut down with `Slash`.
  - **21 Iron Bulwarks** — shielded knights; break the shield with `Slash`, then strike again on the half-beat follow-up.
  - **37 Ranged foes** — hovering Mirror Wraiths and kneeling Ember Archers; kill them with `Hurl` or eat a fire bolt. Includes half-beat "echo pairs".
  - **26 Crimson Duelists** — fast fencers; `Parry` on the beat, then optionally `Slash` inside the short riposte window to finish them.
  - **27 ground hazards** — bonfires and spike barricades (jump), **4 storm chasms** (jump), **24 overhead iron beams** (slide).
  - **3 rival duels** — the Crimson Rival is a multi-exchange boss (23 + 11 + 2 exchanges) who mixes `PARRY`, `RIPOSTE`, `STRIKE`, `LEAP` and `DUCK` cues, ending with the coda's `FINAL FLASH`.
- **4 HP** with 1.1 s of invulnerability after damage, a brief visual-only hit-stop (25–45 ms; the audio clock never pauses), controlled camera punch, and a death overlay showing progress %, chapter name, score and an instant `R` retry.
- **Rhythm judgement** — `PERFECT` (±95 ms), `GOOD` (±175 ms) or `MISS`, with signed millisecond offset, combo, a ×1.00–×2.00 multiplier (+1% per combo up to 100), and floating score popups. Rings award bonus points and never break combo.
- **Results** — Rank **S / A / B / C**, score, accuracy, max combo, remaining HP pips, Perfect/Good/Miss breakdown, ripostes and ember rings. `S` requires ≥ 90% accuracy, ≤ 4 misses and at least 2 HP kept (≥ 80% / ≤ 12 misses for `A`, ≥ 66% for `B`).
- **Every screen** — styled loading screen with progress, title/control/settings screen, HUD (vitality pips, score, combo, timing feedback, song progress with 14 chapter markers, title cards), pause panel, death screen, victory/results screen.
- **Audio controls** — Music and SFX sliders plus an **Audio Offset** calibration (−150…+150 ms, persisted to `localStorage`). Positive offset moves judgement earlier for delayed outputs such as Bluetooth.
- **Zero-drift timing** — the timeline is always `AudioContext.currentTime − musicStart − offset`. Pause suspends the AudioContext, which freezes `currentTime` itself; resuming continues from the exact same sample. Nothing is accumulated from frame deltas.
- **Real-time audio-reactive visuals** — a 2048-point `AnalyserNode` FFT drives the celestial halo and rays, moon rim-light, brazier and flame intensity, weather density and embers; beat-map cues add beat pulses on the hit-line, rings, HUD marker and title cards.

---

## The fourteen chapters

Every chapter has its own palette, skyline motif, weather and narrative beat, cross-faded over 1.5 s at the boundary.

| # | Chapter | Time | Beats | Palette / motif | Required | Rings |
| --- | --- | --- | --- | --- | ---: | ---: |
| I | The Wooden Sword | 0:00–0:17 | 0–32 | Dawn meadow — sun, hills, windmill, first tutorial dummies | 2 | 25 |
| II | The Gathering Storm | 0:17–0:34 | 32–63 | Dawn storm — massing banners and spears; Slide & Parry taught | 10 | 31 |
| III | House of Smoke | 0:34–0:52 | 63–95 | Burning ruins — collapsed roofs, smoke, ember-lit beams | 15 | 31 |
| IV | Flash of the Blade | 0:52–1:10 | 95–128 | Crimson keep — towers, banners, braziers; shield "Break & Follow" taught | 22 | 25 |
| V | The Fencing Master's Call | 1:10–1:26 | 128–159 | Amber salle d'armes — tiled roof, lanterns, weapon racks; Hurl taught | 19 | 22 |
| VI | Resined Leather | 1:26–1:44 | 159–192 | Amber courtyard — sustained combination drills | 21 | 25 |
| VII | One Man and His Honour | 1:44–2:01 | 192–223 | Blood-moon ramparts — giant moon, castle walls, crimson banners | 22 | 24 |
| VIII | Hall of Mirrors | 2:01–2:17 | 223–252 | Violet storm — mirrored arcade, hanging censers, wraith volleys | 19 | 17 |
| IX | Storm of Steel | 2:17–2:37 | 252–288 | Rain-swept crags — lightning, duelist flurries, echo pairs | 24 | 22 |
| X | Ascent Through Thunder | 2:37–2:55 | 288–320 | Stormfire — floating towers ascending to the right, chasm jumps | 20 | 34 |
| XI | The Corner Forgotten | 2:55–3:11 | 320–350 | Ashen moon — bare tree, reed pond, stone lantern, drifting ash | 2 | 47 |
| XII | Flash of the Blade — Final Stand | 3:11–3:28 | 350–383 | Inferno citadel — torn sky, gate, Rival duel I (23 exchanges) | 24 | 29 |
| XIII | One Man and His Honour | 3:28–3:46 | 383–415 | Inferno citadel — Rival duel II (11 exchanges) + final gauntlet | 24 | 28 |
| XIV | One Man's Legend | 3:46–4:06 | 415–452 | Golden dawn — sunrise, oak, petals, final rings and the last stroke | 2 | 49 |

---

## How the song was mapped (no guessed timings)

All choreography is generated from `public/beatmap.json`, which is built by `scripts/build_beatmap.py` from the verified analysis in `public/musical_analysis.json`:

1. **Source** — the exact reference audio was retrieved with `yt-dlp` (YouTube `Qx0s8OqgBIw`, format 251 opus, 48 kHz) and decoded to `analysis/source.wav` (**245.573 s**). The web build ships a 192 kbps MP3 encoded from that WAV with −2.8 dB gain so the decoded peak sits at **−1.54 dB** (no clipping).
2. **Beat grid** — `librosa.beat.beat_track` constrained dynamic-programming tracker (seeded at 111 BPM, tightness 100, no trimming) finds **453 beats**, from 0.1858 s to 245.5626 s, median interval 0.5429 s (**109.96 BPM** nominal; the live drum performance breathes between ~105 and ~115 BPM). Every event time is interpolated from this grid — the game never uses a rigid linear BPM.
3. **Structure** — 14 sections with boundaries snapped to beat indices and cross-checked against word-level timestamps from **faster-whisper** (`small.en` and `medium`) and RMS/band-energy curves. Each section carries a narrative, palette, contour label and measured pitch-contour slope.
4. **Pitch/energy features** — an energy-weighted log-frequency centroid (180–2400 Hz, 3 s detrended) gives beat-level contour; 4-beat window slopes guided where ring lines rise or fall and where the melodies turn. An RMS energy curve at 0.5 s resolution and five spectral bands are embedded for reference. Storm/lightning moments follow the high-energy storm chapters.
5. **Beatmap authoring** — `scripts/build_beatmap.py` expresses choreography in fractional beat indices (`T(100.5)` = midpoint of tracked beats 100 and 101) and runs built-in validation:
   - every required key press is converted to its *physical press centre* (e.g. a jump hazard at beat `c` needs `Jump` ≈ 0.34 s earlier) and checked against every other press;
   - 0.5-beat riposte/follow-up/echo pairs are the only tight pairs allowed; everything else is spaced ≥ 0.40 s;
   - jump/slide rival exchanges include landing/recovery checks;
   - rival windows cannot overlap other entities;
   - ring arcs are shaped so a single well-timed jump collects all five rings.
   The current build reports **0 warnings** (`analysis/beatmap_report.txt`).
6. **What "rising/falling" means in play** — `rise_line`/`fall_line` ring phrases climb or descend within reach, jump arcs (`arc5`) sit on the obstacle beats they belong to, slide lines tuck low under beams, and the solo's "ascent" is staged as fire-lit floating towers while ring phrases lift to the crest of each arc.

---

## Sound effects — real recordings only

There are **no oscillators, noise generators, beeps or synthesized sounds** in the game. All 42 files in `public/sfx/` are derived from recorded, permissively licensed sources using **ffmpeg only** (trimming, fading, layering, filtering and loudness normalization), reproducible via `scripts/process_sfx.py` (manifest: `analysis/sfx_manifest.json`):

- **Freesound (CC0)** — sword swings, blade energy, knife throws, dagger impacts, sword clashes, shield guard, glass/metal crash, boot slide, landing, jump, whoosh, coin pickups, chime, hurt grunts, fanfare and more (full table in [CREDITS.md](CREDITS.md)).
- **Kenney.nl (CC0)** — *RPG Audio*, *Impact Sounds*, *Interface Sounds* (knife slices, cloth, draw-knife, impact punches, interface clicks).
- **OpenGameArt (CC0)** — *RPG Sound Pack* by artisticdude (chainmail), *100 CC0 SFX* by rubberduck (gong).

Composite effects (enemy hits, shield shatter, death, victory) layer several real recordings and normalize the mix. SFX are played through the same `AudioContext` as the song so they pause and resume with it.

---

## Art direction & technology

**One cohesive look: "ink-and-iron graphic novel."** Deep indigo night skies, flat cel-shaded silhouettes with ink outlines, warm ember/gold/crimson light, silver steel, parchment grain and locally bundled display type (Cinzel Decorative, Cormorant Garamond, Barlow Condensed). No neon slabs, no geometric-blob placeholders, no glassmorphism cards and no emoji icons. Every visual is drawn procedurally on a 1280×720 Canvas 2D stage scaled to fit any window:

- layered parallax skylines unique to each of the twelve palettes, with sun/moon/blood-moon/veiled-moon/burning-rift celestial bodies, cloud banks, birds, drifting smoke, banners, braziers, tree canopies and more;
- a hand-posed swordsman (cloak, scarf, pauldron, sabre) with run, jump, slide, slash, throw, guard, parry and hurt poses plus luminous slash smears;
- distinct silhouettes for every enemy type — hooded footman, tower-shield knight, plumed rapier duelist, floating wraith, kneeling archer and the horned, crimson-cloaked Rival with segmented health pips and closing countdown rings;
- deterministic particle effects (sparks, shield shards, ink splashes, ring bursts, shockwaves, dust, popups) and a full-screen final-flash cinematic.

**Stack:** Vite 6 + TypeScript 5.6 (strict) + Canvas 2D + plain Web Audio API + DOM overlays for menus. No game engine, no UI framework, no runtime dependencies. Fonts and audio are served locally; the build uses a relative base so it works from any GitHub Pages subpath.

---

## Project layout

```
index.html                  title / loading / pause / death / results markup
src/
  main.ts                   boot, loading, screens, settings, input, frame loop
  audio.ts                  Web Audio engine: music + SFX buffers, FFT, suspend-based pause
  game.ts                   timeline, input matching, HP/damage, scoring, results, rendering
  characters.ts             player, enemies, rival, rings, obstacles, effects, shots
  art.ts                    palettes, skies, celestials, clouds, 12 skyline motifs, weather
  hud.ts                    HUD, chapter banners, tutorial ribbons, timing feedback
  types.ts                  shared data types
  config.ts                 stage constants
  styles.css, fonts.css     ink-and-iron UI + local @font-face
  fonts/                    bundled WOFF2 fonts
public/
  audio/flash-of-the-blade.mp3   the song (245.573 s, 192 kbps)
  beatmap.json                   generated choreography (226 actions, 409 rings, 14 sections)
  musical_analysis.json          verified beat grid, sections, contour, energy curve
  sfx/*.wav                      42 processed real SFX
  ui/                            favicon
scripts/                    reproducible analysis, beatmap, SFX, font and verification scripts
analysis/                   analysis output, beatmap report, manifest, verification screenshots
.github/workflows/deploy.yml    build + GitHub Pages deployment
```

### Reproduce locally

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production bundle in dist/
npm run preview    # serve dist/ at http://localhost:4173
```

Pipeline scripts (Python 3.11, ffmpeg 8, librosa, soundfile, faster-whisper, Playwright):

```bash
python scripts/build_musical_analysis.py   # needs analysis/source.wav (yt-dlp + ffmpeg); writes beat grid
python scripts/process_sfx.py              # needs downloaded source SFX; writes public/sfx/*.wav + manifest
python scripts/build_beatmap.py            # writes public/beatmap.json + analysis/beatmap_report.txt
python scripts/pw_flow.py                  # automated flow checks (pause drift, death, results, settings)
python scripts/pw_full.py                  # real-time bot playthrough of the full 4:05 song
```

### Verification performed

- `npx tsc --noEmit` and `npm run build` pass cleanly (strict TypeScript, Vite 6 production bundle with relative `./assets/...` paths).
- Beatmap validator: **0 warnings** across 226 required actions and 409 rings (`docs/verification/beatmap_report.txt`).
- Automated real-browser QA on the production build — Chrome via Playwright, **12/12 checks passed, 0 console messages/errors** (`docs/verification/pw_final_qa.log`):
  - real keyboard input: `Enter` starts, `Space` jumps, `J` slashes, `P` pauses, `Esc` resumes, `R` restarts;
  - pause freezes the audio clock exactly (Δ **0.000000 s** over 0.9 s paused) and resumes without drift;
  - Music / SFX / Audio Offset sliders stay synced across title and pause, persist to `localStorage`, and the engine receives the offset;
  - death overlay shows progress %, chapter name, score, max combo; `R` or button restarts instantly with 4 HP and score 0;
  - results overlay fills Rank, Score, Accuracy, Max Combo, Remaining Vitality pips, ripostes, rings and the Perfect/Good/Miss breakdown; `R` replays and Pause → Title returns to the animated title screen with the stored best run;
  - layout fits 1024×768, 1280×720 and 1920×1080 with crisp backing-store scaling and no overflow.
- Section tour screenshots across all 14 chapters (`analysis/shots/tour/`) and flow screenshots (`analysis/shots/flow/`) reviewed visually during development.
- **Real-time full-song bot run** (`docs/verification/pw_full_run.log`): a bot using only the game's public input queue (`Game.queuePress` with timestamps from the audio clock) played the whole track in real time — from 0:00 to victory at `t = 245.63 s` in 246.6 s wall-clock — finishing with **226/226 Perfect, 0 Good, 0 Miss, 26/26 ripostes, 407/409 ember rings, 252 max combo, 4/4 HP, 156,836 points, 100.0% accuracy, Rank S "Flawless Legend · Unbroken"** and zero console errors. This confirms every required input in the beatmap is reachable on the real audio timeline, the whole 4:05 stage completes, and the results flow works end-to-end.
- **Live GitHub Pages check** (`scripts/pw_live.py` against <https://ah64-dll.github.io/flash-of-the-blade/>): HTTP 200; title ready with the song (245.573 s), 42 SFX, local fonts, 172 entities and 409 rings loaded; Start unlocks audio and gameplay runs; seeking into chapter VII shows the blood-moon rampart scene with the remote assets; **0 failed requests, 0 console messages**.

---

## Credits & licensing

- **Song:** "Flash of the Blade (2015 Remaster)" — Iron Maiden, *Powerslave* (1984). Written by Steve Harris. © Iron Maiden LLP / Parlophone Records. Retrieved from the official YouTube upload for this non-commercial fan project. All rights remain with the rights holders; this project is not affiliated with or endorsed by Iron Maiden or Parlophone.
- **Sound effects:** CC0 recordings from Freesound contributors, Kenney (kenney.nl) and OpenGameArt (artisticdude, rubberduck) — full attribution in [CREDITS.md](CREDITS.md).
- **Fonts:** Cinzel Decorative, Cormorant Garamond and Barlow Condensed, served locally under the SIL Open Font License 1.1 (via Google Fonts).

This is a **fan-made, non-commercial tribute**. If you are a rights holder and would like the hosted copy of the song removed, please open an issue on the repository.
