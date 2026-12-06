# Final mix for "Virginia Hall" (house v2 audio): warm voice, an ElevenLabs score under it from 0 s to the end (ducked -14 dB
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
# 1-4 Lyon: rain, her uneven step-tock, boots behind; the tap on Cuthbert
fx("rain", 0.0, -20, fade_out=0.6, max_len=W(20) - 0.1)
fx("steps", 0.0, -13, fade_out=0.3, max_len=W(12))
fx("boots", 0.8, -22, fade_out=0.5, max_len=W(12) - 0.8)
fx("tok", W(17), -11)
fx("piano", W(19), -16, fade_out=0.8)
# 5 the forest memory, 6-8 the State Department
fx("birds", W(20) - 0.1, -24, fade_in=0.2, fade_out=0.5, max_len=W(31) - W(20))
fx("clock", W(31) - 0.1, -20, fade_out=0.3, max_len=W(45) - W(31))
fx("slide", W(33), -14)
fx("thunk", W(43) - 0.04, -8)
# 9-10 the train
fx("train", W(45) - 0.1, -18, fade_in=0.2, fade_out=0.4, max_len=W(59) - W(45))
fx("whistle", W(47), -20, fade_out=0.6)
# 11-12 the Gestapo office
fx("pin", W(63), -10)
fx("strings", W(66), -16, fade_out=0.8)
# 13-16 the market
fx("market", W(71) - 0.1, -22, fade_in=0.2, fade_out=0.4, max_len=W(98) - W(71))
fx("steps", W(78), -15, fade_out=0.3, max_len=W(86) - W(78))
fx("heartbeat", W(86) - 0.05, -12, fade_out=0.4, max_len=W(97) - W(86) + 0.3)
fx("exhale", W(97) + 0.05, -14)
# 17-19 networks, pilots, Morse
fx("whisper", W(98), -22, fade_out=0.4, max_len=W(102) - W(98))
fx("creak", W(102) - 0.05, -13)
fx("morse", W(105) + 0.1, -16, fade_out=0.3, max_len=W(110) - W(105))
# 20-21 France falls
fx("drumroll", W(110), -16, fade_out=0.3, max_len=W(116) - W(110))
fx("march", W(116), -18, fade_out=0.5, max_len=W(119) - W(116))
# 22-24 the Pyrenees, 25-26 the hut message
fx("wind", W(119) - 0.1, -18, fade_in=0.2, fade_out=0.5, max_len=W(132) - W(119))
fx("crunch", W(128), -13, fade_out=0.3, max_len=W(132) - W(128))
fx("fire", W(132) - 0.1, -22, fade_out=0.4, max_len=W(146) - W(132))
fx("morse", W(136), -17, fade_out=0.3, max_len=1.5)
fx("typewriter", W(138), -18, fade_out=0.3, max_len=W(146) - W(138))
# 27-30 London's reply, she laughs
fx("typewriter", W(156), -16, fade_out=0.2, max_len=W(160) - W(156))
fx("laugh", W(161) + 0.05, -12, fade_out=0.3)
# 31 Spain, 32 the beach
fx("brass", W(167) - 0.05, -14, fade_out=0.6)
fx("waves", W(168) - 0.1, -20, fade_in=0.2, fade_out=0.4, max_len=W(174) - W(168))
# 33-34 the disguise
fx("brush", W(175), -16, fade_out=0.3)
fx("shuffle", W(181), -16, fade_out=0.3, max_len=W(187) - W(181))
# 35-37 goats, trucks, the barn radio
fx("goats", W(187) - 0.1, -18, fade_out=0.4, max_len=W(192) - W(187) + 0.3)
fx("trucks", W(190) - 0.1, -18, fade_in=0.2, fade_out=0.5, max_len=W(192) - W(190) + 0.4)
fx("hay", W(192), -14)
fx("morse", W(193), -17, fade_out=0.3, max_len=W(197) - W(193))
# 38-40 the medal
fx("clock", W(197) - 0.1, -22, fade_out=0.4, max_len=W(201) - W(197))
fx("gust", W(201), -16)
fx("shing", W(211) - 0.05, -11)
fx("steps", W(220), -18, fade_out=0.8, max_len=2.5)
# end card: the subscribe pill is tapped 42 frames before the end
fx("tap", TOTAL - 42 / 30, -14)

out += db(-3.0) * voice  # voice.wav is already warmed + polished (voice build)  # user: voice too loud
peak = np.abs(out).max(); out /= max(1.0, peak / 0.97)
print("bed floor ok:", bed_floor_ok(out, SR))
tmp = os.path.join(HERE, "mix_raw.wav")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", tmp], input=out.astype(np.float32).tobytes(), check=True)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", tmp, "-af", MASTER_AF.replace("I=-14", "I=-16"), "-ar", str(SR), "-t", f"{TOTAL:.4f}", os.path.join(HERE, "mix.wav")], check=True)
os.remove(tmp)
print("mix.wav", TOTAL, "s")
