# Hackathon Game — Rules & Constraints

## The Brief
Build a **retro-styled, educational game** for an office hackathon.

## Hard Constraints (non-negotiable)
- **Browser-playable** — runs in a web browser.
- **Hosted on a webserver** people in the office can connect to and play.
- **Local storage only** — NO backend, NO server-side state. All persistence via `localStorage`.
- **Retro aesthetic** — 80's / 90's / early 00's look & feel.
- **Educational** — must plausibly convince a skeptical dad it has "educational value."

## Judging Criteria
1. **Fun** — is it actually fun to play?
2. **Music & sound effects** — must use audio well.
3. **Educational value** — genuinely educational + fun scores highly.
4. **Beauty** — does it look dope and authentically retro?
5. **Bonus: personal connection** — subject matter that's personally meaningful = extra credit.

## Workflow Advice
- Work **incrementally**. Use git tags / checkpoints so we always have a known-working build.
- Functional `main` branch + feature branches (or tags as checkpoints).
- **A working game is critical.** Better a smaller game that works than an ambitious one that doesn't.

## Demo Format (the finish line)
- Maker demos for **3 minutes**.
- Colleagues open the link and **play for 5 minutes**.
- Group discussion of what was played and liked.

## Deadline Rule
- At finish time **all laptops close** — no further work, no sneaky agentic/mobile continuation. Disqualification risk.
- Translation: leave buffer. Be done *before* the buzzer.

## Tech Implications (derived)
- Static site (HTML/CSS/JS or a lightweight bundler). Must serve over LAN.
- No external runtime backend; CDNs for assets are a grey area — prefer self-contained/local assets to be safe.
- Audio: Web Audio API or bundled chiptune/SFX files.

---

# THE GAME: "SILICON"

A retro boolean-logic puzzler. Build circuits from logic gates to match a target
truth table. Looks like an 80s CRT oscilloscope. Teaches how CPUs are built from
nothing. Personal connection: programming craft.

## Core Loop
1. Player sees: input pins, a target truth table, an available gate palette.
2. Drag gates onto the board.
3. Wire ports together (click output port → click input port).
4. Circuit is evaluated for every input combination.
5. Match the target truth table for ALL rows → level solved.
6. Gate-count "par" gives an optimization score → replayability.

## Educational Ramp (levels)
NOT → AND → OR → NAND → XOR-from-primitives → half-adder → full-adder → 2-bit finale.

## Tech Decisions
- Single static site: HTML + CSS + JS. Canvas-based render.
- Procedural audio (Web Audio API) — synthesized music + SFX, NO asset files.
- localStorage: level progress, best gate-count per level, mute/settings.
- Retro look: phosphor-green CRT, neon cyan/magenta, scanlines, vignette, glowing
  animated wires (electron-flow dots), flicker.
- Self-contained: no CDN, no network deps at runtime.

## Project Structure
- index.html
- css/style.css
- js/audio.js   — Web Audio synth (music + SFX)
- js/levels.js  — level definitions (data-driven)
- js/engine.js  — circuit graph build + truth-table evaluation
- js/render.js  — canvas drawing (gates, wires, CRT fx)
- js/game.js    — state, input handling, main loop
- js/storage.js — localStorage wrapper

## Checkpoints (git tags)
- v0.1 — CRT shell + audio + one playable NOT level (proof of concept)
- v0.2 — full gate set + wiring + eval engine
- v0.3 — all levels + scoring + polish
- v1.0 — demo-ready

## Hosting
`python3 -m http.server 8000` (or node). Share LAN IP:8000 with the office.
