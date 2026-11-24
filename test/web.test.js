// Edited by Zoie D with help from VS Copilot - 11/23/26 - CS212

import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createWebServer } from "../src/web/server.js";

async function withServer(server, callback) {
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    try {
        const address = server.address();
        await callback(`http://127.0.0.1:${address.port}`);
    } finally {
        await new Promise((resolve, reject) => {
            server.close((error) => error ? reject(error) : resolve());
        });
    }
}

test("POST /api/guess forwards round history and returns the helper guess", async () => {
    let requestedRound;
    const server = createWebServer({
        guessAssistant: {
            async getGuess(round) {
                requestedRound = round;
                return "planet";
            }
        }
    });

    await withServer(server, async (baseUrl) => {
        const round = {
            status: "playing",
            guessesRemaining: 5,
            history: [{ guess: "silver", feedback: ["absent", "present", "absent", "absent", "present", "absent"] }]
        };
        const response = await fetch(`${baseUrl}/api/guess`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(round)
        });

        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), { guess: "planet" });
        assert.deepEqual(requestedRound, round);
    });
});

test("POST /api/guess refuses ended rounds without calling the helper", async () => {
    let requestCount = 0;
    const server = createWebServer({
        guessAssistant: {
            async getGuess() {
                requestCount += 1;
                return "planet";
            }
        }
    });

    await withServer(server, async (baseUrl) => {
        const response = await fetch(`${baseUrl}/api/guess`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: "lost", guessesRemaining: 0, history: [] })
        });

        assert.equal(response.status, 409);
        assert.match((await response.json()).error, /round has ended/);
        assert.equal(requestCount, 0);
    });
});

test("POST /api/guess surfaces helper failures as errors", async (t) => {
    t.mock.method(console, "error", () => {});
    const server = createWebServer({
        guessAssistant: {
            async getGuess() {
                throw new Error("OpenRouter request failed.");
            }
        }
    });

    await withServer(server, async (baseUrl) => {
        const response = await fetch(`${baseUrl}/api/guess`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: "playing", guessesRemaining: 7, history: [] })
        });

        assert.equal(response.status, 502);
        assert.deepEqual(await response.json(), { error: "OpenRouter request failed." });
    });
});
