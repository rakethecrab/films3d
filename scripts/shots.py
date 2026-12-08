#!/usr/bin/env python3
"""Shot-by-shot pipeline: contact sheet first, then render only the shots that changed.

  python3 scripts/shots.py preview <Comp> <story.ts> <outdir>            # stills + labelled contact sheet (~5 min)
  python3 scripts/shots.py render  <Comp> <story.ts> <outdir> <mix.wav> [--force 3,7] [--all]
  python3 scripts/shots.py mux     <outdir> <mix.wav>                    # audio-only change: re-attach, no render

How "changed" is decided: `render` first takes 3 fingerprint stills per shot (start / middle / end). A shot is
re-rendered when it has no clip yet, its frame range moved, or any fingerprint still differs from the stills taken
when its clip was last rendered. Unchanged shots keep their clip; the film is stitched with a stream copy.
"""
import json, os, shutil, subprocess, sys
from PIL import Image, ImageChops, ImageDraw, ImageFont, ImageStat

CHROME = os.environ.get("CHROME", "/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell")
THRESH = float(os.environ.get("SHOT_DIFF", "0.6"))  # mean abs pixel diff (0-255) that counts as a change
FPS = 30


def sh(cmd, **kw):
    print("+", cmd if isinstance(cmd, str) else " ".join(cmd), flush=True)
    subprocess.run(cmd, check=True, shell=isinstance(cmd, str), **kw)


def shots_of(story, out):
    """Evaluate the composition's story.ts with esbuild and return SHOTS [{id,a,b,...}]."""
    js = os.path.join(out, "_story.cjs")
    sh(["npx", "esbuild", story, "--bundle", "--platform=node", "--format=cjs", "--log-level=error", f"--outfile={js}"])
    res = subprocess.run(["node", "-e", f"process.stdout.write(JSON.stringify((m => m.CLIPS || m.SHOTS)(require('{os.path.abspath(js)}'))))"],
                         check=True, capture_output=True, text=True)
    return json.loads(res.stdout)


def bundle(out):
    b = os.path.join(out, "bundle")
    shutil.rmtree(b, ignore_errors=True)
    sh(["npx", "remotion", "bundle", "src/index.ts", "--out-dir", b, "--log", "error"])
    return b


def fp_frames(s):
    a, b = s["a"], s["b"]
    return [min(a + 3, b - 1), (a + b) // 2, max(a, b - 4)]


def stills(comp, serve, prefix, frames, scale="0.5"):
    env = dict(os.environ, COMP=comp, SERVE_URL=serve)
    sh(["node", "scripts/stills.mjs", prefix, ",".join(map(str, frames)), scale], env=env)


def sheet(shots, pdir, path):
    w, h = 270, 480
    cols = 6; rows = (len(shots) + cols - 1) // cols
    im = Image.new("RGB", (cols * w, rows * (h + 34)), (20, 20, 24))
    d = ImageDraw.Draw(im)
    try:
        font = ImageFont.truetype("public/pisces/Inter-ExtraBold.otf", 22)
    except OSError:
        font = ImageFont.load_default()
    for i, s in enumerate(shots):
        x, y = (i % cols) * w, (i // cols) * (h + 34)
        im.paste(Image.open(f"{pdir}/f{fp_frames(s)[1]}.jpg").convert("RGB").resize((w, h)), (x, y + 34))
        t = s["a"] / FPS
        d.text((x + 8, y + 5), f"#{s['id']}  {int(t // 60)}:{t % 60:04.1f}", fill=(255, 255, 255), font=font)
    im.save(path, quality=88)


def preview(comp, story, out, serve=None):
    os.makedirs(out, exist_ok=True)
    shots = shots_of(story, out)
    serve = serve or bundle(out)
    pdir = os.path.join(out, "preview")
    shutil.rmtree(pdir, ignore_errors=True); os.makedirs(pdir)
    stills(comp, serve, f"{pdir}/f", sorted({f for s in shots for f in fp_frames(s)}))
    json.dump(shots, open(f"{pdir}/shots.json", "w"), indent=1)
    sheet(shots, pdir, f"{out}/contact_sheet.jpg")
    print("SHEET", f"{out}/contact_sheet.jpg")
    return shots, serve


def differs(a, b):
    if not os.path.exists(b):
        return True
    ia, ib = Image.open(a).convert("RGB"), Image.open(b).convert("RGB")
    return ia.size != ib.size or sum(ImageStat.Stat(ImageChops.difference(ia, ib)).mean) / 3 > THRESH


def mux(out, mix):
    clips = sorted(f for f in os.listdir(f"{out}/shots") if f.endswith(".mp4"))
    # join the raw H.264 streams and re-stamp at 30 fps, so clips with different timebases can't open gaps
    raw = f"{out}/video_raw.h264"
    with open(raw, "wb") as fh:
        for c in clips:
            fh.write(subprocess.run(["ffmpeg", "-v", "error", "-i", f"{out}/shots/{c}", "-c", "copy", "-bsf:v", "h264_mp4toannexb",
                                     "-f", "h264", "-"], check=True, capture_output=True).stdout)
    sh(["ffmpeg", "-v", "error", "-y", "-r", str(FPS), "-i", raw, "-c", "copy", f"{out}/video_silent.mp4"])
    os.remove(raw)
    n = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v", "-show_entries", "stream=nb_frames", "-of", "csv=p=0",
                        f"{out}/video_silent.mp4"], check=True, capture_output=True, text=True).stdout.strip()
    dur = f"{int(n) / FPS:.4f}"
    sh(["ffmpeg", "-v", "error", "-y", "-i", f"{out}/video_silent.mp4", "-i", mix, "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy",
        "-af", "apad", "-c:a", "aac", "-b:a", "192k", "-t", dur, f"{out}/final.mp4"])
    print("FINAL", f"{out}/final.mp4")


