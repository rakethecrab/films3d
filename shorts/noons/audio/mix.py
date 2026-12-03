# Final mix for "The Day With Two Noons": voice (unchanged), ElevenLabs music bed ducked under the voice,
# ElevenLabs SFX placed on word onsets. Output: mix.wav 48 kHz stereo at the picture's exact length, -14 LUFS.
import json, subprocess, numpy as np, os
SR = 48000
HERE = os.path.dirname(os.path.abspath(__file__))
words = json.load(open(os.path.join(HERE, "../voice/words.json")))
W = lambda i: words[i]["s"]
TOTAL = int(np.ceil((words[-1]["e"] + 0.45) * 30)) / 30
N = int(round(TOTAL * SR))

def load(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).copy()
db = lambda x: 10 ** (x / 20)
out = np.zeros((N, 2), np.float32)
def put(buf, t, gain_db=0.0, fade_out=0.0, max_len=None):
    a = buf * db(gain_db)
    if max_len: a = a[: int(max_len * SR)]
    if fade_out and len(a):
        n = min(len(a), int(fade_out * SR)); a[-n:] *= np.linspace(1, 0, n)[:, None]
    i = int(t * SR)
    if i >= N: return
    a = a[: N - i]; out[i : i + len(a)] += a

voice = load(os.path.join(HERE, "../voice/voice.wav"))[:N]
# music: loop/trim to length, duck under speech (envelope from the voice), -19 dB under speech, -11 dB in gaps
music = load(os.path.join(HERE, "music.mp3"))
if len(music) < N: music = np.concatenate([music, music])[:N]
music = music[:N]
env = np.abs(voice).mean(1)
win = int(0.25 * SR); k = np.ones(win) / win
env = np.convolve(env, k, mode="same")
speech = np.clip(env / 0.02, 0, 1)
gain = db(-11) * (1 - speech) + db(-19) * speech
gain = np.convolve(gain, np.ones(int(0.12 * SR)) / int(0.12 * SR), mode="same")
music *= gain[:, None]
tail = int(1.2 * SR); music[-tail:] *= np.linspace(1, 0, tail)[:, None]
out[: len(music)] += music

S = {n[:-4]: load(os.path.join(HERE, "sfx", n)) for n in os.listdir(os.path.join(HERE, "sfx"))}
# ---- event table (seconds; word onsets from words.json) ----
put(S["tick"], 0.0, -14, fade_out=0.5, max_len=4.7)
put(S["huh"], W(13) - 0.05, -12)
put(S["whoosh"], 4.55, -10)
put(S["bell"], W(32) - 0.03, -8)
put(S["bell"], W(35), -13, fade_out=0.8, max_len=1.8)
put(S["bell"], W(45), -13, fade_out=0.8, max_len=1.8)
put(S["train_charge"], W(53) - 0.2, -9)
put(S["boing"], W(57) - 0.05, -9)
put(S["train_arrive"], W(58) - 0.1, -11, fade_out=0.6)
put(S["huh"], W(76) - 0.05, -12)
put(S["scratch"], W(86) - 0.05, -10)
for i in range(4): put(S["pop"], W(100 + i) - 0.05, -9)
put(S["clunk"], W(111) - 0.03, -8)
put(S["whistle"], W(114), -15)
put(S["ratchet"], W(118) - 0.1, -10)
put(S["bell"], W(122) - 0.03, -7)
put(S["bell_small"], W(129) - 0.03, -10)
put(S["bell_small"], W(130) - 0.03, -9)
put(S["whoosh"], W(133) - 0.2, -12)
put(S["crowd_wave"], W(143) + 0.4, -15, fade_out=1.0, max_len=5.6)
for i in [173, 174, 175, 177]: put(S["crowd_stand"], W(i) - 0.05, -14, max_len=0.7, fade_out=0.2)
put(S["steam_angry"], W(185) - 0.05, -12)
put(S["ratchet"], W(188), -13)
put(S["snore"], W(195) + 0.1, -14, fade_out=0.4, max_len=W(203) - W(195))
put(S["flip"], W(203), -12, max_len=W(207) - W(203) + 0.1, fade_out=0.15)
put(S["gasp"], W(207) - 0.05, -10)
put(S["train_pass"], W(208) - 0.3, -10, fade_out=1.0)

out += voice
peak = np.abs(out).max(); out /= max(1.0, peak / 0.97)
tmp = os.path.join(HERE, "mix_raw.wav")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", tmp], input=out.astype(np.float32).tobytes(), check=True)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", tmp, "-af", "loudnorm=I=-14:TP=-1.5:LRA=7", "-ar", str(SR), "-t", f"{TOTAL:.4f}", os.path.join(HERE, "mix.wav")], check=True)
os.remove(tmp)
print("mix.wav", TOTAL, "s")
