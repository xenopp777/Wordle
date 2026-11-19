// Edited by Zoie D with help from VS Copilot - 11/18/26 - CS212

import test from "node:test";
import assert from "node:assert/strict";
import { GuessEvaluator } from "../src/game/GuessEvaluator.js";

const evaluator = new GuessEvaluator();

test("marks letters in the correct, present, and absent positions", () => {
    assert.deepEqual(
        evaluator.evaluate("planet", "silver"),
        ["absent", "present", "absent", "absent", "correct", "absent"]
    );
});

test("allocates duplicate-letter feedback only up to the secret's letter count", () => {
    assert.deepEqual(
        evaluator.evaluate("aaaaaa", "banana"),
        ["absent", "correct", "absent", "correct", "absent", "correct"]
    );
});

test("reserves exact matches before marking duplicate letters present", () => {
    assert.deepEqual(
        evaluator.evaluate("aaabbb", "banana"),
        ["present", "correct", "present", "present", "absent", "absent"]
    );
});

test("accepts uppercase words and returns lowercase-independent feedback", () => {
    assert.deepEqual(
        evaluator.evaluate("PLANET", "PLANET"),
        ["correct", "correct", "correct", "correct", "correct", "correct"]
    );
});

test("rejects inputs that are not six alphabetic letters", () => {
    assert.throws(() => evaluator.evaluate("plan", "planet"), TypeError);
    assert.throws(() => evaluator.evaluate("plane1", "planet"), TypeError);
    assert.throws(() => evaluator.evaluate("planet", null), TypeError);
});
