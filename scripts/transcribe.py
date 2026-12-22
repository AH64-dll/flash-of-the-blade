import json, sys
from faster_whisper import WhisperModel
model_name = sys.argv[1] if len(sys.argv) > 1 else 'small.en'
import glob
paths = glob.glob(f'C:/Users/lain/.cache/huggingface/hub/models--Systran--faster-whisper-{model_name}/snapshots/*')
print('snapshot', paths)
m = WhisperModel(paths[0], device='cpu', compute_type='int8')
segments, info = m.transcribe('analysis/source.wav', language='en', word_timestamps=True, vad_filter=False, beam_size=5, condition_on_previous_text=False)
out = []
for seg in segments:
    print(f'[{seg.start:7.2f} -> {seg.end:7.2f}] {seg.text}')
    out.append({'start': seg.start, 'end': seg.end, 'text': seg.text, 'words': [{'w': w.word, 's': w.start, 'e': w.end, 'p': w.probability} for w in (seg.words or [])]})
json.dump({'model': model_name, 'segments': out}, open(f'analysis/transcript_{model_name}.json', 'w'), indent=1)
