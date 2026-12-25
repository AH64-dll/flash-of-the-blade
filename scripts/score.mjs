// Hand-authored phrases, in beats relative to each chapter. The input is the
// takeoff on a jump. Its hazard crosses half a beat later at the jump apex.
import { readFileSync, writeFileSync } from 'node:fs';
const music = JSON.parse(readFileSync('public/musical_analysis.json'));
const grid = music.beatGrid.times;
const at = (b) => {
  const i = Math.floor(b);
  return +(grid[i] + (b - i) * ((grid[i + 1] ?? grid[i]) - grid[i])).toFixed(5);
};
// s swordsman, h two-hit shield, p parry + optional cut, t throw, j spikes,
// d duck, g gap, u climb, f fire, a jump + air cut, b/v boss guard/strike.
const phrases = [
  ['A wooden sword', 'The valley', 0, '6j 12s 17s 22j 27s 30s', '2 9 14 19 25'],
  ['Black banners', 'The advance', 2, '2d 5s 8j 11d 14p 18p 21s 24d 26j 29s', '0 3 12 16 22 27'],
  [
    'Ashes of home',
    'The vow',
    1,
    '1f 4s 6s 8d 10f 13p 16j 18s 19.5s 22d 24p 27f 30s',
    '2 11 14 20 25 28',
  ],
  [
    'Iron and fire',
    'The first siege',
    4,
    '1h 4h 6j 8p 10s 11s 12d 14h 16f 18s 19p 21h 23s 24d 26j 28p 30s 31.5s',
    '2 5 13 19 22 29',
  ],
  [
    'Under the master',
    'The fencing hall',
    3,
    '2t 5t 8d 10t 12s 14p 16t 17.5t 20h 22j 24p 27s 29t',
    '0 3 6 9 18 25',
  ],
  [
    'Edge of the foil',
    'The trial',
    3,
    '1s 2t 4p 6h 8d 10s 11t 13j 15h 17p 19t 20t 22d 24s 25.5h 28t 30p 32s',
    '3 7 12 18 23 26',
  ],
  [
    'Blood moon',
    'The battlements',
    4,
    '1p 3h 5t 6s 7d 9h 11f 13t 14p 16s 17s 19g 21h 23p 25d 27t 28.5t 30s',
    '0 4 10 15 22 26',
  ],
  [
    'Behind the glass',
    'Hall of mirrors',
    5,
    '1t 2.5t 4s 6t 7t 9d 11p 13t 14s 15t 17g 19t 20t 21t 23h 25p 27t',
    '0 5 8 12 16 22 26',
  ],
  [
    'The lightning lesson',
    'Steel storm',
    6,
    '1p 3p 5s 6h 8p 10s 11s 12t 13.5t 15j 17p 19h 21s 22d 24p 26t 27s 28h 30f 32p 34s 35s',
    '4 7 14 18 23 29 33',
  ],
  [
    'Stairway of blades',
    'The ascent',
    6,
    '1a 4u 6t 7t 9u 11p 13s 14t 16u 18h 20a 22t 24g 26s 27p 29a 31t',
    '0 3 8 12 15 19 23 28',
  ],
  ['The unmarked grave', 'Still water', 7, '5j 14t 21g 28s', '0 2 7 9 11 15 17 19 23 25 27'],
  [
    'The king in iron',
    'First duel',
    8,
    '2b 4v 5v 7b 9v 10b 12b 13v 15j 17b 18v 20d 22v 23v 25b 27b 28v 30d 32v',
    '0 6 11 16 19 24 29',
  ],
  [
    'A debt in blood',
    'Last guard',
    4,
    '1b 2b 3v 5d 7b 8v 9v 11j 13b 14v 16b 17v 18b 19v 21d 23b 24b 25v 27j 29v 30v 31b',
    '4 10 15 20 26',
  ],
  ['What remains', 'The return', 0, '2v 7b 9v 17g 25j 31b 33z', '0 4 6 10 12 14 19 21 23 27 29 34'],
];
const events = [],
  rings = [],
  chapters = [];
