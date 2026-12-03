# films3d — 3D cartoon story shorts

Vertical (1080×1920, 30 fps) animated shorts in the "flat 2D characters in a colourful 3D toon world" style:
bean-head cartoon cards, ink-outlined painted 3D sets, lens blur, gliding cameras, one-word captions, narration,
music and SFX. Built on the [claude-animated-shorts](https://github.com/mromidev/claude-animated-shorts) skill
(installed at `.claude/skills/cartoon-3d-short/`), rendered with three.js inside Remotion — no AI video generator.

## Films
| Composition | Source | Notes |
|---|---|---|
| `NoonsShort` | `src/videos/noons/` | **The Day With Two Noons** (65 s): how railroads invented time zones in 1883. Script + sources: `shorts/noons/SCRIPT.md` |
| `BridgeShort` | `src/videos/bridge/` | The skill's original template (needs Kenney CC0 GLBs in `public/bridge/kenney/` for trees/props; renders without them) |

## Pipeline (per film)
1. **Script** — one surprising true story, ~3.5–3.7 words/s, 55–70 s (`shorts/<name>/SCRIPT.md`, facts with sources on top).
2. **Voice** — ElevenLabs TTS *with timestamps* → `voice/voice.wav` + `voice/words.json` (word onsets drive every cut, reaction and caption).
3. **Shot plan** — `story.ts`: shots cut on word onsets, per-shot cameras (smootherstep glides, creeping holds, impact kicks), DOF.
4. **World** — `world.ts` (+ `tex.ts` painted canvas textures, `geo.ts` helpers): every set in one scene, posed per frame.
5. **Cast** — `cast.ts` stage(id, t): who stands where, expressions keyed to words, fx cards (`toon.ts` draws the characters).
6. **Post** — ink pass → lens blur → bloom → neutral tone map → grade (`ink.ts`, `lensblur.ts`, `grade.ts`), captions in `Noons.tsx`.
7. **Sound** — ElevenLabs music + SFX, mixed on word onsets: `python3 shorts/noons/audio/mix.py` → `public/noons/mix.wav` (−14 LUFS).
8. **Render**.

## Commands
```bash
npm install
```
```bash
COMP=NoonsShort node scripts/stills.mjs out/noons/x_ 100,500,900 0.5
```
```bash
npx remotion render src/index.ts NoonsShort out/noons/noons.mp4 --concurrency=4 --gl=angle --codec h264 --crf 17
```
On this Linux container, add `--browser-executable=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell`.
`npm run studio` opens Remotion Studio for live preview.

## Making the next film
Copy `src/videos/noons/` to `src/videos/<name>/`, register it in `src/Root.tsx`, then rewrite `story.ts` (shots/cameras),
`cast.ts` stage() and the sets in `world.ts`. The look modules (`ink`, `lensblur`, `grade`, `shade`, `cardshade`, `toon`, `paint`) are shared as-is.
