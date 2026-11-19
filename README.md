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

Requires Node.js. The project uses ECMAScript modules and Node's built-in test runner.

- Run tests with `npm test`.
- Start the browser UI with `npm run web`.
- Start the console UI with `npm run cli`.

The browser UI is available at `http://127.0.0.1:3000` after starting the web server. Run `npm run cli` to start a console game; enter six letters per guess, enter `X` and press Enter to exit, or press Ctrl+C.
The CLI shows each guess above its markers: `O` means correct position, `-` means elsewhere in the word, and `X` means not present.

---

Built by Zoie D with help from VS Copilot. 11/12/26
