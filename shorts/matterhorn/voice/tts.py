# Matterhorn narration: ElevenLabs eleven_v3 (text-to-dialogue, one speaker), the channel voice used for Wojtek + Virginia.
import json, os, sys, time, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__))
text = open(os.path.join(HERE, "../script_tts.txt")).read().strip()
VOICE = "r1KmysJdVYZjJCm4mL3b"  # Jessica
for k in sys.argv[1:]:
    out = os.path.join(HERE, f"take{k}_raw.mp3")
    body = {"inputs": [{"text": text, "voice_id": VOICE}], "model_id": "eleven_v3", "settings": {"stability": 0.5}}
    req = urllib.request.Request("https://api.elevenlabs.io/v1/text-to-dialogue?output_format=mp3_44100_128", data=json.dumps(body).encode(),
                                 headers={"xi-api-key": "x", "Content-Type": "application/json"})
    for a in range(4):
        try:
            with urllib.request.urlopen(req, timeout=600) as r: open(out, "wb").write(r.read()); break
        except Exception as e: print("retry", e, getattr(e, "read", lambda: b"")()[:300]); time.sleep(10)
    print(out, os.path.getsize(out))
