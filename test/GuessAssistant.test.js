// Edited by Zoie D with help from VS Copilot - 11/23/26 - CS212

import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { PassThrough, Writable } from "node:stream";
import { Game } from "../src/game/Game.js";
import { GuessAssistant, PythonGuessWorker } from "../src/game/GuessAssistant.js";
import { WordProvider } from "../src/game/WordProvider.js";

class FakePythonProcess extends EventEmitter {
    constructor() {
        super();
        this.stdout = new PassThrough();
        this.stderr = new PassThrough();
        this.stdin = new Writable({
            write: (chunk, encoding, callback) => {
                for (const line of chunk.toString().split("\n").filter(Boolean)) {
                    const request = JSON.parse(line);
                    setImmediate(() => {
                        this.stdout.write(JSON.stringify({ id: request.id, guess: "planet" }) + "\n");
                    });
                }
                callback();
            },
            final: (callback) => {
                callback();
                setImmediate(() => {
                    this.stdout.end();
                    this.stderr.end();
                    this.emit("close", 0);
                });
            }
        });
        setImmediate(() => {
            this.stdout.write('{"event":"ready"}\n');
        });
    }

    kill() {
        this.stdout.end();
        this.stderr.end();
        this.emit("close", 1);
    }
}

test("reuses one Python process for multiple guesses and closes it", async () => {
    let spawnCount = 0;
    const worker = new PythonGuessWorker({
        spawnProcess: () => {
            spawnCount += 1;
            return new FakePythonProcess();
        }
    });

    await worker.warmup();
    const first = await worker.getGuess({ history: [], guessesRemaining: 7 });
    const second = await worker.getGuess({ history: [], guessesRemaining: 6 });
    await worker.close();

    assert.equal(first, "planet");
    assert.equal(second, "planet");
    assert.equal(spawnCount, 1);
    await assert.rejects(worker.getGuess({ history: [], guessesRemaining: 5 }), /has been closed/);
});

test("validates an AI guess and submits it as exactly one ordinary game guess", async () => {
    let request;
    const assistant = new GuessAssistant({
        requestGuess: async (round) => {
            request = round;
            return "PLANET";
        }
    });
    const game = new Game({
        wordProvider: new WordProvider(["planet"], () => 0)
    });
    const guess = await assistant.getGuess({
        status: game.status,
        guessesRemaining: game.guessesRemaining,
        history: []
    });
    const result = game.submitGuess(guess);

    assert.deepEqual(request, { history: [], guessesRemaining: 7 });
    assert.equal(result.accepted, true);
    assert.equal(result.guess, "planet");
    assert.equal(game.guessesUsed, 1);
    assert.equal(result.status, "won");
});

test("rejects malformed model guesses", async () => {
    const assistant = new GuessAssistant({ requestGuess: async () => "Guess: planet" });

    await assert.rejects(
        assistant.getGuess({ status: "playing", guessesRemaining: 7, history: [] }),
        /expected exactly six letters/
    );
});

test("does not call the model when a round is over or out of guesses", async () => {
    let requestCount = 0;
    const assistant = new GuessAssistant({
        requestGuess: async () => {
            requestCount += 1;
            return "planet";
        }
    });

    await assert.rejects(
        assistant.getGuess({ status: "won", guessesRemaining: 6, history: [] }),
        /round has ended/
    );
    await assert.rejects(
        assistant.getGuess({ status: "playing", guessesRemaining: 0, history: [] }),
        /no guesses remain/
    );
    assert.equal(requestCount, 0);
});

test("surfaces model failures rather than returning a successful guess", async () => {
    const assistant = new GuessAssistant({
        requestGuess: async () => {
            throw new Error("OpenRouter request failed.");
        }
    });

    await assert.rejects(
        assistant.getGuess({ status: "playing", guessesRemaining: 7, history: [] }),
        /OpenRouter request failed/
    );
});

test("rejects malformed history before requesting a guess", async () => {
    const assistant = new GuessAssistant({ requestGuess: async () => "planet" });

    await assert.rejects(
        assistant.getGuess({
            status: "playing",
            guessesRemaining: 6,
            history: [{ guess: "planet", feedback: ["unknown"] }]
        }),
        /invalid guess feedback/
    );
});
