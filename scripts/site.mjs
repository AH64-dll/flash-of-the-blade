// Allowlist the public deployment. Local recordings and analysis inputs stay off Pages.
import { cp, readdir } from 'node:fs/promises';
for (const file of ['art', 'ui', 'sfx', 'score.json', 'musical_analysis.json']) {
  await cp('public/' + file, 'dist/' + file, { recursive: true });
}
await cp('licenses', 'dist/licenses', { recursive: true });
await cp('CREDITS.md', 'dist/CREDITS.md');
const files = await readdir('dist', { recursive: true });
if (
  files.some(
    (f) => /\.(mp3|ogg|m4a|flac|opus|aac|webm|mp4|wav)$/i.test(f) && !/^sfx[\\/][\w]+\.wav$/.test(f),
  )
) {
  throw new Error('Unexpected audio file in build');
}
