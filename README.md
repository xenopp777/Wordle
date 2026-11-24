<!-- Edited by Zoie D with help from VS Copilot - 11/18/26 - CS212 -->

# Wordle Clone Rules

- The game chooses a secret six-letter word.
- Enter any six-letter word made of English letters as your guess; guesses do not need to be in the supplied word list.
- You have seven guesses to find the secret word.
- After each guess, letters are marked to show how they compare with the secret word:
  - Green: the letter is in the correct position.
  - Orange: the letter is in the secret word, but in a different position.
  - Gray: the letter is not in the secret word.
- For repeated letters, exact-position matches are marked first. Remaining copies are marked orange only up to the number of copies still present in the secret word; any additional copies are gray.
- Guess the secret word within seven guesses to win.
- If you use all seven guesses without finding it, the game ends and reveals the secret word.

## Development

Requires Node.js and Python 3.10+. Install the Python dependencies with `python -m pip install -e .` or `python -m pip install -r requirements.txt`. The project uses ECMAScript modules and Node's built-in test runner.

- Run tests with `npm test`.
- Run Python helper tests with `npm run test:python`.
- Start the browser UI with `npm run web`.
- Start the console UI with `npm run cli`.

The browser UI is available at `http://127.0.0.1:3000` after starting the web server. Run `npm run cli` to start a console game; enter six letters per guess, enter `X` and press Enter to exit, or press Ctrl+C.
The CLI shows each guess above its markers: `O` means correct position, `-` means elsewhere in the word, and `X` means not present.

The browser's **risk** button and the CLI's `RISK` command ask OpenRouter's `baidu/ernie-5.5-flash-preview:free` model for a guess. Each accepted AI guess uses one normal try. Each API attempt has a 20-second timeout, with at most one retry; free-model provider load can still affect response time. The app starts one Python helper worker and reuses it for later requests; the worker closes when the app exits. The Python helper reads `OPR_KEY` from the project-root `.env` file. Alternatively, set `OPENROUTER_API_KEY` in the server or CLI environment; for PowerShell, use `$env:OPENROUTER_API_KEY = "your-key"`. The key is read by the Python helper and is never sent to the browser.

---

Built by Zoie D with help from VS Copilot. 11/12/26
