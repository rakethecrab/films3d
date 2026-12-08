# Matterhorn voice build: take -> 1.2x tempo (fast.wav) -> scribe STT word times -> pauses capped (house v2: 0.22 s; longer
# beats kept before "And this man" and before the last line) -> warm EQ + polish -> voice.wav + words.json (script spelling).
import json, os, re, subprocess, sys, difflib, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, "../../../scripts"))
from voicefx import polish, WARM_AF
SR = 48000
K = sys.argv[1] if len(sys.argv) > 1 else "0"
stt = json.load(open(os.path.join(HERE, f"stt_fast{K}.json")))
words = [{"w": w["text"], "s": w["start"], "e": w["end"]} for w in stt["words"] if w.get("type", "word") == "word"]
# script spelling: align STT tokens to script tokens
script = open(os.path.join(HERE, "../script.txt")).read().split()
norm = lambda s: re.sub(r"[^a-z0-9]", "", s.lower().replace("meters", "metres"))
sm = difflib.SequenceMatcher(a=[norm(w["w"]) for w in words], b=[norm(s) for s in script], autojunk=False)
for tag, i1, i2, j1, j2 in sm.get_opcodes():
    if tag == "equal" or (i2 - i1 == j2 - j1):
        for k in range(i2 - i1): words[i1 + k]["w"] = script[j1 + k]
    else: print("MISMATCH", tag, [w["w"] for w in words[i1:i2]], script[j1:j2])
assert len(words) == len(script), (len(words), len(script))
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(HERE, f"fast{K}.wav"), "-af", WARM_AF, "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
v = np.frombuffer(raw, np.float32).reshape(-1, 2).copy()
# pauses: cap every gap > 0.3 s to 0.22 s, except the beats the doc asks for
KEEP = {}
low = [norm(w["w"]) for w in words]
for i in range(1, len(words)):
    nx = low[i + 1] if i + 1 < len(low) else ""
    if low[i] == "the" and nx == "matterhorn" and i < 8: KEEP[i] = 0.4      # wheel near-miss beat before the landing
    if low[i] == "imagine": KEEP[i] = 0.5                                     # silence after "snaps"
    if low[i] == "earlier": KEEP[i] = 0.35
    if low[i] == "it" and nx == "snapped": KEEP[i] = 0.4                     # tiny pause after "cut."
    if low[i] == "we" and nx == "held": KEEP[i] = 0.3
pieces, last, shift = [], 0, 0.0
out = [dict(words[0])]
for i in range(1, len(words) + 1):
    if i < len(words):
        gap = words[i]["s"] - words[i - 1]["e"]
        keep = KEEP.get(i, 0.22 if gap > 0.3 else gap)
        if keep >= gap: out.append({**words[i], "s": words[i]["s"] - shift, "e": words[i]["e"] - shift}); continue
        seg_end = int(round((words[i - 1]["e"] + keep) * SR))
        pieces.append(v[last:seg_end]); last = int(round(words[i]["s"] * SR)); shift += gap - keep
        out.append({**words[i], "s": words[i]["s"] - shift, "e": words[i]["e"] - shift})
    else: pieces.append(v[last:])
v = np.concatenate(pieces)
# start the first word at 0.12 s
lead = out[0]["s"] - 0.12
if lead > 0: v = v[int(lead * SR):]; out = [{**w, "s": round(w["s"] - lead, 3), "e": round(w["e"] - lead, 3)} for w in out]
v = v[: int((out[-1]["e"] + 0.9) * SR)]
v = polish(v, SR)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", os.path.join(HERE, "voice.wav")], input=v.astype(np.float32).tobytes(), check=True)
json.dump([{"w": w["w"], "s": round(w["s"], 3), "e": round(w["e"], 3)} for w in out], open(os.path.join(HERE, "words.json"), "w"))
print("words", len(out), "end", out[-1]["e"], "wav", len(v) / SR)
