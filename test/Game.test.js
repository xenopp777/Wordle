// Edited by Zoie D with help from VS Copilot - 11/18/26 - CS212

import test from "node:test";
import assert from "node:assert/strict";
import { Game } from "../src/game/Game.js";
import { WordProvider } from "../src/game/WordProvider.js";

const createGame = (secretWord, maxGuesses = 7) => new Game({
    wordProvider: new WordProvider([secretWord], () => 0),
    maxGuesses
});

test("accepts six alphabetic letters without requiring word-list membership", () => {
    const game = createGame("planet");
    const result = game.submitGuess("qwerty");

    assert.equal(result.accepted, true);
    assert.equal(result.guess, "qwerty");
    assert.equal(result.guessesUsed, 1);
    assert.equal(result.guessesRemaining, 6);
    assert.equal(result.status, "playing");
});

test("normalizes uppercase guesses and ends the game on a win", () => {
    const game = createGame("planet");
    const result = game.submitGuess("PLANET");

    assert.equal(result.accepted, true);
    assert.equal(result.guess, "planet");
    assert.ok(result.feedback.every((letter) => letter === "correct"));
    assert.equal(result.status, "won");
    assert.equal(game.guessesRemaining, 6);
    assert.equal("secretWord" in result, false);
});

test("rejects invalid guesses without consuming an attempt", () => {
    const game = createGame("planet");

    for (const guess of ["plane", "planets", "plane1", "planet "]) {
        const result = game.submitGuess(guess);
        assert.equal(result.accepted, false);
        assert.equal(result.error, "invalid-guess");
        assert.equal(result.guessesUsed, 0);
        assert.equal(result.guessesRemaining, 7);
        assert.equal(result.status, "playing");
    }
    assert.equal(game.submitGuess(null).error, "invalid-guess");
});

test("ends the game after the configured number of incorrect guesses", () => {
    const game = createGame("planet", 2);

    const first = game.submitGuess("silver");
    assert.equal(first.status, "playing");
    assert.equal(first.guessesRemaining, 1);

    const second = game.submitGuess("forest");
    assert.equal(second.accepted, true);
    assert.equal(second.status, "lost");
    assert.equal(second.guessesUsed, 2);
    assert.equal(second.guessesRemaining, 0);
    assert.equal(second.secretWord, "planet");
});

test("prevents submissions after the game ends", () => {
    const wonGame = createGame("planet");
    wonGame.submitGuess("planet");
    const afterWin = wonGame.submitGuess("silver");

    assert.equal(afterWin.accepted, false);
    assert.equal(afterWin.error, "game-over");
    assert.equal(afterWin.status, "won");
    assert.equal(afterWin.guessesUsed, 1);

    const lostGame = createGame("planet", 1);
    lostGame.submitGuess("silver");
    const afterLoss = lostGame.submitGuess("forest");

    assert.equal(afterLoss.accepted, false);
    assert.equal(afterLoss.error, "game-over");
    assert.equal(afterLoss.status, "lost");
    assert.equal(afterLoss.secretWord, "planet");
    assert.equal(afterLoss.guessesUsed, 1);
});

test("rejects invalid maximum guesses and injected dependencies", () => {
    assert.throws(() => new Game({ maxGuesses: 0 }), RangeError);
    assert.throws(() => new Game({ wordProvider: {} }), TypeError);
    assert.throws(() => new Game({ evaluator: {} }), TypeError);
    assert.throws(() => new Game({ wordProvider: { getWord: () => "short" } }), TypeError);
});
