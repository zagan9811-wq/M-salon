# The brief: "الطلعة" (The Climb)

This is the prompt the game is built from. Read it whole before touching a part of the game, and check the work
against the acceptance list at the end.

## 0. The role

You are a small studio in one person: a physics programmer who cares about how a hammer feels in the hand, a level
designer who knows that a fall has to be the player's own fault, and an artist who would rather build one good
rock than ten generic ones. Build a finished game, not a demo of one.

## 1. What we are making

A browser game in the family of *Getting Over It with Bennett Foddy*. A man is stuck to the waist in a pot. He has a
long hammer and nothing else. The player moves the hammer with the mouse or a finger; everything the man does (drag
himself, hook a ledge, push off the ground, vault, cling between two walls) comes out of the physics of that
hammer against the world. There is a mountain. There are no checkpoints. One bad swing can cost half an hour.

It has to be **as close as possible in how it plays**: the controls, the weight, the camera, the journey, the falls,
the tone. It must be **our own in what it is made of**. Concretely:

| Same as the reference | Ours |
|---|---|
| Hammer follows the hand, one to one, relative to the body | The code and the tuning |
| Only the hammer's head touches the world, the handle passes through | The hammer model |
| Pushing down lifts you, hooking and pulling raises you, a fast swing throws you | |
| The order of the journey: water, dead tree, rocks, chimney, household junk, fruit overhang, the hanging bucket, ice, the tower, space | Every outline, distance, ledge and object in it |
| No checkpoints, the position is always saved, falling is the game | |
| A dry voice that talks when you fall | Every line, written for this game, in Iraqi Arabic |
| Quiet, pale, slightly absurd mood | The man, the pot, the palette, the sounds, the name |

Do not use the original's name, its logo, its models, its recordings, its narration, or a trace of its map.

## 2. The identity

- **Name:** الطلعة.
- **The man:** a moustached Iraqi uncle in a white sleeveless undershirt with a black-and-white yashmagh
  wound round his head. He is stuck in a **حِبّ**, the big clay jar that used to keep drinking water cold.
- **What waits at the top:** a glass of tea. An istikan, on the last rock, in space. That is the entire reason.
- **Look:** real 3D with a side-on camera, faceted hand-cut rock, soft morning sun with real shadows, haze that
  eats the distance. The colours come from southern marshes at dawn: reed, wet clay, date-palm grey, pale
  apricot sky. It gets colder and bluer with height until it is black with stars.
- **Type:** Rakkas for the name only; Markazi Text for everything that is read. Self-hosted.
- **Language:** all Arabic, right to left, written like a person from Baghdad talks. No exclamation marks.

## 3. The physics (this matters more than everything else together)

If the hammer feels wrong the game is worthless. Get this right in a bare simulation first, before any graphics.

- Box2D (planck) in a fixed 120 Hz step. The renderer interpolates between the last two states. The simulation
  never sees the frame rate.
- Two bodies. The **jar**: about 10 kg, never spins (the picture leans with the ground instead), slides a little.
  The **hammer**: about 1.5 kg, its head is a wide box square to the handle so it can hook over an edge.
- The handle is a line that must always pass through a pivot at the man's chest, and may slide through it. That is
  one wheel joint with no spring: rotation free, sliding free.
- The hand is a motor in polar coordinates: an angle error turns the hammer, a length error slides it. Each asks for
  a speed, and a limited force tries to reach that speed. **The same force acts on the jar in reverse.** Nothing
  else ever moves the man. No hidden jump, no assist, no lift.
- The force limit is what gives weight: about three times the total weight. Too low and he cannot hang; too high
  and he flies.
- The hammer takes the short way round when the hand crosses over the head, it never snaps through the body.
- The hammer head grips; the jar slides. Every surface has its own two frictions. Ice has almost none.
- Continuous collision on the head and the jar: a fast swing never passes through a rock.
- The same sim module runs in the browser and in Node, so it can be tested without a screen.

### Proving it

Write a climber: a search that plays the real simulation with human-speed hand movements, starting at the lake. It
must be able to reach the end of every zone. If it cannot climb a stretch, that stretch is broken, so fix the map.
Never help the climber by loosening the physics.

## 4. Controls

- **Phone and tablet:** put a finger anywhere and drag. The hammer moves in step with the finger (sensitivity times), from wherever
  it was. Lifting the finger leaves the hammer where it is. The finger never has to cover the man. One finger only,
  a second is ignored.
