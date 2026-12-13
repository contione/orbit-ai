# Repository Guidelines

## Project Structure & Module Organization

Orbit AI shares game logic between the browser (`index.html` and `web.js`) and WeChat (`mini/game.js`). Keep platform-specific APIs in those entry points.

- `mini/arena.js` runs the 60 Hz simulation, bot decisions, and collisions.
- `mini/runtime.js` handles input, game state, audio, and saved scores.
- `mini/paint.js`, `lobby.js`, `field.js`, `panels.js`, and `scenery.js` draw the Canvas interface and arena.
- `mini/assets/` holds images and music. Match each skin's unique lowercase ID in `mini/catalog.js` to a transparent 192 × 192 PNG at `mini/assets/icons/<id>.png`. Preserve attribution in `ICONS.md`.

## Build, Test, and Development Commands

No build or dependency installation is needed. Open `index.html` directly, or import `mini/` into WeChat DevTools as a Mini Game. Run these commands from the repository root.

- `rtk npm start` serves the game at `http://127.0.0.1:4179/`. Set `PORT` to change the port.
- `rtk npm test` runs the full Node.js test suite.
- `rtk node --test test/controls.test.js` runs only the input tests.
- `rtk node tools/sounds.js` regenerates `clips.js` after sound effect changes. Edit the generator directly.

GitHub Pages publishes the repository root. Keep asset paths relative so offline play and project URLs both work.

## Coding Style & Naming Conventions

Use two-space indentation, single quotes, camelCase identifiers, and no trailing semicolons. Match nearby spacing. No formatter or linter is configured. Preserve guarded CommonJS exports in shared scripts so browsers can load them directly.

## Testing Guidelines

Use `node:test` and `node:assert/strict` in `test/<feature>.test.js`. Name tests after observable behavior. For simulation regressions, inject seeded randomness and advance in 1/60-second steps as in `test/arena.test.js`. No coverage threshold is configured.

WeChat tests use mocks. Verify changes to rendering, keyboard input, or audio on a real device.

## Commit & Pull Request Guidelines

Follow recent history with imperative subjects such as “Add directional aiming, movable spikes and contact-based merging for split cells”.

For pull requests, describe the gameplay or platform impact, link related issues, and list automated and manual checks. Include a screenshot or short recording for visible changes.
