# Pot Luck

A man in a pot, a hammer, and a mountain. A browser game about climbing and falling, in the family of
*Getting Over It with Bennett Foddy*, with its own code, map, art, sound and words.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build && npm start
```

- `docs/PROMPT.md`: the brief the game is built from.
- `src/sim/`: the physics and the map, no graphics. Runs in Node too.
- `src/render/`: the picture, made from the same outlines.
- `npm run feel`: measures the hammer against the numbers it has to meet.
- `npm run climb`: an automatic climber that must get up every stretch of the map.
- `npm run shake`: violent random swings everywhere; nothing may pass through stone.

Railway: deploy the `main` branch. `railway.json` has the rest, no variables needed.