def render(comp, story, out, mix, force=(), every=False):
    shots, serve = preview(comp, story, out)
    sdir = f"{out}/shots"; os.makedirs(sdir, exist_ok=True)
    ids = {s["id"] for s in shots}
    for f in os.listdir(sdir):  # clips of shots that no longer exist
        if f.endswith(".mp4") and int(f[1:4]) not in ids:
            os.remove(f"{sdir}/{f}")
    todo = []
    for s in shots:
        clip, meta = f"{sdir}/s{s['id']:03d}.mp4", f"{sdir}/s{s['id']:03d}.json"
        old = json.load(open(meta)) if os.path.exists(meta) else None
        fp = [(f"{out}/preview/f{f}.jpg", f"{sdir}/s{s['id']:03d}_fp{k}.jpg") for k, f in enumerate(fp_frames(s))]
        if every or s["id"] in force or not os.path.exists(clip) or not old or (old["a"], old["b"]) != (s["a"], s["b"]) \
                or any(differs(n, o) for n, o in fp):
            todo.append((s, clip, meta, fp))
    print(f"RENDER {len(todo)}/{len(shots)} shots:", [s["id"] for s, *_ in todo], flush=True)
    for s, clip, meta, fp in todo:
        for attempt in range(3):
            r = subprocess.run(["npx", "remotion", "render", serve, comp, clip, f"--frames={s['a']}-{s['b'] - 1}", "--concurrency=4",
                                "--gl=angle", f"--browser-executable={CHROME}", "--codec", "h264", "--crf", "17", "--muted",
                                "--timeout=180000", "--log", "error"])
            if r.returncode == 0:
                break
        else:
            sys.exit(f"shot {s['id']} failed")
        for n, o in fp:
            shutil.copy(n, o)
        json.dump(s, open(meta, "w"))
        print("done shot", s["id"], flush=True)
    mux(out, mix)


if __name__ == "__main__":
    cmd, *a = sys.argv[1:]
    if cmd == "preview":
        preview(*a[:3])
    elif cmd == "mux":
        mux(*a[:2])
    elif cmd == "render":
        force = set()
        if "--force" in a:
            force = {int(x) for x in a[a.index("--force") + 1].split(",")}
        render(*a[:4], force=force, every="--all" in a)
    else:
        sys.exit(__doc__)
