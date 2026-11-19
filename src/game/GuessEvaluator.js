// Edited by Zoie D with help from VS Copilot - 11/18/26 - CS212

const WORD_LENGTH = 6;
const LETTER_PATTERN = /^[a-z]{6}$/i;

const isWord = (value) => typeof value === "string" && LETTER_PATTERN.test(value);

export class GuessEvaluator {
    // Returns per-letter feedback, allocating exact matches before duplicates.
    evaluate(guess, secretWord) {
        if (!isWord(guess) || !isWord(secretWord)) {
            throw new TypeError("Guess and secret word must be six alphabetic letters.");
        }

        const normalizedGuess = guess.toLowerCase();
        const normalizedSecret = secretWord.toLowerCase();
        const feedback = Array(WORD_LENGTH).fill("absent");
        const remainingLetters = new Map();

        for (let index = 0; index < WORD_LENGTH; index += 1) {
            if (normalizedGuess[index] === normalizedSecret[index]) {
                feedback[index] = "correct";
            } else {
                const count = remainingLetters.get(normalizedSecret[index]) ?? 0;
                remainingLetters.set(normalizedSecret[index], count + 1);
            }
        }

        for (let index = 0; index < WORD_LENGTH; index += 1) {
            if (feedback[index] === "correct") {
                continue;
            }

            const count = remainingLetters.get(normalizedGuess[index]) ?? 0;
            if (count > 0) {
                feedback[index] = "present";
                remainingLetters.set(normalizedGuess[index], count - 1);
            }
        }

        return feedback;
    }
}
