# Final mix for "K2, 1954 — No Tent" (house v2 audio): warm voice -3 dB, the ElevenLabs score ducked under it, music OUT on
# "Because" (production doc 9) with only the wind left and one low piano note on "tent"; SFX trimmed by SFX_DB; master -16 LUFS.
import json, subprocess, numpy as np, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../scripts"))
from voicefx import polish, duck_gain_v2, MASTER_AF, SFX_DB, bed_floor_ok
SR = 48000
HERE = os.path.dirname(os.path.abspath(__file__))
words = json.load(open(os.path.join(HERE, "../voice/words.json")))
W = lambda i: words[i]["s"]
E = lambda i: words[i]["e"]
END_BLACK = round((words[-1]["e"] + 0.12) * 30)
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
put(load(os.path.join(HERE, "music.mp3")), 0.0, 0, max_len=W(210) + 0.5, fade_out=0.9, dst=music)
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
# 1-6 the ridge, the cold, the dawn ledge
bed("wind", 0.0, W(42), -17)
fx("crunch", 0.0, -14, fade_out=0.3, max_len=W(14) - 0.1)
fx("gasp", W(20) + 0.1, -14, fade_out=0.3, max_len=W(31) - W(20))
fx("thermo", W(31) + 0.12, -12)
# 7-8 the piazza, the thief
fx("crowd", W(42) - 0.05, -15, fade_out=0.3)
fx("sting", W(50) - 0.02, -11, fade_out=0.6)
fx("slam", W(50) + 0.3, -9)
bed("wind", W(54) - 0.1, W(57), -20)
# 10-12 base camp
bed("camp", W(57) - 0.1, W(79), -19)
fx("buckle", W(76) - 0.02, -9)
# 13-29 the climb, the night, the summit
bed("wind", W(79) - 0.1, W(181), -18)
fx("crunch", W(85), -16, fade_out=0.3, max_len=W(100) - W(85))
fx("echo", W(120) + 0.05, -15, fade_out=0.4)
fx("scrape", W(136) - 0.05, -10, fade_out=0.4)
fx("chop", W(146), -12, fade_out=0.3, max_len=W(152) - W(146))
fx("clock", W(152), -21, fade_out=0.4, max_len=W(163) - W(152))
fx("chatter", W(158) - 0.1, -15, fade_out=0.3, max_len=W(163) - W(158))
fx("pop", W(158) + 0.4, -12, max_len=0.5)
fx("pop", W(160) + 0.45, -12, max_len=0.5)
# 30-35 Italy, the press, the court, the report
fx("cheer", W(183) - 0.1, -16, fade_out=0.5, max_len=W(187) - W(183) + 0.2)
fx("press", W(187) - 0.1, -15, fade_out=0.3, max_len=W(190) - W(187) + 0.1)
fx("crowd", W(190), -24, fade_out=0.3, max_len=1.5)
fx("gavel", W(202) - 0.03, -7)
fx("thud", W(203) + 0.08, -11)
fx("stamp", W(205) - 0.18, -9)
# 36-37 the valve, the masks: wind only, one low piano note on "tent"
fx("squeak", W(210) + 0.15, -12)
bed("wind", W(210) - 0.2, TOTAL, -16)
fx("piano", W(222), -12, fade_out=1.0)
# end card: the subscribe pill is tapped 17 frames into the black
fx("tap", (END_BLACK + 17) / 30, -14)

out += db(-3.0) * voice  # voice.wav is already warmed + polished (voice build); house: voice 3 dB lower
peak = np.abs(out).max(); out /= max(1.0, peak / 0.97)
print("bed floor ok:", bed_floor_ok(out, SR))
tmp = os.path.join(HERE, "mix_raw.wav")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", tmp], input=out.astype(np.float32).tobytes(), check=True)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", tmp, "-af", MASTER_AF.replace("I=-14", "I=-16"), "-ar", str(SR), "-t", f"{TOTAL:.4f}", os.path.join(HERE, "mix.wav")], check=True)
os.remove(tmp)
print("mix.wav", TOTAL, "s")
