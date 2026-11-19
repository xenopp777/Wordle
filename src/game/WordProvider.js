// Edited by Zoie D with help from VS Copilot - 11/18/26 - CS212

import { WORD_LIST } from "./WordList.js";

const WORD_PATTERN = /^[a-z]{6}$/i;

export class WordProvider {
    #words;
    #random;

    // Validates and stores candidate words and the random source used to select them.
    constructor(words = WORD_LIST, random = Math.random) {
        if (!Array.isArray(words) || words.length === 0) {
            throw new TypeError("WordProvider requires a non-empty array of words.");
        }
        for (const word of words) {
            if (typeof word !== "string" || !WORD_PATTERN.test(word)) {
                throw new TypeError("Every supplied word must be six alphabetic letters.");
            }
        }
        if (typeof random !== "function") {
            throw new TypeError("WordProvider requires a random number function.");
        }

        this.#words = words.map((word) => word.toLowerCase());
        this.#random = random;
    }

    // Chooses a candidate word using a random value in the range [0, 1).
    getWord() {
        const value = this.#random();
        if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value >= 1) {
            throw new RangeError("Random number function must return a value in [0, 1).");
        }

        return this.#words[Math.floor(value * this.#words.length)];
    }
}
