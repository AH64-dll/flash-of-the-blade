// Publish the supplied recording and effects. Keep earlier audio and analysis inputs out of the build.
import { cp, readdir } from 'node:fs/promises';
for (const file of ['art', 'ui', 'sfx', 'soundtrack/flash.mp3', 'score.json', 'musical_analysis.json']) {
  await cp('public/' + file, 'dist/' + file, { recursive: true });
}
await cp('licenses', 'dist/licenses', { recursive: true });
await cp('CREDITS.md', 'dist/CREDITS.md');
const files = await readdir('dist', { recursive: true });
if (
  files.some(
    (f) => f !== 'soundtrack/flash.mp3' && /\.(mp3|ogg|m4a|flac|opus|aac|webm|mp4|wav)$/i.test(f) && !/^sfx[\\/][\w]+\.wav$/.test(f),
  )
) {
  throw new Error('Unexpected audio file in build');
}
