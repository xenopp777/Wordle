// Edited by Zoie D with help from VS Copilot - 11/18/26 - CS212

import test from "node:test";
import assert from "node:assert/strict";
import { WordProvider } from "../src/game/WordProvider.js";
import { WORD_LIST } from "../src/game/WordList.js";

test("the default word list has at least 100 unique six-letter words", () => {
    assert.ok(WORD_LIST.length >= 100);
    assert.equal(new Set(WORD_LIST).size, WORD_LIST.length);
    assert.ok(WORD_LIST.every((word) => /^[a-z]{6}$/.test(word)));
});

test("selects a word deterministically from the supplied list", () => {
    const provider = new WordProvider(["planet", "silver"], () => 0.75);

    assert.equal(provider.getWord(), "silver");
});

test("normalizes supplied words to lowercase", () => {
    const provider = new WordProvider(["PLANET"], () => 0);

    assert.equal(provider.getWord(), "planet");
});

test("rejects empty or invalid word lists", () => {
    assert.throws(() => new WordProvider([]), TypeError);
    assert.throws(() => new WordProvider(["planet", "short"]), TypeError);
});

test("rejects invalid random sources and out-of-range values", () => {
    assert.throws(() => new WordProvider(["planet"], 0), TypeError);
    assert.throws(() => new WordProvider(["planet"], () => 1).getWord(), RangeError);
    assert.throws(() => new WordProvider(["planet"], () => -0.1).getWord(), RangeError);
});
