# الطلعة: notes for the next session

Read `docs/PROMPT.md` first. Talk to the owner in Arabic; code, comments and commits in English; push to `main`.

## Decisions (newest last)

- 2026-12-27: The owner asked for a game as close as possible to *Getting Over It*. Controls, weight, journey and tone follow it;
  the map outlines, art, words, sound and name are ours. Never add the original's assets, narration, name or a traced map.
- 2026-12-27: Physics is planck at 120 Hz: two bodies, one wheel joint, one limited force applied equally to both. No assists.
  planck's WheelJoint leaves `m_sAx/m_sBx` undefined with the spring off (NaN everywhere); `world.js` sets them to 0.
- 2026-12-27: Map trouble is fixed in the map, not in the physics. A ledge needs about 2.6 m of clear height over the one below it, or
  the man's head hits it; arms on the mast need 2.35 m.
- 2026-12-27: Save lives in `localStorage['tala.save.1']`. If bodies are added or the map moves a lot, bump the key.
- 2026-12-27: No environment map, so `metalness` is scaled down in `props.js` (true metal read as black).

## After any change

- `src/sim/`: `npm run climb` and `npm run shake` (each well under a minute).
- Anything on screen: `npm run dev`, then `node tools/play.mjs <dir>` (touch, mouse, save, fall, ending) and
  `node tools/look.mjs <dir> 390x844 name:pathIndex` for pictures of any place.
