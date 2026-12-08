# Generates the Matterhorn "The Rope" SFX (ElevenLabs sound generation through the session proxy) and the score (ElevenLabs music).
import csv, json, os, sys, time, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__))
def post(url, body, out):
    for k in range(6):
        try:
            req = urllib.request.Request(url, data=json.dumps(body).encode(), headers={"xi-api-key": "x", "Content-Type": "application/json"})
            with urllib.request.urlopen(req, timeout=600) as r: open(out, "wb").write(r.read())
            return True
        except Exception as e:
            print("retry", out, e, flush=True); time.sleep(20 * (k + 1))
    return False
if "sfx" in sys.argv:
    for name, prompt, dur in csv.reader(open(os.path.join(HERE, "sfx_list.tsv")), delimiter="\t"):
        p = os.path.join(HERE, "sfx", name + ".mp3")
        if os.path.exists(p): continue
        post("https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128", {"text": prompt, "duration_seconds": float(dur), "prompt_influence": 0.45}, p)
        print("sfx", name, flush=True)
if "music" in sys.argv:
    plan = json.load(open(os.path.join(HERE, "music_plan.json")))
    post("https://api.elevenlabs.io/v1/music?output_format=mp3_44100_192", {"composition_plan": plan, "model_id": "music_v1"}, os.path.join(HERE, "music.mp3"))
    print("music done", flush=True)
