# House style v2 (from the reference comparison, out/compare/*)

Start every new short by copying this folder (`src/videos/house/`) to `src/videos/<name>/`, then rename `HouseTest`
and register the new composition in `src/Root.tsx`. The story in story.ts / world.ts / cast.ts here is Betty's test scene; replace it.

## 1. Look (already set in this folder)
- Bright, soft grade: median luma ~0.55, black level ~0.10 (`grade.ts` GRADE_DAY2), no vignette.
- Saturation about half of v1 (median ~0.26). Pick earthy albedos: olive, khaki, tan, dusty blue. Avoid pure yellow, red or navy.
- Soft cel shadows: shade = same hue, 25-35 % darker (`lights.ts` raises every preset's shade to ~0.48 x lit).
- Ink #1f1715, ~6 px at 1080 wide, the same near and far, no fog tint (`ink.ts`).
- No depth-of-field blur and no bloom (`House.tsx` toggles). Backgrounds are as sharp as the characters.
- Busy, bright sets: layered painted backdrops (mountains, clouds, sun disc), many props, crowds. Keep dark shots to under 15 % of the film.

## 2. Framing and casting (per story: follow when writing story.ts and cast.ts)
- A character is on screen in >= 90 % of shots. Replace empty prop or set shots with a character in the scene, and cap inserts (dial, sign) at about 1 in 10 shots.
- Shot sizes: about 45 % medium two-shots with full or knee-up bodies, 30 % wide, 25 % close-up.
- Character height is 30-60 % of the frame. Head width is at most ~35 % of the frame width, with ~8 % headroom and the ground visible.
- Use 2-6 characters per shot by default, plus at least one crowd shot of 20+ characters with varied faces and expressions.

## 3. Characters (already set in toon.ts)
- Head is ~0.40 of body height (BUILD), white eyes with pupils, blush, open mouths with teeth on any reaction, white gloved hands, chest pockets on jackets, charcoal #231B1D outline of even weight.
- Change the expression or gesture on every key word. Use `wave`, `headTilt`, `tilt` and walk cycles; never hold a frozen face for more than ~1 s.

## 4. Editing
- Cut every ~1.35 s on average, never hold a shot longer than 2.5 s, ~4.6 words per shot.
- ~25 % of cuts are 6-frame transitions: `TRANS` in story.ts (`slide` = push wipe, `whip` = blurred whip pan), keyed by the incoming shot id. The rest are hard cuts.
- Camera: locked holds with a slow push-in of ~10 % per shot (`pushIn(id, t, pos, look, fov, roll)` in story.ts) instead of constant glides.
- No camera shake or light flicker. The one big impact gets a 3-frame white flash (`FLASH_AT`).

## 5. Audio (scripts/voicefx.py, house v2 section)
- Narration: pass it through `WARM_AF` (ffmpeg), then `polish`. Cap pauses with `cap_pauses(..., max_gap=0.3, keep=0.22)` before the STT word timings are used for the picture. Keep the 1.3x speed.
- Music bed from 0 s to the end, ducked with `duck_gain_v2` (-14 dB under speech, -10 dB in gaps). `bed_floor_ok(mix)` must be True: never below -35 dBFS.
- SFX ~5 dB lower than v1 (`SFX_DB`), about 7 per 10 s, with no level jumps on cuts.
- Master with `MASTER_AF`: -14 LUFS, LRA 3, true peak -2 dBTP.

## 6. Script and captions: the user writes these.

## 7. Backgrounds and detailing (user notes from Wojtek, apply to every film)
- No empty space: zoom in or change the angle until the frame is filled. Every shot needs one clear central figure; recompose any shot that lacks one.
- Texture everything: painted mountains (`mountainHD`: shaded faces, strata, ink ridges, scrub, snow caps), never flat cones.
- Ground is never one repeating tile: `groundHD` at tile 7 with repeat 1 (UVs already tile; don't double-repeat), soft `macro` overlays, plus `clutter` (pebbles, tufts, rocks) and props (sandbags, crates, kit) to break it up.
- Skies are always detailed: painted cloud streaks (`streakHD`) placed around the camera, sun disc by day, moon and stars at night. Interiors get detailed walls instead.
- Characters must pop from the background: strong card side-shading (`cardshade.ts` GRAD_K 9, GRAD_KB 3.4, head cap 0.55).
- Check props near characters: nothing intersecting (bear in a table, tables overlapping), no stray specks on characters.
- Cameras stay inside interior walls; keep the camera low enough (the user often asks to pull it down).
- Always send a contact sheet before a full render; change shots without re-rendering everything (`scripts/shots.py`).
- No slide or whip transitions: fast full-frame motion strobes ("flickers back and forth"). Use 10-frame dissolves.
- Camera glides are speed-capped in `keyed()` (22 % of the viewing distance per second, aim 35 %, zoom 18 deg/s) and always smootherstep; no snap zooms.
- Voice sits 3 dB lower than v2 (user: too loud); master at -16 LUFS.
- **No camera roll/tilt at all.** Animated dutch tilts (even ±2°) read as the whole frame shaking (user, Wojtek).