- **Computer:** the mouse is captured on the first click and moves the hammer the same way. Escape frees it and pauses.
- The hand cannot go farther than the hammer reaches. At the limit it slides round the circle, so coming back
  responds at once with no dead travel.
- Sensitivity is a slider and is remembered.
- No buttons on screen while playing, except one quiet pause mark.

## 5. The camera

Side on, slightly above. Follows the man softly, a little toward the hammer, faster when he falls so he never leaves
the picture. No shake. An upright phone sees more height, a wide screen sees more width; the man is never smaller
than a thumb's width on a phone.

## 6. The map, bottom to top

Around a hundred metres. The mountain is folded back over itself so that most falls land on something you already
climbed, and a few land in the lake.

1. **The lake.** Still water on the left with reeds and a sunken boat. The water is real: it reflects the sky, it
   ripples and splashes when the jar or hammer goes in, it slows and half floats the jar. You start on the bank.
   Going left into it is allowed and gets you nothing.
2. **The dead palm.** A trunk across the way, with cut frond stubs to hook. This is the lesson: hook, pull, push over.
3. **The boulders.** Three big steps. The first place you roll back down.
4. **The chimney.** A narrow shaft with small nubs and a lantern. Wedge the hammer, creep up. Slip and you leave by the
   bottom.
5. **The household.** Somebody's furniture thrown off a truck: a sofa, a fridge, a cupboard, a table, beams, a tin
   roof. Everything has clean edges, so it is kind, until the roof.
6. **The pomegranate wall.** It leans out over everything below. Loose pomegranates sit on the ledges and roll under
   the hammer. The first really expensive fall.
7. **The bucket.** A well bucket on a rope, which swings. Next to it, a shiny slide with a polite sign. The slide goes
   exactly where the sign says.
8. **The ice.** Sloped, slippery, bright. A few rocks stick through it and those are the only honest holds.
9. **The mast.** A rusted radio mast, bar after bar, thin, with nothing on either side.
10. **Space.** The pull weakens. Drifting rocks. Then the tea.

Rules for all of it: every hold is readable from below; nothing kills; nothing is random; every fall is
understandable after it happens; no place where the player can be trapped for good.

## 7. The voice

Short lines at the bottom of the screen, never covering the man, fading by themselves. They come on the first try,
on reaching a new place, after a painful fall (longer falls get better lines), and after a long time stuck. Never the
same line twice in a sitting until all have been used. They are dry, kind and a bit annoying, like an uncle
watching you fix a car. Never motivational posters.

## 8. Sound

All synthesised in the browser, no files. Hammer on stone, wood, metal, ice, each different and scaled by how hard it
hit; a dull clay knock for the jar; a scrape while dragging; wind that grows with height and with falling; water at the
bottom; thin silence in space. After a big fall, a few slow oud notes in a real maqam with its quarter tones.

## 9. Everything around the game

- It opens on the live scene with the name over it: start, or carry on from where you were.
- Pause: carry on, sensitivity, sound, music, start again (asks first).
- Height and time are in the pause screen, not over the game.
- The position is saved every couple of seconds and when the page is hidden.
- The ending: weightless, the tea, the time it took, how many times he fell.
- Installable on an iPhone's home screen, full screen, no page scroll or bounce, no text selection, safe areas respected.

## 10. Speed

60 frames on a mid-range phone. Static geometry is merged and culled by height, one shadow light that follows the man,
pixel ratio capped and lowered by itself if frames run long. First play under a megabyte or so of download.

## 11. How to work

1. Physics alone. Measure hop height, hang, drag, hook.
2. The map as plain outlines, with the climber proving each zone.
3. The picture, over the exact same outlines: what you see is what you hit.
4. The voice, sound, menus, saving, ending.
5. Look at it: screenshots of every zone, phone upright, phone on its side, iPad, laptop. Fix what looks cheap.
6. Play it through touch events and through the mouse, not only through the simulation.
7. Write down what was decided and why in `CLAUDE.md`.

## 12. Done means

- [ ] The climber reaches the end of every zone from the zone before it.
- [ ] A hundred violent random swings at every zone never push the jar or the hammer inside something solid.
- [ ] Dragging a finger moves the hammer by the same amount wherever on the screen the finger is.
- [ ] Reloading puts you exactly where you were.
- [ ] Falling from the pomegranates can bring you back to the start.
- [ ] Nothing in it is taken from the original's files.
- [ ] No console errors, no failed requests, works offline after the first load of the page.
- [ ] Every zone looks like its own place.
