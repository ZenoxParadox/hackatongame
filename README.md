# SILICON

A retro logic-gate puzzler. Flip **switches**, wire up **logic gates**, and make the
**lamp** do what each *case* needs — and accidentally learn how a CPU is built from
nothing, all the way up to a working binary adder.

Looks like a 1983 oscilloscope. Sounds like a chiptune. Opens with an absurd
dragons-and-explosions cinematic for a game where you... drag wires. 100% static,
no backend — progress, best times and audio settings live in `localStorage`.

## Run it / host it on the office network

```bash
cd /Users/killian/IdeaProjects/hackatongame
python3 -m http.server 8000 --bind 0.0.0.0
```

- On this machine: **http://localhost:8000**
- For colleagues on the LAN: **http://192.168.0.14:8000**
  (that's this machine's current IP — double-check on the day, DHCP can change it:
  `ipconfig getifaddr en0`)

The page sends no-cache headers and versioned assets, so a normal reload always
pulls the latest build.

### Handy deep-links (for the demo)
- `?lvl=0` … `?lvl=8` — jump straight to a level
- `?cine` — replay the cinematic intro
- `?how` — the illustrated How-To-Play
- `?menu` — skip to the main menu

## How to play
- **Switches** (left): click to flip them ON/OFF.
- **Wire**: click one ◉ port, then another, to run a wire. A *glowing* wire
  carries a 1 (ON); a dim wire is 0 (OFF).
- **Gates**: drag from the left palette onto the board to transform signals.
  Right-click a gate or wire to delete it.
- **THE GOAL** (top strip): each case shows the lamp state it wants (● ON / ○ OFF).
- **▶ RUN**: tests your circuit against every case one-by-one (the test-runner
  animation). All green = solved.
- A **fuse** burns down along the bottom — beat the clock. Beat **PAR** (fewest
  gates) and your **best time** for bragging rights.

## The educational ramp (9 levels)
CONNECT → INVERTER → AND → OR → NAND → XOR-from-scratch → MULTIPLEXER →
HALF-ADDER → FULL-ADDER.

## Project layout
```
index.html        screens + script/style includes (cache-busted ?v=N)
css/style.css     CRT / retro styling
js/storage.js     localStorage (progress, best times, audio prefs)
js/audio.js       procedural Web Audio (chiptune + SFX, no asset files)
js/levels.js      level definitions (truth-table fn, gates, par, time)
js/engine.js      circuit graph build + per-case verification
js/fx.js          particles / screen shake / flash
js/render.js      all canvas drawing (board, case strip, fuse, how-to)
js/game.js        state, input, screen flow, RUN sweep, cinematic, main loop
assets/fonts/     bundled Press Start 2P (no runtime network deps)
```

## Tests
```bash
node tests/engine.test.js        # circuit eval + per-case correctness
node tests/interaction.test.js   # pointer handlers + full RUN-to-win flow
node tests/solvable.test.js      # every level is completable with its gates
node tests/cinematic.test.js     # cinematic plays every act without throwing
```