const actions = {
  s: 'slash',
  h: 'slash',
  p: 'parry',
  t: 'throw',
  j: 'jump',
  d: 'slide',
  g: 'jump',
  u: 'jump',
  f: 'jump',
  a: 'jump',
  b: 'parry',
  v: 'slash',
  z: 'slash',
};
const notes = {
  s: 'raider',
  h: 'shield',
  p: 'duelist',
  t: 'wraith',
  j: 'spikes',
  d: 'gate',
  g: 'gap',
  u: 'step',
  f: 'fire',
  a: 'vault',
  b: 'guard',
  v: 'strike',
  z: 'final',
};
const contour = (b) => music.beatPoints[Math.round(b)].contour;
function ring(b, h) {
  if (rings.some((r) => Math.abs(r.b - b) < 0.22)) return;
  rings.push({ b, t: at(b), h: Math.round(h) });
}
for (const [i, [name, place, scene, words, trails]] of phrases.entries()) {
  const s = music.sections[i],
    base = s.startBeatIndex;
  const start = i ? at(base) : 0;
  const end = i === 13 ? music.track.duration : at(s.endBeatIndex);
  const power = music.energyCurve.filter((e) => e.t >= start && e.t < end).map((e) => e.energy);
  chapters.push({
    name,
    place,
    scene,
    start,
    end,
    energy: +(power.reduce((a, b) => a + b) / power.length).toFixed(3),
  });
  for (const word of words.split(' ')) {
    const c = word.at(-1),
      b = base + Number(word.slice(0, -1)),
      action = actions[c];
    const span = at(b + 1) - at(b);
    const id = events.length;
    const root = { id, b, t: at(b), action, kind: notes[c], span, chapter: i };
    events.push(root);
    const pair = { p: 'riposte', h: 'finish', a: 'air' }[c];
    if (pair)
      events.push({
        id: id + 1,
        b: b + 0.5,
        t: at(b + 0.5),
        action: 'slash',
        kind: pair,
        parent: id,
        span,
        chapter: i,
      });
    if (action === 'jump') {
      const height = 156 + Math.round(Math.min(38, Math.abs(contour(b + 1) - contour(b)) * 130));
      root.height = height;
      for (let j = 0; j <= 4; j++) ring(b + j / 4, 72 + height * (j / 4) * (4 - j));
    }
    if (action === 'slide') {
      ring(b + 0.25, 27);
      ring(b + 0.5, 22);
      ring(b + 0.75, 27);
    }
  }
  for (const word of trails.split(' ')) {
    const from = base + Number(word);
    for (let n = 0; n < 3; n++) {
      const b = from + n / 2;
      if (events.some((e) => ['jump', 'slide'].includes(e.action) && b >= e.b - 0.249 && b < e.b + 1.24))
        continue;
      // Reachable without jumping. Mirror the measured local contour.
      ring(b, 74 + 28 * Math.tanh(6 * (contour(b) - contour(from))));
    }
  }
}
// Forks share their entry jump and rejoin before the next phrase. Sky encounters
// favor wraiths and aerial attacks. The road has soldiers and shield breaks.
// trial is the last required note in the fork that earns a Sky or Steel seal.
// Each replacement inherits the base slot time. Never move an approaching cue.
const ledges = [
  [6, 10.5, 116, 17, '17t'],
  [22, 25.5, 138, 30, '27t 30t'],
  [40, 42, 110, 61, '53t 61t'],
  [64, 66, 128, 93, '69t 81t 82.5t 93t 99a 105t'],
  [101, 102.25, 122, 126.5, '113t 116a 125t'],
  [150, 151.25, 126, 184.5, '155t 160t 165a 170s 183t 184.5a'],
  [203, 204.25, 115, 222, '208t 213a 222t'],
  [240, 241.25, 126, 250, '246a 250s'],
  [267, 268.25, 115, 286, '273t 279t 280a 286t'],
  [325, 331, 152, 334, '334s'],
  [341, 346, 124, 348, '348t'],
  [432, 438, 146, 446, ''],
  [440, 444.5, 125, 448, ''],
].map(([beat, end, lift, trial, changes]) => {
  const launch = events.find((e) => e.b === beat && e.action === 'jump');
  if (!launch || events.some((e) => e.b > beat && e.b < end + 0.75))
    throw Error('Blocked ledge at ' + beat);
  const start = at(beat + 0.75),
    finish = at(end);
  // Split the path from the apex. Coins replace the ordinary low stream
  // so one player can still collect every ring in a single run.
  for (let j = rings.length - 1; j >= 0; j--)
    if (rings[j].b > beat + 0.5 && rings[j].b <= end + 0.5) rings.splice(j, 1);
  for (let b = beat + 1; b <= end; b += 0.5)
    ring(b, lift + 72 + Math.min(24, Math.abs(contour(b)) * 110));
  const sky = [];
  for (const pattern of changes.split(' ').filter(Boolean)) {
    const k = pattern.at(-1);
    const original = events.find((e) => e.b === Number(pattern.slice(0, -1)));
    if (!original || original.t - launch.t < 2.15) throw Error('Late fork ' + pattern);
    const variant = { ...original, action: actions[k], kind: notes[k] };
    if (k === 'a') {
      if (original.kind !== 'shield') throw Error('Need two slots ' + pattern);
      variant.height = 170;
      sky.push({ ...events[original.id + 1], kind: 'air' });
    }
    sky.push(variant);
  }
  const goal = events.find((e) => e.b === trial);
  return {
    id: launch.id,
    start,
    end: finish,
    lift,
    trial: goal.id + (goal.kind === 'shield' ? 1 : 0),
    sky,
  };
});
rings.sort((a, b) => a.t - b.t);
const errors = [];
for (const [i, e] of events.entries()) {
  const prev = events[i - 1];
  if (
    i &&
    (e.t - prev.t < 0.24 || (e.parent === undefined && e.t - prev.t < 0.45 && prev.kind !== 'riposte'))
  )
    errors.push([prev, e]);
  if (!e.action || !e.kind || e.t < chapters[e.chapter].start || e.t >= chapters[e.chapter].end)
    errors.push(e);
}
if (errors.length) throw new Error(JSON.stringify(errors));
// These duel beats accept either the posted attack or a seal-driven counter.
for (const n of events)
  if ([354, 363, 373, 382, 386, 392, 400, 408, 413, 424, 448].includes(n.b)) n.choice = true;
const score = { duration: music.track.duration, chapters, events, rings, ledges };
writeFileSync('public/score.json', JSON.stringify(score, null, 1) + '\n');
console.log(chapters.map((s, i) => [s.name, events.filter((e) => e.chapter === i).length, s.energy]));
console.log(
  events.length +
    ' actions, ' +
    events.filter((e) => e.kind === 'riposte').length +
    ' optional counters, ' +
    rings.length +
    ' rings',
);
