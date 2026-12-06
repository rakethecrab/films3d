"""Narration polish shared by every short's mix.py.

TTS output stops dead: each pause is digital silence (-90 dB), so every sentence ends in a vacuum. polish() adds
  - a small-room reverb tail (~0.5 s, ~-19 dB) so the last syllable decays instead of switching off, and
  - a very quiet room tone under the whole track so pauses are never pure silence.
duck_gain() ducks music under the voice with a fast attack and a slow release, so the music returns gently after
each sentence instead of jumping up the instant the voice stops.
"""
import numpy as np

_rng = np.random.default_rng(7)


def _smooth(x, n):
    return np.convolve(x, np.ones(n) / n, mode="same") if n > 1 else x


def _fftconv(x, h):
    n = 1 << int(np.ceil(np.log2(len(x) + len(h))))
    return np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(h, n), n)[: len(x)]


def polish(voice, sr, wet_db=-19.0, rt60=0.5, tone_db=-63.0):
    """voice: float32 (N, 2). Returns the polished (N, 2) track, same length."""
    n_ir = int(rt60 * 1.2 * sr)
    t = np.arange(n_ir) / sr
    pre = int(0.012 * sr)
    out = voice.astype(np.float64).copy()
    for ch in range(2):
        ir = _rng.standard_normal(n_ir) * np.exp(-6.9 * t / rt60)
        ir = _smooth(ir, int(sr / 4000))  # darker tail: rolls off the hiss
        ir[: pre] = 0
        ir *= 1 / np.sqrt(np.sum(ir ** 2))
        out[:, ch] += _fftconv(voice[:, ch].astype(np.float64), ir) * 10 ** (wet_db / 20)
    tone = _smooth(np.cumsum(_rng.standard_normal(len(voice))) * 0.02, int(sr / 300))  # brownish rumble
    tone = _smooth(_rng.standard_normal(len(voice)), int(sr / 2500)) + tone / (np.abs(tone).max() + 1e-9)
    tone *= 10 ** (tone_db / 20) / (np.sqrt(np.mean(tone ** 2)) + 1e-12)
    out += tone[:, None]
    return out.astype(np.float32)


def duck_gain(voice, sr, under_db=-16.0, gap_db=-9.0, attack=0.06, release=0.8, rate=1000):
    """Per-sample music gain from the voice envelope: fast attack, slow release."""
    hop = sr // rate
    m = len(voice) // hop
    env = np.sqrt(np.mean(voice[: m * hop].mean(1).reshape(m, hop) ** 2, 1))
    speech = np.clip(env / 0.015, 0, 1)
    ka, kr = np.exp(-1 / (attack * rate)), np.exp(-1 / (release * rate))
    g, y = np.empty(m), 0.0
    for i, s in enumerate(speech):
        k = ka if s > y else kr
        y = k * y + (1 - k) * s
        g[i] = y
    gain_db = gap_db + (under_db - gap_db) * g
    gain = np.interp(np.arange(len(voice)), np.arange(m) * hop + hop / 2, 10 ** (gain_db / 20))
    return gain.astype(np.float32)


# ---------------- house v2 audio (matched to the reference measurements, out/compare/audio) ----------------
# REF: music bed from 0 s to the end ~13-15 dB under the voice, never silent (no pause below -35 dBFS), sentence pauses
# 0.2-0.3 s, warm voice (speech centroid ~570 Hz, 45 % of the energy at 80-250 Hz), SFX ~4-6 dB lower than ours with no
# level jumps on cuts, loudness -14 LUFS / LRA ~2.5 LU / true peak -2 dBTP.
WARM_AF = "bass=g=4.5:f=160:w=0.8,equalizer=f=2200:t=q:w=1.0:g=-2.5"  # ffmpeg -af for the narration (before polish)
MASTER_AF = "acompressor=threshold=-20dB:ratio=2.5:attack=15:release=250:makeup=2,loudnorm=I=-14:TP=-2:LRA=3"
SFX_DB = -5.0      # extra trim on every SFX relative to the v1 levels
MUSIC_UNDER_DB = -14.0


def duck_gain_v2(voice, sr):
    """Music gain for house v2: -14 dB under speech, only -10 dB in the gaps (the bed stays present throughout)."""
    return duck_gain(voice, sr, under_db=-14.0, gap_db=-10.0, attack=0.08, release=0.6)


def cap_pauses(voice, sr, words, max_gap=0.3, keep=0.22):
    """Shorten every gap between words longer than max_gap to `keep` seconds. voice (N, C) float, words [{w,s,e}].
    Returns (voice, words) with the word times shifted to match."""
    import copy
    out, ws, last = [], copy.deepcopy(words), 0
    for i in range(1, len(ws) + 1):
        if i < len(words) and words[i]["s"] - words[i - 1]["e"] <= max_gap:
            continue
        end = words[i - 1]["e"] if i < len(words) else len(voice) / sr
        seg_end = int(round((end + (keep if i < len(words) else 0)) * sr))
        out.append(voice[last:seg_end])
        if i < len(words):
            cut = (words[i]["s"] - words[i - 1]["e"]) - keep
            last = int(round(words[i]["s"] * sr))
            for w in ws[i:]:
                w["s"] -= cut; w["e"] -= cut
    return np.concatenate(out), ws


def bed_floor_ok(mix, sr, floor_db=-35.0, win=0.25):
    """True when no 250 ms window of the mix falls below floor_db (the reference is never silent)."""
    n = int(win * sr)
    m = len(mix) // n
    rms = np.sqrt(np.mean(mix[: m * n].reshape(m, n, -1) ** 2, axis=(1, 2)))
    return bool(np.all(20 * np.log10(rms + 1e-9) > floor_db))
