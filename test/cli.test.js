// Edited by Zoie D with help from VS Copilot - 11/18/26 - CS212

import test from "node:test";
import assert from "node:assert/strict";
import { Readable, Writable } from "node:stream";
import { Game } from "../src/game/Game.js";
import { WordProvider } from "../src/game/WordProvider.js";
import { runCli } from "../src/cli/main.js";

async function runWithInput(secretWord, guesses, maxGuesses = 7) {
    const input = Readable.from([guesses]);
    let outputText = "";
    const output = new Writable({
        write(chunk, encoding, callback) {
            outputText += chunk.toString();
            callback();
        }
    });
    const game = new Game({
        wordProvider: new WordProvider([secretWord], () => 0),
        maxGuesses
    });

    await runCli({ input, output, game });
    return { outputText, game };
}

test("retries invalid input without spending a guess and reports a win", async () => {
    const { outputText, game } = await runWithInput("planet", "123456\nPLANET\n");

    assert.match(outputText, /Enter exactly six letters \(A-Z\)\./);
    assert.match(outputText, /Key: O = correct position; - = elsewhere in the word; X = not present\./);
    assert.match(outputText, /Guess: P L A N E T\n       O O O O O O/);
    assert.match(outputText, /You win!/);
    assert.equal(game.guessesUsed, 1);
    assert.equal(game.status, "won");
});

test("prints duplicate-letter feedback and reveals the word after a loss", async () => {
    const { outputText, game } = await runWithInput("banana", "aaabbb\naaaabb\n", 2);

    assert.match(outputText, /Guess: A A A B B B\n       - O - - X X/);
    assert.match(outputText, /Game over! The word was BANANA\./);
    assert.equal(game.guessesUsed, 2);
    assert.equal(game.status, "lost");
});

test("exits cleanly when input ends before the round is complete", async () => {
    const { outputText, game } = await runWithInput("planet", "");

    assert.match(outputText, /Input ended before the round was complete\./);
    assert.equal(game.guessesUsed, 0);
    assert.equal(game.status, "playing");
});

test("exits on X without consuming a guess", async () => {
    const { outputText, game } = await runWithInput("planet", "x\n");

    assert.match(outputText, /Exit command: enter X and press Enter\./);
    assert.match(outputText, /Game exited\./);
    assert.doesNotMatch(outputText, /Input ended before the round was complete\./);
    assert.equal(game.guessesUsed, 0);
    assert.equal(game.status, "playing");
});
