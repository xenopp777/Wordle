// Edited by Zoie D with help from VS Copilot - 11/18/26 - CS212

import { createInterface } from "node:readline";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Game } from "../game/Game.js";
import { GuessAssistant } from "../game/GuessAssistant.js";

const FEEDBACK_MARKERS = {
    correct: "O",
    present: "-",
    absent: "X"
};

// Formats shared evaluator results as readable per-letter console feedback.
function formatFeedback(result) {
    const letters = Array.from(result.guess.toUpperCase()).join(" ");
    const markers = result.feedback.map((feedback) => FEEDBACK_MARKERS[feedback]).join(" ");
    return `Guess: ${letters}\n       ${markers}`;
}

// Runs a game using readline and the shared Game model.
export async function runCli({
    input = process.stdin,
    output = process.stdout,
    game = new Game(),
    guessAssistant = new GuessAssistant()
} = {}) {
    const readline = createInterface({
        input,
        output,
        terminal: Boolean(input.isTTY && output.isTTY)
    });
    let interrupted = false;
    let exited = false;
    const history = [];
    const write = (text) => output.write(text);

    readline.on("SIGINT", () => {
        interrupted = true;
        write("\nGame interrupted.\n");
        readline.close();
    });

    write("Wordle Clone\n");
    write(`Guess a six-letter word using A-Z. You have ${game.maxGuesses} guesses.\n`);
    write("Exit command: enter X and press Enter.\n");
    write("AI helper: enter RISK to request a guess (uses one try).\n");
    write("Key: O = correct position; - = elsewhere in the word; X = not present.\n");
    write("Guess: ");

    try {
        for await (const guess of readline) {
            if (guess.trim().toLowerCase() === "x") {
                exited = true;
                write("Game exited.\n");
                break;
            }

            let submittedGuess = guess;
            if (guess.trim().toLowerCase() === "risk") {
                try {
                    write("Requesting an AI guess...\n");
                    submittedGuess = await guessAssistant.getGuess({
                        status: game.status,
                        guessesRemaining: game.guessesRemaining,
                        history
                    });
                    write(`AI guessed ${submittedGuess.toUpperCase()}.\n`);
                } catch (error) {
                    write(`AI helper failed: ${error.message}\n`);
                    write("Guess: ");
                    continue;
                }
            }

            const result = game.submitGuess(submittedGuess);
            if (!result.accepted) {
                write(result.error === "game-over"
                    ? "This round is already over.\n"
                    : "Enter exactly six letters (A-Z).\n");
                write("Guess: ");
                continue;
            }

            history.push({ guess: result.guess, feedback: result.feedback });
            write(`${formatFeedback(result)}\n`);
            const guessWord = result.guessesRemaining === 1 ? "guess" : "guesses";
            write(`${result.guessesRemaining} ${guessWord} remaining.\n`);

            if (result.status === "won") {
                write("You win!\n");
                break;
            }
            if (result.status === "lost") {
                write(`Game over! The word was ${result.secretWord.toUpperCase()}.\n`);
                break;
            }

            write("Guess: ");
        }
    } finally {
        readline.close();
        if (typeof guessAssistant.close === "function") {
            await guessAssistant.close();
        }
    }

    if (!interrupted && !exited && game.status === "playing") {
        write("\nInput ended before the round was complete.\n");
    }
}

const currentFile = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === currentFile) {
    const guessAssistant = new GuessAssistant();
    guessAssistant.warmup().catch((error) => {
        console.error("AI helper startup failed:", error);
    });
    runCli({ guessAssistant }).catch((error) => {
        console.error("Wordle CLI failed:", error);
        process.exitCode = 1;
    });
}
