# Final mix for "Wojtek" (house v2 audio): warm voice, an ElevenLabs score under it from 0 s to the end (ducked -14 dB
# under speech, -10 dB in gaps, never silent), SFX trimmed by SFX_DB, master compressor + loudnorm -14 LUFS.
import json, subprocess, numpy as np, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../scripts"))
from voicefx import polish, duck_gain_v2, MASTER_AF, SFX_DB, bed_floor_ok
SR = 48000
HERE = os.path.dirname(os.path.abspath(__file__))
words = json.load(open(os.path.join(HERE, "../voice/words.json")))
W = lambda i: words[i]["s"]
E = lambda i: words[i]["e"]
TOTAL = int(np.ceil((words[-1]["e"] + 0.6) * 30)) / 30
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
# ---- score: the whole film, ending on its final chord ----
music = np.zeros((N, 2), np.float32)
put(load(os.path.join(HERE, "music.mp3")), 0.0, 0, fade_out=0.8, dst=music)
mg = duck_gain_v2(voice, SR)
out += music * mg[:, None]

S = {n[:-4]: load(os.path.join(HERE, "sfx", n)) for n in os.listdir(os.path.join(HERE, "sfx")) if n.endswith(".mp3")}
def fx(name, t, g, **kw):
    if name in S: put(S[name], t, g + SFX_DB, **kw)
# 1 hook: harbour, horn on frame 1, whistle as the hand appears
fx("gulls", 0.0, -22, fade_out=1.0, max_len=W(14) - 0.2)
fx("horn", 0.0, -14, fade_out=0.6, max_len=2.0)
fx("whistle", W(4) - 0.15, -12)
# 2 the boy by the road
fx("wind", W(14) - 0.1, -22, fade_in=0.3, fade_out=0.5, max_len=W(33) - W(14))
fx("squeak", W(31), -14)
# 3 vodka-bottle milk, 4 the tent at night
fx("gulp", W(36) - 0.1, -15, fade_out=0.3, max_len=W(42) - W(36))
fx("chuckle", W(40), -17)
fx("snore", W(42) - 0.05, -20, fade_out=0.4, max_len=W(47) - W(42) + 0.1)
fx("yawn", W(45), -16)
# 5 wrestling and beer
fx("laugh", W(47) - 0.05, -18, fade_out=0.4, max_len=W(50) - W(47) + 0.2)
fx("thump", W(48) + 0.05, -12)
fx("pop", W(51) - 0.05, -12)
fx("ahh", W(53) + 0.15, -14, fade_out=0.3)
# 6-7 the spy
fx("crickets", W(54) - 0.1, -24, fade_in=0.2, fade_out=0.4, max_len=W(71) - W(54))
fx("tiptoe", W(56), -15, fade_out=0.3, max_len=W(64) - W(56))
fx("creak", W(64) + 0.05, -13)
fx("scream", W(66) - 0.05, -14)
fx("bubble", W(69), -10)
# 8 the reward
fx("grunt", W(75) + 0.1, -13)
fx("splash", W(79) - 0.1, -15, fade_out=0.3)
fx("cheer", W(79) + 0.2, -19, fade_out=0.5, max_len=W(82) - W(79))
# 9 the orders, 10 no animals, 11 left on the dock
fx("slap", W(84) - 0.08, -10)
fx("drum", W(85) + 0.05, -12)
fx("tap", W(96) - 0.1, -12)
fx("foghorn", W(101), -18, fade_out=0.8)
fx("piano", W(105), -12, fade_out=1.0)
# 12 making him a soldier
fx("typewriter", W(110), -16, max_len=W(117) - W(110) + 0.6, fade_out=0.2)
fx("stamp", W(122) - 0.04, -10)
fx("trumpet", W(123) + 0.05, -14)
# 13 the officer looks up: scratching, silence, one tick
fx("scratch", W(125), -17, max_len=W(136) - W(125), fade_out=0.2)
fx("tick", W(140) + 0.45, -9)
# 14-17 Monte Cassino
fx("shells", W(141), -16, fade_out=0.6)
fx("booms", W(143), -18, fade_out=1.0)
fx("shells", W(145) + 0.1, -15, fade_out=0.5)
fx("haul", W(148), -16, fade_out=0.4)
fx("booms", W(150), -22, fade_out=1.0)
fx("lift", W(160) - 0.1, -12)
fx("march", W(164), -18, fade_out=0.4, max_len=W(175) - W(164))
fx("cheer", W(172), -21, fade_out=0.4)
# 18 corporal and the badge
fx("fanfare", W(179) - 0.05, -14, fade_out=0.6)
fx("shing", W(189) - 0.05, -12)
# 19-20 the zoo
fx("rain", W(192) - 0.1, -24, fade_in=0.4, fade_out=0.8, max_len=W(214) - W(192))
fx("call", W(204) - 0.05, -14)
# 21 the irony: the horn, triumphant now
fx("horn", W(214) - 0.05, -14, fade_out=0.8)
# end card: the subscribe pill is tapped 42 frames before the end
fx("tap", TOTAL - 42 / 30, -14)

# the officer's long beat: total silence under the look-up (music too) for ~0.6 s before the tick
k0, k1 = int((W(139) + 0.1) * SR), int((W(140) + 0.45) * SR)
ramp = np.ones(N, np.float32); ramp[k0:k1] = 0.25
out *= ramp[:, None]

out += db(-3.0) * polish(voice, SR)  # user: voice too loud
peak = np.abs(out).max(); out /= max(1.0, peak / 0.97)
print("bed floor ok:", bed_floor_ok(out, SR))
tmp = os.path.join(HERE, "mix_raw.wav")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", tmp], input=out.astype(np.float32).tobytes(), check=True)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", tmp, "-af", MASTER_AF.replace("I=-14", "I=-16"), "-ar", str(SR), "-t", f"{TOTAL:.4f}", os.path.join(HERE, "mix.wav")], check=True)
os.remove(tmp)
print("mix.wav", TOTAL, "s")
