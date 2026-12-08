# Final mix for "The Rope" (Matterhorn 1865): voice -3 dB, the ElevenLabs score ducked under it (production doc 9: tension ->
# silence on the snap -> ironic brass -> cello -> accordion -> music OUT in the museum), SFX trimmed by SFX_DB; master -16 LUFS.
import json, subprocess, numpy as np, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../scripts"))
from voicefx import polish, duck_gain_v2, MASTER_AF, SFX_DB, bed_floor_ok
SR = 48000
HERE = os.path.dirname(os.path.abspath(__file__))
words = json.load(open(os.path.join(HERE, "../voice/words.json")))
W = lambda i: words[i]["s"]
E = WE = lambda i: words[i]["e"]
END_BLACK = round((words[-1]["e"] + 0.1) * 30)
TOTAL = (END_BLACK + 42) / 30  # = story.ts TOTAL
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
# ---- score: from 0 s, cut with a fade on "Because" (music OUT for the payoff) ----
music = np.zeros((N, 2), np.float32)
put(load(os.path.join(HERE, "music.mp3")), 0.0, 0, max_len=W(186) + 0.4, fade_out=1.0, dst=music)
SNAP = W(66) + 0.08
i0, i1, i2 = int((SNAP - 0.02) * SR), int((SNAP + 0.45) * SR), int((SNAP + 0.9) * SR)
music[i0:i1] = 0; music[i1:i2] *= np.linspace(0, 1, i2 - i1)[:, None]  # total silence after the crack
mg = duck_gain_v2(voice, SR)
out += music * mg[:, None]

S = {n[:-4]: load(os.path.join(HERE, "sfx", n)) for n in os.listdir(os.path.join(HERE, "sfx")) if n.endswith(".mp3")}
def fx(name, t, g, **kw):
    if name in S: put(S[name], t, g + SFX_DB, **kw)
def bed(name, a, b, g, fade=0.4):
    """loop a bed from a to b with cross-fades"""
    if name not in S: return
    L = len(S[name]) / SR - fade
    t = a
    while t < b - 0.05:
        fx(name, t, g, fade_in=fade if t > a else 0.15, fade_out=fade, max_len=min(L + fade, b - t)); t += L
LAND = W(7) - 0.04
# 0 the Ice Wheel
fx("clicks", 0.0, -8, max_len=LAND)
fx("riser", 0.0, -14, max_len=LAND + 0.05, fade_out=0.1)
fx("land", LAND, -7, fade_out=0.5)
fx("whoosh", LAND + 0.25, -12, fade_out=0.4)
# 1-8 the face, the fall, the snap
bed("wind", LAND + 0.3, SNAP, -19)
fx("slip", W(34) - 0.12, -9)
fx("slide", W(36) + 0.05, -11, fade_out=0.6, max_len=2.2)
fx("twang", W(36) + 0.1, -10)
fx("twang", W(48) - 0.1, -9)
fx("slide", W(48), -13, fade_out=0.6, max_len=2.0)
fx("strain", W(52), -12, max_len=SNAP - W(52), fade_in=0.4)
fx("snap", SNAP - 0.03, -4)
bed("wind", SNAP + 0.4, W(76) - 0.1, -17)
fx("piano", W(67) + 0.2, -15, fade_out=1.5)
# 9-12 the summit, earlier
bed("wind", W(76) - 0.1, W(115) - 0.1, -23)
fx("cheer", W(76) - 0.1, -14, fade_out=0.5)
fx("cheer", W(105), -17, fade_out=0.5)
fx("stones", W(105) + 0.1, -12, fade_out=0.5)
# 13-16 Zermatt
bed("village", W(115) - 0.1, W(150), -20)
fx("whispers", W(134) - 0.05, -14, fade_in=0.3, fade_out=0.5, max_len=W(150) - W(134) + 0.2)
fx("shutter", W(137) + 0.1, -12)
fx("shutter", W(142) + 0.2, -14)
# 17 the notebook, 18 the inquiry
bed("room", W(150) - 0.1, W(162), -20)
fx("pencil", W(156) - 0.1, -13, fade_out=0.3, max_len=WE(161) - W(156) + 0.4)
fx("stamp", W(170) - 0.03, -6)
# 19-21 the lane, the years, the harbour
fx("door", W(172) - 0.15, -12)
fx("leaves", W(172), -15, fade_out=0.4)
bed("village", W(175) - 0.1, W(181), -22)
fx("whispers", W(175), -20, fade_out=0.5, max_len=2.0)
fx("harbour", W(181) - 0.1, -15, fade_in=0.2, fade_out=0.4, max_len=W(186) - W(181) + 0.3)
# 22-23 the museum: music out, room hum, the crack on "snapped"
bed("hum", W(186) - 0.1, END_BLACK / 30, -22)
fx("snap", W(200) - 0.02, -5)
# end card
fx("tap", (END_BLACK + 17) / 30, -14)

out += db(-3.0) * voice  # voice.wav is already warmed + polished (voice build); house: voice 3 dB lower
peak = np.abs(out).max(); out /= max(1.0, peak / 0.97)
print("bed floor ok:", bed_floor_ok(out, SR))
tmp = os.path.join(HERE, "mix_raw.wav")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", tmp], input=out.astype(np.float32).tobytes(), check=True)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", tmp, "-af", MASTER_AF.replace("I=-14", "I=-16"), "-ar", str(SR), "-t", f"{TOTAL:.4f}", os.path.join(HERE, "mix.wav")], check=True)
os.remove(tmp)
print("mix.wav", TOTAL, "s")
