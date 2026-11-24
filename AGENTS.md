<!-- Edited by Zoie D with help from VS Copilot - 11/18/26 - CS212 -->

# Wordle Clone Implementation Plan

This document is the roadmap for implementing the game. It is for future reference; no implementation work is authorized by this plan alone. Work through the phases with the user, one step at a time.

## Project goals

- Implement the game logic in Node.js using object-oriented design.
- Update the existing browser UI.
- Add a console UI.
- Have both UIs use the same game rules and logic.
- Follow the rules in [README.md](./README.md): guess a six-letter secret word in up to seven valid guesses.

## Proposed architecture

Use native Node.js ECMAScript modules for the shared game code. The browser UI and console UI should each be adapters around the same game model rather than separate implementations of game rules.

The browser should load the UI as JavaScript modules from a local HTTP server; browsers commonly restrict module loading from `file://` URLs. The AI helper will use an OpenRouter-hosted LLM. Keep OpenRouter credentials on the server side: the browser should request a helper guess from the local server, while the CLI can call the shared server-side helper directly. Prefer Node.js built-ins for the server and console unless implementation needs justify a dependency.

## Proposed modules and classes

Module and file names are provisional; confirm or adjust them with the user during implementation.

| Module | Main responsibility |
| --- | --- |
| `src/game/Game.js` | Own one round's state and expose operations for submitting a guess. |
| `src/game/GuessEvaluator.js` | Compare a guess with the secret word and return per-letter feedback. |
| `src/game/WordProvider.js` | Supply a randomly selected secret word from the existing word list. |
| `src/game/WordList.js` | Export the word list as an ES module for the shared game code. |
| `src/game/GuessAssistant.js` | Ask a configured OpenRouter model for one six-letter guess based on the current round, then validate the response before it reaches the game. |
| `src/web/server.js` | Serve the browser app and handle its server-side OpenRouter helper requests. |
| `src/web/public/index.html` | Browser UI document, based on the existing `wordle.html`. |
| `src/web/public/main.js` | Connect browser input and feedback display to the shared game module. |
| `src/cli/main.js` | Start a console game, prompt for guesses, and print feedback and game status. |
| `test/` | Focused tests for game rules, validation, evaluator, word provider, and AI helper behavior. |

### Core classes

- **`Game`** — Encapsulates the secret word, maximum guesses, guesses used, and whether the round is won or lost. Validates guess length/characters and prevents submissions after the game ends. Returns a structured result for each submission so UIs do not need to infer game state from display text.
- **`GuessEvaluator`** — Produces feedback for each letter: correct position, present elsewhere, or absent. Define and test duplicate-letter handling before implementing it so the browser and console always agree.
- **`WordProvider`** — Chooses a secret word from the available list. Keep the provider injectable into `Game` so tests can use a predictable word without relying on randomness.

The web and console interfaces are presentation layers, not game-logic classes. They should render the structured results from `Game` and translate user actions into game calls.

## Phased implementation

### Phase 1 — Confirm behavior and project setup

- Review the existing files and rules, then confirm the duplicate-letter feedback behavior and whether guesses must be in the supplied word list or only be six alphabetic letters.
- Confirm Node.js version and how the project should be started.
- Confirm which OpenRouter model to use and how its API key and model configuration will be provided securely at runtime.
- Establish the module format, minimal package scripts, and test runner if the existing environment does not already provide them.

**Exit criteria:** implementation decisions are agreed, and the project has a documented way to run tests and launch each UI.

### Phase 2 — Build the shared game model

- Convert or move the existing word list into an importable module without changing its entries.
- Implement `WordProvider`, `GuessEvaluator`, and `Game` with clear inputs and structured results.
- Cover valid and invalid guesses, guess counting, win/loss transitions, attempts after game completion, feedback, and deterministic word selection in focused tests.

**Exit criteria:** the game rules are enforced and tested independently of either UI.

### Phase 3 — Adapt the browser UI

- Update the existing HTML and styling while preserving the established base layout where practical.
- Replace inline event handling and direct DOM-based game logic with a browser module that calls the shared `Game`.
- Display the guess history, per-letter feedback, remaining guesses, validation messages, and win/loss state.
- Add or document the local server command needed to load browser modules.

**Exit criteria:** a complete browser round works through the shared game model, including input validation and terminal game states.

### Phase 4 — Add the console UI

- Implement a readline-based CLI that starts a round, prompts for guesses, and prints feedback in a readable form.
- Reuse `Game` and its result structures; do not duplicate validation, scoring, or end-state logic.
- Handle invalid input, game completion, and clean process exit.

**Exit criteria:** a complete console round works and follows the same behavior as the browser UI.

### Phase 5 — Add the AI guess helper

- Implement `GuessAssistant` to send the current round's relevant guess history and feedback to the agreed OpenRouter model. Its internal prompt should request exactly one six-letter guess; the player activates it only with the web button or CLI `risk` command.
- Keep the OpenRouter API key out of browser code and responses. The web button should call the local server, which makes the OpenRouter request; the CLI should use the same server-side helper logic.
- Validate the model response against the game's existing guess rules before submitting it. Handle malformed responses and OpenRouter errors explicitly; only a valid guess submitted through the normal `Game` path consumes one try.
- Display the accepted guess and its ordinary feedback. The model's guess may or may not help the player; this is not a free hint or extra turn.
- Add focused tests for response validation, successful submission consuming exactly one try, unavailable actions when the round has ended or no tries remain, and model/API failures not silently becoming successful guesses. Mock the OpenRouter request so tests are deterministic and need no API key.

**Exit criteria:** both interfaces can request a guess from the configured OpenRouter model, credentials remain server-side, invalid or failed responses are surfaced, and an accepted guess is accounted for exactly like a player's guess.

### Phase 6 — Verify both interfaces and document usage

- Run the focused automated tests and manually exercise one win, one loss, invalid input, and duplicate-letter cases in each UI.
- Manually verify the helper button and CLI `risk` command each request an LLM guess, consume one try only for a valid submitted guess, and display ordinary guess feedback.
- Verify both interfaces use the same rules and that neither permits extra guesses after a round ends.
- Document commands to run the browser app, console app, and tests.

**Exit criteria:** both UIs are usable, verification passes, and startup instructions are clear.

## Implementation guardrails

- Implement only the phase the user has asked to begin; do not treat later phases as implicit authorization.
- Keep game rules in the shared game modules, not in UI event handlers or rendering code.
- Prefer small, testable modules and Node.js built-ins; add dependencies only when justified.
- Preserve the existing word list and established UI layout unless the user approves changes.
- Keep `README.md` as the source for player-facing rules and update it if the agreed behavior changes.
