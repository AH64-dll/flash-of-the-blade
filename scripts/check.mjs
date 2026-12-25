// Deterministic tests run against the same Run class the browser uses.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
const source = JSON.parse(readFileSync('public/score.json'));
const data = JSON.parse(readFileSync('public/musical_analysis.json'));
const output = await build({
  entryPoints: ['remake/game.ts'],
  target: 'es2020',
  bundle: true,
  format: 'esm',
  write: false,
});
const { Run, LEAD } = await import(
  'data:text/javascript;base64,' + Buffer.from(output.outputFiles[0].contents).toString('base64')
);
const sound = { play() {}, ctx: { currentTime: 0 } };
const grid = data.beatGrid.times;
assert.equal(source.duration, data.track.duration);
assert.equal(grid.length, 453);
assert(grid.every((t, i) => !i || t > grid[i - 1]));
for (const n of [...source.events, ...source.rings]) {
  const i = Math.floor(n.b),
    f = n.b - i;
  assert(Math.abs(n.t - grid[i] * (1 - f) - grid[i + 1] * f) < 0.00001);
}
const used = new Set();
for (const path of source.ledges) {
  for (const note of path.sky) {
    assert(!used.has(note.id));
    used.add(note.id);
    assert.equal(note.t, source.events[note.id].t);
    assert(note.t - source.events[path.id].t > 0.177 + 0.165 + LEAD);
  }
}
const maskCount = 1 << source.ledges.length;
for (let mask = 0; mask < maskCount; mask++) {
  const events = source.events.slice();
  source.ledges.forEach((l, i) => {
    if (mask & (1 << i)) for (const n of l.sky) events[n.id] = n;
  });
  for (let i = 1; i < events.length; i++) {
    const n = events[i],
      prev = events[i - 1];
    if (n.parent !== undefined) assert.equal(n.parent, prev.id);
    assert(n.t - prev.t >= (n.parent !== undefined ? 0.24 : 0.39));
    if (n.kind === 'air') assert.equal(prev.kind, 'vault');
    if (n.kind === 'finish') assert.equal(prev.kind, 'shield');
    if (n.kind === 'riposte') assert.equal(prev.kind, 'duelist');
  }
}
console.log(maskCount, 'path combinations have consistent dependencies, lead times and beat indices');
for (const mask of [maskCount - 1, 0, 0x1555, 0xaaa]) {
  const game = new Run(source, sound);
  let i = 0;
  for (let f = 0; f <= Math.ceil(source.duration * 60); f++) {
    const t = f / 60,
      n = game.chart.events[i];
    if (n && t >= n.t) {
      const a = n.choice && game.sky ? 'jump' : n.choice && game.steel ? 'parry' : n.action;
      game.press(a, n.t);
      if (a === 'jump' && !(mask & (1 << source.ledges.findIndex((l) => l.id === n.id))))
        game.releaseJump(n.t + 0.05);
      i++;
    }
    game.update(t);
  }
  assert(game.victory);
  assert.equal(game.hp, 4);
  assert.equal(game.perfect, game.required);
  assert.equal(game.sealsSpent, 11);
  assert.equal(game.routes, mask.toString(2).split('1').length - 1);
  assert.equal(game.counters, 25);
  if (mask === maskCount - 1) assert.equal(game.collected, source.rings.length);
  console.log(
    'Route',
    mask,
    'rank',
    game.rank,
    'perfect',
    game.perfect,
    'seals spent',
    game.sealsSpent,
    'rings',
    game.collected,
  );
}
const fail = new Run(source, sound);
fail.update(source.events[3].t + 0.2);
assert(fail.dead);
assert.equal(fail.hp, 0);
const edges = new Run(source, sound);
edges.press('jump', source.events[0].t + 0.13);
assert.equal(edges.good, 1);
edges.press('slash', source.events[1].t - 0.18);
edges.update(source.events[1].t + 0.19);
assert.equal(edges.hp, 3);
console.log('Good, out of window, and defeat passed');
