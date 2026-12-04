# Final mix for the Betty Lou Oliver short: voice (scripts/voicefx.py polish), SFX only until "Months later", then a warm
# cue that cuts at the loop point ("And that morning,") where the explosion plays again. 48 kHz stereo, picture length, -14 LUFS.
import json, subprocess, numpy as np, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../scripts'))
from voicefx import polish, duck_gain
SR = 48000
HERE = os.path.dirname(os.path.abspath(__file__))
words = json.load(open(os.path.join(HERE, "../voice/words.json")))
W = lambda i: words[i]["s"]
E = lambda i: words[i]["e"]
TOTAL = int(np.ceil((words[-1]["e"] + 0.45) * 30)) / 30
N = int(round(TOTAL * SR))
def load(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).copy()
db = lambda x: 10 ** (x / 20)
out = np.zeros((N, 2), np.float32)
def put(buf, t, gain_db=0.0, fade_out=0.0, max_len=None, fade_in=0.0, dst=None):
    dst = out if dst is None else dst
    a = buf * db(gain_db)
    if max_len: a = a[: int(max_len * SR)]
    if fade_out and len(a): n = min(len(a), int(fade_out * SR)); a[-n:] *= np.linspace(1, 0, n)[:, None]
    if fade_in and len(a): n = min(len(a), int(fade_in * SR)); a[:n] *= np.linspace(0, 1, n)[:, None]
    i = int(t * SR)
    if i < 0: a = a[-i:]; i = 0
    if i >= N: return
    a = a[: N - i]; dst[i : i + len(a)] += a

voice = load(os.path.join(HERE, "../voice/voice.wav"))
voice = np.concatenate([voice, np.zeros((max(0, N - len(voice)), 2), np.float32)])[:N]
music = np.zeros((N, 2), np.float32)
put(load(os.path.join(HERE, "music_warm.mp3")), W(99) - 0.1, 0, fade_in=0.3, max_len=W(119) - W(99) + 0.05, fade_out=0.05, dst=music)
out += music * duck_gain(voice, SR)[:, None]

S = {n[:-4]: load(os.path.join(HERE, "sfx", n)) for n in os.listdir(os.path.join(HERE, "sfx"))}
# cold open: shaking car, brakes fail, falling
put(S["explosion"], 0.0, -22, fade_out=1.0, max_len=1.6)
put(S["rattle"], 0.0, -15, fade_out=0.5, max_len=W(13) - 0.1)
put(S["shriek"], W(6) - 0.1, -17, fade_out=0.4)
put(S["whistle"], W(11) - 0.2, -10, fade_in=0.3, fade_out=0.3, max_len=W(16) - W(11))
put(S["heartbeat"], W(16) - 0.25, -3)
# rewind -> fog, plane, impact
put(S["rewind"], W(18) - 0.15, -9, max_len=0.6, fade_out=0.1)
put(S["plane"], W(18) + 0.2, -9, fade_in=0.6, max_len=W(26) - W(18) + 0.1, fade_out=0.15)
put(S["explosion"], W(26) + 0.2, -13, fade_out=1.0)
put(S["debris"], W(31) - 0.1, -19, fade_out=1.0)
# rescue
put(S["murmur"], W(39) - 0.1, -30, fade_out=0.6)
put(S["wheels"], W(42) - 0.1, -17, fade_out=0.4)
put(S["click"], W(52), -4)
put(S["ping"], W(54) - 0.08, -10, fade_out=0.3)
# half a second of silence, then the fall
put(S["roar"], E(58) + 0.5, -14, fade_in=0.15, max_len=W(92) - E(58) - 0.5, fade_out=0.3)
for k in range(6): put(S["whoosh"], W(61) + 0.45 * k, -13)
put(S["coil"], W(66) + 0.2, -15, fade_out=0.5)
put(S["hiss"], W(78) + 0.1, -12, fade_in=0.3, fade_out=0.5)
put(S["crash"], W(92) - 0.06, -12, fade_out=0.6)
put(S["debris"], W(93) + 0.6, -22, fade_out=0.8, max_len=1.6)
put(S["cough"], E(98) + 0.05, -10, max_len=0.8, fade_out=0.15)
# months later
put(S["ding"], W(105), -9)
put(S["ding"], W(113) - 0.12, -7)
put(S["wind"], W(113), -16, fade_in=0.3, max_len=W(119) - W(113), fade_out=0.2)
# loop: music cuts, back to the explosion and the shaking car
put(S["explosion"], W(119) - 0.03, -15, fade_out=0.4, max_len=TOTAL - W(119) + 0.1)
put(S["rattle"], W(119), -16, max_len=TOTAL - W(119))

out += polish(voice, SR)
peak = np.abs(out).max(); out /= max(1.0, peak / 0.97)
tmp = os.path.join(HERE, "mix_raw.wav")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", tmp], input=out.astype(np.float32).tobytes(), check=True)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", tmp, "-af", "loudnorm=I=-14:TP=-1.5:LRA=7", "-ar", str(SR), "-t", f"{TOTAL:.4f}", os.path.join(HERE, "mix.wav")], check=True)
os.remove(tmp)
print("mix.wav", TOTAL, "s")
