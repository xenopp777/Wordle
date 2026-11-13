// Zoie D CS133JS

// Gets random word from wordList, then sets the word
function getRandomWord() {
    let randomIndex = Math.floor(Math.random() * wordList.length);
    return wordList[randomIndex];
}

let secretWord = getRandomWord();
let guessesLeft = 7;

// Handles guess
function submitGuess() {
    let input = document.getElementById("guessInput").value.toLowerCase();
    let message = document.getElementById("message");
    let output = document.getElementById("output");

    // 6-letter input validation
    let regex = /^[a-zA-Z]{6}$/;
    if (!regex.test(input)) {
        message.innerHTML = "Enter a 6-letter word.";
        return;
    }

    if (guessesLeft <= 0) {
        message.innerHTML = "No guesses left!";
        return;
    }

    let result = checkGuess(input);

    // display result
    let p = document.createElement("p");
    p.className = "guess";
    p.innerHTML = result;
    output.appendChild(p);

    guessesLeft--;

    // win / lose condition
    if (input === secretWord) {
        message.innerHTML = "You win!";
    } else if (guessesLeft === 0) {
        message.innerHTML = "Game over! Word was: " + secretWord;
    } else {
        message.innerHTML = "Guesses left: " + guessesLeft;
    }

    document.getElementById("guessInput").value = "";
}

// Letter check
function checkGuess(guess) {
    let result = "";

    for (let i = 0; i < 6; i++) {
        if (guess[i] === secretWord[i]) {
            result += `<span class="correct">${guess[i]}</span>`;
        } else if (secretWord.includes(guess[i])) {
            result += `<span class="present">${guess[i]}</span>`;
        } else {
            result += `<span class="wrong">${guess[i]}</span>`;
        }
    }

    return result;
}