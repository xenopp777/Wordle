// Edited by Zoie D with help from VS Copilot - 11/18/26 - CS212

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GuessAssistant } from "../game/GuessAssistant.js";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const publicRoot = path.join(projectRoot, "src", "web", "public");
const gameRoot = path.join(projectRoot, "src", "game");
const routes = new Map([
    ["/", path.join(publicRoot, "index.html")],
    ["/index.html", path.join(publicRoot, "index.html")],
    ["/main.js", path.join(publicRoot, "main.js")],
    ["/styles.css", path.join(publicRoot, "styles.css")],
    ["/game/Game.js", path.join(gameRoot, "Game.js")],
    ["/game/GuessEvaluator.js", path.join(gameRoot, "GuessEvaluator.js")],
    ["/game/WordProvider.js", path.join(gameRoot, "WordProvider.js")],
    ["/game/WordList.js", path.join(gameRoot, "WordList.js")]
]);
const contentTypes = new Map([
    [".html", "text/html; charset=utf-8"],
    [".js", "text/javascript; charset=utf-8"],
    [".css", "text/css; charset=utf-8"]
]);
const MAX_REQUEST_SIZE = 16 * 1024;

class HttpError extends Error {
    constructor(statusCode, message) {
        super(message);
        this.statusCode = statusCode;
    }
}

async function readJsonRequest(request) {
    const contentType = request.headers["content-type"] || "";
    if (!contentType.toLowerCase().startsWith("application/json")) {
        throw new HttpError(415, "Content-Type must be application/json.");
    }

    const chunks = [];
    let size = 0;
    for await (const chunk of request) {
        size += chunk.length;
        if (size > MAX_REQUEST_SIZE) {
            throw new HttpError(413, "Request body is too large.");
        }
        chunks.push(chunk);
    }

    try {
        return JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
        throw new HttpError(400, "Request body must be valid JSON.");
    }
}

function sendJson(response, statusCode, data) {
    response.writeHead(statusCode, {
        "Content-Type": "application/json; charset=utf-8",
        "X-Content-Type-Options": "nosniff"
    });
    response.end(JSON.stringify(data));
}

export function createWebServer({ guessAssistant = new GuessAssistant() } = {}) {
    const server = createServer(async (request, response) => {
        const pathname = new URL(request.url, "http://localhost").pathname;

        if (pathname === "/api/guess") {
            if (request.method !== "POST") {
                response.writeHead(405, { Allow: "POST" });
                response.end("Method not allowed");
                return;
            }

            let round;
            try {
                round = await readJsonRequest(request);
            } catch (error) {
                const statusCode = error instanceof HttpError ? error.statusCode : 400;
                sendJson(response, statusCode, { error: error.message });
                return;
            }

            if (
                !round
                || typeof round !== "object"
                || Array.isArray(round)
                || !Array.isArray(round.history)
                || !Number.isInteger(round.guessesRemaining)
            ) {
                sendJson(response, 400, { error: "Round must include guess history and remaining guesses." });
                return;
            }
            if (round.status !== "playing" || round.guessesRemaining <= 0) {
                sendJson(response, 409, { error: "The AI helper is unavailable when the round has ended or no guesses remain." });
                return;
            }

            try {
                const guess = await guessAssistant.getGuess(round);
                sendJson(response, 200, { guess });
            } catch (error) {
                if (error instanceof TypeError) {
                    sendJson(response, 400, { error: error.message });
                    return;
                }
                console.error("AI guess request failed:", error);
                sendJson(response, 502, { error: error.message });
            }
            return;
        }

        if (request.method !== "GET" && request.method !== "HEAD") {
            response.writeHead(405, { Allow: "GET, HEAD" });
            response.end("Method not allowed");
            return;
        }

        const filePath = routes.get(pathname);
        if (!filePath) {
            response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
            response.end("Not found");
            return;
        }

        try {
            const content = await readFile(filePath);
            const contentType = contentTypes.get(path.extname(filePath));
            response.writeHead(200, {
                "Content-Type": contentType,
                "X-Content-Type-Options": "nosniff"
            });
            response.end(request.method === "HEAD" ? undefined : content);
        } catch (error) {
            console.error(`Failed to serve ${pathname}:`, error);
            response.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
            response.end("Internal server error");
        }
    });
    server.once("close", () => {
        if (typeof guessAssistant.close === "function") {
            guessAssistant.close().catch((error) => {
                console.error("AI helper shutdown failed:", error);
            });
        }
    });
    return server;
}

const currentFile = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === currentFile) {
    const port = Number(process.env.PORT ?? 3000);
    if (!Number.isInteger(port) || port < 0 || port > 65535) {
        throw new RangeError("PORT must be an integer between 0 and 65535.");
    }

    const guessAssistant = new GuessAssistant();
    guessAssistant.warmup().catch((error) => {
        console.error("AI helper startup failed:", error);
    });
    const server = createWebServer({ guessAssistant });
    server.on("error", (error) => {
        console.error("Web server failed:", error);
        guessAssistant.close().catch((closeError) => {
            console.error("AI helper shutdown failed:", closeError);
        });
        process.exitCode = 1;
    });
    process.once("SIGINT", () => server.close());
    process.once("SIGTERM", () => server.close());

    server.listen(port, "127.0.0.1", () => {
        const address = server.address();
        console.log(`Wordle is available at http://127.0.0.1:${address.port}`);
    });
}
