// Edited by Zoie D with help from VS Copilot - 11/23/26 - CS212

import { spawn } from "node:child_process";
import path from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

const GUESS_PATTERN = /^[a-z]{6}$/i;
const FEEDBACK_VALUES = new Set(["correct", "present", "absent"]);
const assistantScript = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "..",
    "ai",
    "guess_assistant.py"
);

export class PythonGuessWorker {
    #spawnProcess;
    #python;
    #scriptPath;
    #child = null;
    #reader = null;
    #startup = null;
    #resolveStartup = null;
    #rejectStartup = null;
    #pending = new Map();
    #nextRequestId = 1;
    #stderr = "";
    #closed = false;
    #closePromise = null;

    constructor({
        python = process.env.PYTHON || "python",
        scriptPath = assistantScript,
        spawnProcess = spawn
    } = {}) {
        if (typeof python !== "string" || python.length === 0) {
            throw new TypeError("PythonGuessWorker requires a Python executable.");
        }
        if (typeof spawnProcess !== "function") {
            throw new TypeError("PythonGuessWorker requires a process spawner.");
        }
        this.#python = python;
        this.#scriptPath = scriptPath;
        this.#spawnProcess = spawnProcess;
    }

    warmup() {
        return this.#start();
    }

    async getGuess(round) {
        await this.#start();
        const child = this.#child;
        if (!child) {
            throw new Error("Python AI helper is not running.");
        }

        const id = this.#nextRequestId;
        this.#nextRequestId += 1;
        return new Promise((resolve, reject) => {
            this.#pending.set(id, { resolve, reject });
            try {
                child.stdin.write(`${JSON.stringify({ ...round, id })}\n`, (error) => {
                    if (error) {
                        this.#rejectRequest(id, new Error(`Could not send the round to Python: ${error.message}`));
                    }
                });
            } catch (error) {
                this.#rejectRequest(id, new Error(`Could not send the round to Python: ${error.message}`));
            }
        });
    }

    close() {
        if (this.#closePromise) {
            return this.#closePromise;
        }
        this.#closed = true;
        if (!this.#child) {
            return Promise.resolve();
        }

        const child = this.#child;
        this.#closePromise = new Promise((resolve) => {
            child.once("close", resolve);
            if (this.#rejectStartup) {
                child.kill();
            } else {
                child.stdin.end();
            }
        });
        return this.#closePromise;
    }

    #start() {
        if (this.#closed) {
            return Promise.reject(new Error("Python AI helper has been closed."));
        }
        if (this.#child) {
            return this.#startup || Promise.resolve();
        }

        let child;
        try {
            child = this.#spawnProcess(this.#python, [this.#scriptPath], {
                stdio: ["pipe", "pipe", "pipe"]
            });
        } catch (error) {
            return Promise.reject(new Error(`Could not start the Python AI helper: ${error.message}`));
        }

        this.#child = child;
        this.#stderr = "";
        this.#startup = new Promise((resolve, reject) => {
            this.#resolveStartup = resolve;
            this.#rejectStartup = reject;
        });

        child.stdout.setEncoding("utf8");
        child.stderr.setEncoding("utf8");
        this.#reader = createInterface({ input: child.stdout });
        this.#reader.on("line", (line) => this.#handleLine(child, line));
        child.stderr.on("data", (chunk) => {
            this.#stderr += chunk;
        });
        child.once("error", (error) => {
            this.#handleExit(child, new Error(`Could not start the Python AI helper: ${error.message}`));
        });
        child.once("close", (code) => {
            const detail = this.#stderr.trim();
            this.#handleExit(child, new Error(detail || `Python AI helper exited with code ${code}.`));
        });
        child.stdin.once("error", (error) => {
            this.#handleExit(child, new Error(`Could not send a request to Python: ${error.message}`));
        });

        return this.#startup;
    }

    #handleLine(child, line) {
        let response;
        try {
            response = JSON.parse(line);
        } catch (error) {
            child.kill();
            this.#handleExit(child, new Error(`Python AI helper returned invalid output: ${error.message}`));
            return;
        }

        if (response && response.event === "ready") {
            if (this.#resolveStartup) {
                const resolve = this.#resolveStartup;
                this.#resolveStartup = null;
                this.#rejectStartup = null;
                resolve();
            }
            return;
        }

        if (!response || !Number.isInteger(response.id) || !this.#pending.has(response.id)) {
            child.kill();
            this.#handleExit(child, new Error("Python AI helper returned an unexpected response."));
            return;
        }

        const pending = this.#pending.get(response.id);
        this.#pending.delete(response.id);
        if (typeof response.error === "string") {
            pending.reject(new Error(response.error));
        } else {
            pending.resolve(response.guess);
        }
    }

    #handleExit(child, error) {
        if (this.#child !== child) {
            return;
        }
        this.#child = null;
        this.#reader.close();
        this.#reader = null;

        if (this.#rejectStartup) {
            if (this.#closed) {
                this.#resolveStartup();
            } else {
                this.#rejectStartup(error);
            }
            this.#resolveStartup = null;
            this.#rejectStartup = null;
        }
        this.#startup = null;

        for (const pending of this.#pending.values()) {
            pending.reject(error);
        }
        this.#pending.clear();
    }

    #rejectRequest(id, error) {
        const pending = this.#pending.get(id);
        if (pending) {
            this.#pending.delete(id);
            pending.reject(error);
        }
    }
}

function validateRound({ history, guessesRemaining, status }) {
    if (status !== "playing" || !Number.isInteger(guessesRemaining) || guessesRemaining <= 0) {
        throw new Error("The AI helper is unavailable when the round has ended or no guesses remain.");
    }
    if (!Array.isArray(history)) {
        throw new TypeError("AI helper history must be an array.");
    }

    for (const entry of history) {
        if (
            !entry
            || typeof entry !== "object"
            || typeof entry.guess !== "string"
            || !GUESS_PATTERN.test(entry.guess)
            || !Array.isArray(entry.feedback)
            || entry.feedback.length !== 6
            || !entry.feedback.every((feedback) => FEEDBACK_VALUES.has(feedback))
        ) {
            throw new TypeError("AI helper history contains invalid guess feedback.");
        }
    }

    return { history, guessesRemaining };
}

export class GuessAssistant {
    #requestGuess;
    #worker;

    constructor({ requestGuess } = {}) {
        if (requestGuess !== undefined && typeof requestGuess !== "function") {
            throw new TypeError("GuessAssistant requires a request function.");
        }
        this.#requestGuess = requestGuess;
        this.#worker = requestGuess ? null : new PythonGuessWorker();
    }

    warmup() {
        return this.#worker ? this.#worker.warmup() : Promise.resolve();
    }

    close() {
        return this.#worker ? this.#worker.close() : Promise.resolve();
    }

    async getGuess(round) {
        const request = validateRound(round);
        const guess = this.#requestGuess
            ? await this.#requestGuess(request)
            : await this.#worker.getGuess(request);
        if (typeof guess !== "string" || !GUESS_PATTERN.test(guess.trim())) {
            throw new Error("The AI helper returned an invalid guess; expected exactly six letters.");
        }
        return guess.trim().toLowerCase();
    }
}
