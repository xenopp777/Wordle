// Edited by Zoie D with help from VS Copilot - 11/18/26 - CS212

import { GuessEvaluator } from "./GuessEvaluator.js";
import { WordProvider } from "./WordProvider.js";

const WORD_PATTERN = /^[a-z]{6}$/i;
const DEFAULT_MAX_GUESSES = 7;

export class Game {
    #secretWord;
    #maxGuesses;
    #guessesUsed = 0;
    #status = "playing";
    #evaluator;

    // Builds a round with injectable word selection and feedback evaluation.
    constructor({
        wordProvider = new WordProvider(),
        maxGuesses = DEFAULT_MAX_GUESSES,
        evaluator = new GuessEvaluator()
    } = {}) {
        if (!Number.isInteger(maxGuesses) || maxGuesses <= 0) {
            throw new RangeError("Maximum guesses must be a positive integer.");
        }
        if (!wordProvider || typeof wordProvider.getWord !== "function") {
            throw new TypeError("Game requires a word provider with a getWord method.");
        }
        if (!evaluator || typeof evaluator.evaluate !== "function") {
            throw new TypeError("Game requires an evaluator with an evaluate method.");
        }

        const secretWord = wordProvider.getWord();
        if (typeof secretWord !== "string" || !WORD_PATTERN.test(secretWord)) {
            throw new TypeError("Word provider must return a six-letter alphabetic word.");
        }

        this.#secretWord = secretWord.toLowerCase();
        this.#maxGuesses = maxGuesses;
        this.#evaluator = evaluator;
    }

    get maxGuesses() {
        return this.#maxGuesses;
    }

    get guessesUsed() {
        return this.#guessesUsed;
    }

    get guessesRemaining() {
        return this.#maxGuesses - this.#guessesUsed;
    }

    get status() {
        return this.#status;
    }

    // Validates and scores a guess, updating the round only when it is accepted.
    submitGuess(guess) {
        if (this.#status !== "playing") {
            return this.#createResult({ accepted: false, error: "game-over" });
        }
        if (typeof guess !== "string" || !WORD_PATTERN.test(guess)) {
            return this.#createResult({ accepted: false, error: "invalid-guess" });
        }

        const normalizedGuess = guess.toLowerCase();
        const feedback = this.#evaluator.evaluate(normalizedGuess, this.#secretWord);
        this.#guessesUsed += 1;

        if (feedback.every((result) => result === "correct")) {
            this.#status = "won";
        } else if (this.#guessesUsed === this.#maxGuesses) {
            this.#status = "lost";
        }

        return this.#createResult({
            accepted: true,
            guess: normalizedGuess,
            feedback
        });
    }

    // Adds the latest round state and reveals the secret after a loss.
    #createResult(result) {
        const response = {
            ...result,
            guessesUsed: this.#guessesUsed,
            guessesRemaining: this.guessesRemaining,
            status: this.#status
        };

        if (this.#status === "lost") {
            response.secretWord = this.#secretWord;
        }

        return response;
    }
}
