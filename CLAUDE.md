# Pot Luck: notes for the next session

Read `docs/PROMPT.md` first. Talk to the owner in Arabic; code, comments and commits in English; push to `main`.

## Decisions (newest last)

- 2026-12-27: The owner asked for a game as close as possible to *Getting Over It*. Controls, weight, journey and tone follow it;
  the map outlines, art, words, sound and name are ours. Never add the original's assets, narration, name or a traced map.
- 2026-12-27: planck's WheelJoint leaves `m_sAx/m_sBx` undefined with the spring off (NaN everywhere); `world.js` sets them to 0.
- 2026-12-27: Map trouble is fixed in the map, not in the physics. A ledge needs about 2.6 m of clear height over the one below it, or
  the man's head hits it; arms on the mast need 2.35 m.
- 2026-12-27: Save lives in `localStorage['potluck.save.1']`. If bodies are added or the map moves a lot, bump the key.
- 2026-12-27: No environment map, so `metalness` is scaled down in `props.js` (true metal read as black).

- 2026-12-27: **The owner found the first controls terrible.** Causes, measured: swinging in the air shoved the man 1.5 m, the head
  trailed the hand by 76 ms, pushes bounced, gravity was real (floaty), the camera moved with the hammer. Rebuilt with a motor
  joint, gravity 28, no reaction from empty swings, hand speed fed forward. Never go back; `npm run feel` guards it.
- 2026-12-27: **No Arabic or Iraqi theme in the game.** The owner wants British and American characters. All game text is English.
  (Still talk to the owner in Arabic.)

## After any change

- `src/sim/`: `npm run feel`, `npm run climb` and `npm run shake` (each well under a minute).
- Anything on screen: `npm run dev`, then `node tools/play.mjs <dir> phone` and `... mouse` (touch, mouse, save, fall, ending) and
  `node tools/look.mjs <dir> 390x844 name:pathIndex` for pictures of any place.
