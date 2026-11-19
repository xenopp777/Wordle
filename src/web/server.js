// Edited by Zoie D with help from VS Copilot - 11/18/26 - CS212

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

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

const server = createServer(async (request, response) => {
    if (request.method !== "GET" && request.method !== "HEAD") {
        response.writeHead(405, { Allow: "GET, HEAD" });
        response.end("Method not allowed");
        return;
    }

    const pathname = new URL(request.url, "http://localhost").pathname;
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

const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new RangeError("PORT must be an integer between 0 and 65535.");
}

server.on("error", (error) => {
    console.error("Web server failed:", error);
    process.exitCode = 1;
});

server.listen(port, "127.0.0.1", () => {
    const address = server.address();
    console.log(`Wordle is available at http://127.0.0.1:${address.port}`);
});
