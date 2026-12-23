"""Made-up songs, mixes and parts for live_test.js, made with the Tower Control repo's own code.
Usage: python tools/research-test/live_songs.py <Tower Control checkout> <output folder>     (needs numpy, scipy, librosa, soundfile, ffmpeg)

songs/<name>.wav  two whole songs, as they would be in the music folder
parts/<name>.mp3  the parts tower/fr_sync.py cuts from them for the private bucket
live.json         {"options": {name: the "live" object the PC publishes}, "duration": {"a": s, "b": s}}
"""
import json
import os
import sys

repo, out = sys.argv[1:3]
sys.path[:0] = [repo, os.path.join(repo, "tower"), os.path.join(repo, "engine", "tests")]
import fr_sync as S  # noqa: E402
import parity as P  # noqa: E402

songs, parts = os.path.join(out, "songs"), os.path.join(out, "parts")
os.makedirs(songs, exist_ok=True)
os.makedirs(parts, exist_ok=True)
(A, _), (B, _) = P.tracks(songs)
names = {"a": "Nobody - \u00c1lpha (Extended Mix).wav", "b": "Nobody - Bravo.wav"}
for k, n in names.items():
    os.replace(os.path.join(songs, k + ".wav"), os.path.join(songs, n))
options = {}
for name, case in {"blend": {}, "cut": {"mix": "direct"}, "echo": {"fx": ["echo"]}, "12 bars": {"overlap": 12}}.items():
    md = P.compile_case(A, B, case)[0]
    spans, ps = S.part_spans(md, A["duration"], B["duration"]), {}
    for k in "ab":
        path = S._hash([k, spans[k]]) + ".mp3"
        if not os.path.exists(os.path.join(parts, path)):
            with open(os.path.join(parts, path), "wb") as f:
                f.write(S.cut_part(os.path.join(songs, names[k]), *spans[k]))
        ps[k] = {"path": path, "from_s": round(spans[k][0] - S.MARK_GAP_S, 3)}
    options[name] = {"def": md, "fp": "live-" + name, "files": names, "parts": ps}
with open(os.path.join(out, "live.json"), "w") as f:
    json.dump({"options": options, "duration": {"a": A["duration"], "b": B["duration"]}}, f)
print("parts:", {n: os.path.getsize(os.path.join(parts, n)) for n in os.listdir(parts)})
