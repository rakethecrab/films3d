# Final mix for "Pisces III": voice (unchanged), three ElevenLabs music cues (tense bed -> urgent rescue -> warm
# resolution), ducked under the voice, ElevenLabs SFX on word onsets. Output: mix.wav 48 kHz stereo, picture length, -14 LUFS.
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
tense = load(os.path.join(HERE, "music_tense.mp3")); urgent = load(os.path.join(HERE, "music_urgent.mp3")); warm = load(os.path.join(HERE, "music_warm.mp3"))
put(tense, 0.0, 0, fade_out=0.6, max_len=W(74) + 0.3, dst=music)
put(urgent, W(74) - 0.15, 2, fade_out=0.5, max_len=W(101) - W(74) + 0.4, dst=music)
put(warm, W(101) - 0.1, 0, fade_in=0.4, fade_out=0.5, max_len=W(119) - W(101) + 0.2, dst=music)
put(tense, W(119) - 0.05, -2, fade_in=0.1, max_len=TOTAL - W(119), dst=music)
env = np.convolve(np.abs(voice).mean(1), np.ones(int(0.25 * SR)) / int(0.25 * SR), mode="same")
speech = np.clip(env / 0.02, 0, 1)
gain = db(-9) * (1 - speech) + db(-16) * speech
gain = np.convolve(gain, np.ones(int(0.12 * SR)) / int(0.12 * SR), mode="same")
out += music * gain[:, None]

S = {n[:-4]: load(os.path.join(HERE, "sfx", n)) for n in os.listdir(os.path.join(HERE, "sfx"))}
put(S["groan"], 0.0, -11, fade_out=0.8)
put(S["drip"], 1.3, -10)
put(S["breath"], 0.3, -15, fade_out=0.6)
put(S["gauge"], W(9) - 0.08, -8, fade_out=0.3)
put(S["heartbeat"], W(9), -10, fade_out=1.0, max_len=W(23) - W(9))
put(S["rumble"], W(16) - 0.15, -6, fade_out=0.8)
put(S["clang"], W(28) - 0.1, -5)
put(S["rush"], W(30) - 0.15, -8, fade_out=0.4)
put(S["fall"], W(33) - 0.05, -7, fade_out=0.3)
put(S["thud"], W(40) - 0.06, -4)
put(S["powerdown"], W(44) - 0.08, -7)
put(S["buzz"], W(47) - 0.08, -8)
put(S["breath"], W(53), -16, fade_out=0.6)
put(S["drip"], W(62), -12)
put(S["gauge"], W(66), -12, fade_out=0.5); put(S["gauge"], W(68) + 0.4, -13, fade_out=0.5)
put(S["breath"], W(67), -15, fade_out=0.8)
put(S["ice"], W(72) - 0.08, -7)
put(S["horns"], W(74) - 0.08, -8, fade_out=0.5)
put(S["paper"], W(78) - 0.3, -7)
put(S["flip"], W(84) - 0.28, -5)
put(S["whirr"], W(85) - 0.1, -9, fade_out=0.6)
put(S["clunk"], W(96) - 0.16, -4)
put(S["strain"], W(97) - 0.08, -7, fade_out=0.4)
put(S["creak"], W(102), -7)
put(S["gulls"], W(103), -12, fade_out=1.0)
put(S["whoosh"], W(105) - 0.12, -12)
put(S["groan"], W(119) - 0.05, -12, fade_out=0.5)
put(S["drip"], W(121), -12)

out += voice
peak = np.abs(out).max(); out /= max(1.0, peak / 0.97)
tmp = os.path.join(HERE, "mix_raw.wav")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", tmp], input=out.astype(np.float32).tobytes(), check=True)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", tmp, "-af", "loudnorm=I=-14:TP=-1.5:LRA=7", "-ar", str(SR), "-t", f"{TOTAL:.4f}", os.path.join(HERE, "mix.wav")], check=True)
os.remove(tmp)
print("mix.wav", TOTAL, "s")
