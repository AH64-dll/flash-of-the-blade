# Flash of the Blade — Forged in Ember

[Play on GitHub Pages](https://ah64-dll.github.io/flash-of-the-blade/) · [Sound and art credits](CREDITS.md)

![The swordsman overlooking the citadel](docs/remake/menu.jpg)

Follow the swordsman from his childhood valley to the gates of a burning fortress. Every run lasts just over four minutes. The route you take determines who you fight and which counters you carry into the final duel.

## First run

Choose **Start Run** to play with recorded beat cues and combat sounds. To play along to Iron Maiden’s *Flash of the Blade (2015 Remaster)*, choose **Load song** and select your own audio file. The game checks its duration and dynamics in the browser and compensates for small differences in leading silence. Check **Remember this song on this device** before choosing the file to save a copy in browser storage. It then loads automatically on this browser. **Song ready → Forget saved song** removes the saved copy. Leaving the box clear uses the selected file for the current session only. Private browsing, clearing site data or low disk space may prevent a saved song from being retained. The Pages build excludes the commercial recording.

Watch the **diamond beneath your feet**. Press the indicated key when its marker reaches the diamond. Dotted markers are optional. A jump marker indicates takeoff, so you cross the hazard in midair. Try **Chapters** to rehearse from any of the 14 chapters without dying or changing your best score. Rehearsing the duel gives you three of each seal.

| Action | Main | Alternate |
| --- | --- | --- |
| Jump | W or Space | Up arrow |
| Slide | S | Down arrow |
| Slash or counter | J | Z |
| Throw | K | X |
| Parry | L | C |
| Pause or resume | P | Esc |
| Restart | R | R |

Touch controls appear on supported devices. Landscape gives the clearest view. In Settings, increase the offset if the beat sounds late and decrease it if the beat sounds early. Music and effects have separate volume controls.

## Routes and combat

* At a fork, **tap Jump** to stay on the road or **hold for 165 ms** to run across a high ledge. Sky paths offer extra rings. Eleven of the thirteen forks also change later fights. A pair of shield strikes on the road might become a vault and midair cut on the Sky route.
* Win a fight marked **Seal** to bank a Steel or Sky seal. At a marked strike against the king, spend Sky with Jump for **Skyfall** or Steel with Parry for **Reversal**. Each adds 700 points. A normal Slash saves the seal for later.
* Parry a duelist and slash on the dotted marker for a riposte. Three perfect parries without a miss or weaker parry trigger **Blade Rush** for four seconds of double combat points and automatic ring pickups.
* A **Perfect** is within 95 ms. A **Good** is within 177 ms. Each damaging miss costs one of four HP and gives 1.05 seconds of protection. Accuracy covers the 223 required actions, with partial credit for Good. Optional counters build combo. Rank S takes at least 95% accuracy and two HP.

![Jumping to a high route](docs/remake/sky.jpg)

![Spending Sky in the duel](docs/remake/duel.jpg)

## Timing and implementation

The remake uses the existing [timing analysis](public/musical_analysis.json) for the referenced recording. It contains 453 measured beat times over 245.5733 seconds, 14 sections, half-second energy readings and a spectral contour estimate. The contour describes changes in frequency balance and only approximates melodic motion. The [song's fencing theme](https://en.wikipedia.org/wiki/Powerslave) inspired the guard exchanges. The quiet passage after the solo gives you space to collect seals before the king appears.

* [Chart authoring](scripts/score.mjs) places phrases in beat coordinates. The compiler interpolates subdivisions between adjacent measurements and exports [the playable chart](public/score.json). Every branch reuses the same time slots. The first changed cue enters view after the decision has resolved.
* [Run](remake/game.ts) owns one playthrough. A fork replaces future note slots in that run, and a successful trial adds a seal that persists across chapters. Retrying creates a clean run.
* [Sound](remake/sound.ts) uses the Web Audio clock for input judgement, scrolling, effects and pause. The music bus feeds an FFT analyser. Practice mode follows the stored energy curve. See also [Coding to the Beat](https://www.gamedeveloper.com/audio/coding-to-the-beat---under-the-hood-of-a-rhythm-game-in-unity).
* [Rendering](remake/scene.ts) draws the background layers, terrain, sprites and effects. Impact holds of 29–45 ms affect combat visuals while the clock and timing lane advance.
* The remake starts at [app.ts](remake/app.ts). It shares fonts, grain texture, the sound library and analysis with the earlier project. Earlier engine files, charts and verification reports in the repository are historical. The production build uses an [explicit list of public assets](scripts/site.mjs).

## Build and verify

Use Node 22 with npm.

```sh
npm ci
npm test
npm run build
npm run preview
```

Open the address printed by Vite. Use `npm run dev` for development and `npm run chart` after editing phrases. Pages deploys the contents of `dist/` on pushes to main.

The test suite checks every route combination for timing and dependency errors, simulates four complete routes, and checks failure and judgement boundaries. To test the compiled build in Chromium, keep the preview server running on port 4173 and use a second shell.

```sh
python -m pip install playwright numpy
python -m playwright install chromium
python scripts/verify_remake.py
python scripts/verify_remake.py --full
python scripts/verify_library.py
```

The full test sends timed keyboard events through the browser for the entire stage. It uses practice cues. It does not establish synchronization with a particular local recording.

The library test uses an independent test recording made from the game’s existing effects. It checks the alignment of a known 360 ms delay, the live analyser, pause and restart, seeking, and optional local storage. It also checks that an invalid replacement leaves the saved file usable and that removing it persists after reload.
