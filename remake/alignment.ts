import type { Analysis } from './types';

/**
 * Match the envelope of a local recording to the half-second RMS measurements.
 * First differences remove overall gain and reduce the influence of long sections
 * with similar dynamics. This checks alignment, not the identity of a recording.
 */
export function measureAlignment(buffer: AudioBuffer, analysis: Analysis) {
  if (Math.abs(buffer.duration - analysis.track.duration) > 3) {
    throw new Error('This version has a different length. Choose the full 4:05 remaster.');
  }
  const block = Math.round(buffer.sampleRate / 100);
  const prefix = new Float64Array(Math.floor(buffer.length / block) + 1);
  const l = buffer.getChannelData(0);
  const r = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : l;
  for (let i = 1, k = 0; i < prefix.length; i++) {
    let sum = 0;
    for (let j = 0; j < block; j++, k++) sum += (l[k] + r[k]) ** 2;
    prefix[i] = prefix[i - 1] + Math.sqrt(sum / block);
  }
  const curve = analysis.energyCurve;
  const rate = buffer.sampleRate / block;
  function fit(shift: number, start: number, end: number) {
    let xx = 0,
      yy = 0,
      xy = 0;
    for (let i = start; i < end; i++) {
      const k = Math.round((curve[i].t + shift) * rate);
      const x = curve[i].rms - curve[i - 1].rms;
      const y = prefix[k + 50] - 2 * prefix[k] + prefix[k - 50];
      xx += x * x;
      yy += y * y;
      xy += x * y;
    }
    return xy / Math.sqrt(xx * yy || 1);
  }
  const last = curve.length - 14;
  let correlation = 0,
    shift = 0;
  for (let i = -275; i <= 275; i++) {
    const score = fit(i / 100, 10, last);
    if (score > correlation) {
      shift = i / 100;
      correlation = score;
    }
  }
  if (correlation < 0.45 || fit(shift, 10, 165) < 0.3 || fit(shift, 330, last) < 0.3) {
    throw new Error('The accents don’t line up with this chart. Check the recording and try again.');
  }
  // Preserve sample zero on clean, gapless exports.
  return { shift: Math.abs(shift) <= 0.01 ? 0 : shift, correlation };
}
