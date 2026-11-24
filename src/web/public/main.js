// Edited by Zoie D with help from VS Copilot - 11/18/26 - CS212

import { Game } from "/game/Game.js";

let game = new Game();
const form = document.querySelector("#guessForm");
const inputs = Array.from(form.querySelectorAll(".letter-input"));
const submitButton = form.querySelector("button");
const aiGuessButton = document.querySelector("#aiGuessButton");
const message = document.querySelector("#message");
const remaining = document.querySelector("#remaining");
const output = document.querySelector("#output");
let guessHistory = [];
let aiRequestInProgress = false;
let nextGuessIsFromAI = false;

function startNewGame() {
    game = new Game();
    guessHistory = [];
    nextGuessIsFromAI = false;
    inputs.forEach((input) => {
        input.value = "";
        input.disabled = false;
    });
    submitButton.disabled = false;
    aiGuessButton.disabled = false;
    output.replaceChildren();
    message.textContent = "Enter a six-letter guess.";
    remaining.textContent = `${game.guessesRemaining} guesses remaining.`;
    inputs[0].focus();
}

startNewGame();

document.addEventListener("keydown", (event) => {
    if (
        game.status === "playing"
        || event.ctrlKey
        || event.altKey
        || event.metaKey
        || ["Shift", "Control", "Alt", "Meta"].includes(event.key)
    ) {
        return;
    }

    event.preventDefault();
    startNewGame();
});
const feedbackLabels = {
    correct: "correct position",
    present: "in the word, different position",
    absent: "not in the word"
};

inputs.forEach((input, index) => {
    input.addEventListener("input", () => {
        if (input.value && index < inputs.length - 1) {
            inputs[index + 1].focus();
        }
    });

    input.addEventListener("keydown", (event) => {
        if (event.key === "ArrowLeft" && index > 0) {
            event.preventDefault();
            inputs[index - 1].focus();
        } else if (event.key === "ArrowRight" && index < inputs.length - 1) {
            event.preventDefault();
            inputs[index + 1].focus();
        } else if (event.key === "Backspace" && !input.value && index > 0) {
            inputs[index - 1].value = "";
            inputs[index - 1].focus();
        }
    });

    input.addEventListener("paste", (event) => {
        if (!event.clipboardData) {
            return;
        }

        const pasted = event.clipboardData.getData("text");
        if (pasted.length <= 1) {
            return;
        }

        event.preventDefault();
        const start = pasted.length >= inputs.length ? 0 : index;
        const characters = pasted.slice(0, inputs.length - start);
        for (let offset = 0; offset < characters.length; offset += 1) {
            inputs[start + offset].value = characters[offset];
        }
        inputs[Math.min(start + characters.length, inputs.length - 1)].focus();
    });
});

// Renders one accepted guess as accessible, color-coded letter tiles.
function renderGuess(result) {
    const row = document.createElement("li");
    row.className = "guess";

    result.feedback.forEach((feedback, index) => {
        const letter = document.createElement("span");
        letter.className = `letter ${feedback}`;
        letter.textContent = result.guess[index].toUpperCase();
        letter.setAttribute(
            "aria-label",
            `${result.guess[index].toUpperCase()}: ${feedbackLabels[feedback]}`
        );
        row.append(letter);
    });

    output.append(row);
}

// Submits input to the shared game model and reflects its result in the page.
form.addEventListener("submit", (event) => {
    if (aiRequestInProgress) {
        event.preventDefault();
        return;
    }

    event.preventDefault();

    const guess = inputs.map((input) => input.value).join("");
    const result = game.submitGuess(guess);
    if (!result.accepted) {
        message.textContent = result.error === "invalid-guess"
            ? "Enter exactly six letters (A-Z)."
            : "This round is already over.";
        inputs[0].focus();
        return;
    }

    renderGuess(result);
    remaining.textContent = `${result.guessesRemaining} ${result.guessesRemaining === 1 ? "guess" : "guesses"} remaining.`;
    inputs.forEach((input) => {
        input.value = "";
    });

    if (result.status === "won") {
        message.textContent = "You win! Press any key to start a new game.";
    } else if (result.status === "lost") {
        message.textContent = `Game over! The word was ${result.secretWord.toUpperCase()}. Press any key to start a new game.`;
    } else {
        message.textContent = nextGuessIsFromAI ? "AI guess recorded." : "Guess recorded.";
    }
    nextGuessIsFromAI = false;
    guessHistory.push({ guess: result.guess, feedback: result.feedback });

    if (result.status !== "playing") {
        inputs.forEach((input) => {
            input.disabled = true;
        });
        submitButton.disabled = true;
        aiGuessButton.disabled = true;
    } else {
        inputs[0].focus();
    }
});

aiGuessButton.addEventListener("click", async () => {
    aiRequestInProgress = true;
    aiGuessButton.disabled = true;
    submitButton.disabled = true;
    inputs.forEach((input) => {
        input.disabled = true;
    });
    message.textContent = "Asking the AI helper for a guess...";

    try {
        const response = await fetch("/api/guess", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                status: game.status,
                guessesRemaining: game.guessesRemaining,
                history: guessHistory
            })
        });
        const result = await response.json();
        if (!response.ok) {
            throw new Error(result.error || "The AI helper request failed.");
        }
        if (!/^[a-z]{6}$/i.test(result.guess)) {
            throw new Error("The AI helper returned an invalid guess.");
        }

        result.guess.split("").forEach((letter, index) => {
            inputs[index].value = letter;
        });
        nextGuessIsFromAI = true;
        aiRequestInProgress = false;
        form.requestSubmit(submitButton);
    } catch (error) {
        message.textContent = `AI helper failed: ${error.message}`;
    } finally {
        aiRequestInProgress = false;
        const roundIsPlaying = game.status === "playing";
        inputs.forEach((input) => {
            input.disabled = !roundIsPlaying;
        });
        submitButton.disabled = !roundIsPlaying;
        aiGuessButton.disabled = !roundIsPlaying;
    }
});
