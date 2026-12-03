# Pisces III (≈46 s, 1080x1920)

Script supplied by the user (124 words). Story: on 29 Aug 1973 the mini-sub Pisces III sank 480 m to the floor of the
Atlantic off Ireland after its aft compartment flooded. Roger Mallinson and Roger Chapman spent ~76 hours in the
1.8 m steel sphere, conserving air, before the robot sub CURV-III helped attach a line and they were winched up, with
about 12 minutes of air left.

- Voice: ElevenLabs (voice "Mike", eleven_multilingual_v2, speed 1.0, with short breaks) → `voice/voice.wav`, `voice/words.json`.
- Music: three ElevenLabs cues (tense → urgent rescue → warm), SFX: 22 ElevenLabs sound effects (`audio/sfx_list.tsv`).
- Mix: `python3 audio/mix.py` → `audio/mix.wav` (copied to `public/pisces/mix.wav`), −14 LUFS.
- Picture: `src/videos/pisces/` (composition `PiscesShort`), 21 shots keyed to word onsets in `story.ts`.
- Render: `scripts/render_chunks.sh PiscesShort out/pisces/full 1381 public/pisces/mix.wav 200`.
