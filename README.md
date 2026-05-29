# SILICON

A retro logic-gate puzzler. Build circuits from AND/OR/NOT/XOR gates to match a
target truth table — and accidentally learn how a CPU is built from nothing.

Looks like a 1983 oscilloscope. Sounds like a chiptune. 100% static, no backend,
saves your progress in `localStorage`.

## Play

```bash
python3 -m http.server 8000 --bind 0.0.0.0
```

Then open `http://<your-lan-ip>:8000` (e.g. `http://192.168.0.14:8000`).

Deep-link straight to a level for demos: `?lvl=0` … `?lvl=7`.

## How to play
- **Drag** a gate from the left palette onto the board.
- **Wire**: click an OUTPUT port (right ▸) then an INPUT port (left ◂).
- **Test**: click the input pins to flip them 0/1 and watch the signal flow.
- **Delete**: right-click a gate or wire.
- **Win**: match every row of the truth table. Beat PAR (fewest gates) for a ★.

## Levels (the educational ramp)
NOT → AND → OR → NAND → XOR-from-scratch → Multiplexer → Half-Adder → Full-Adder.

## Tests
```bash
node /tmp/test-engine.js        # circuit eval + truth-table correctness
node /tmp/test-interaction.js   # pointer handlers / full solve flow
```
