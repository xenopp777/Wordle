# Edited by Zoie D with help from VS Copilot - 11/23/26 - CS212

import json
import os
import re
import sys
from pathlib import Path

from openai import APITimeoutError, APIConnectionError, APIStatusError, OpenAI, OpenAIError

MODEL = "baidu/ernie-5.5-flash-preview:free"
OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1"
WORD_PATTERN = re.compile(r"^[A-Za-z]{6}$")
FEEDBACK_VALUES = {"correct", "present", "absent"}
PROJECT_ROOT = Path(__file__).resolve().parents[2]


class GuessAssistantError(Exception):
    pass


def _load_api_key(dotenv_path=None):
    for variable in ("OPENROUTER_API_KEY", "OPR_KEY"):
        if os.environ.get(variable):
            return os.environ[variable]

    env_path = dotenv_path or PROJECT_ROOT / ".env"
    try:
        with env_path.open(encoding="utf-8") as env_file:
            for raw_line in env_file:
                line = raw_line.strip()
                if not line or line.startswith("#"):
                    continue
                if line.startswith("export "):
                    line = line[len("export "):].lstrip()

                name, separator, value = line.partition("=")
                if not separator or name.strip() not in {"OPR_KEY", "OPENROUTER_API_KEY"}:
                    continue

                value = value.strip()
                if value.startswith(("'", '"')):
                    quote = value[0]
                    end = value.find(quote, 1)
                    if end < 0 or value[end + 1:].strip() and not value[end + 1:].lstrip().startswith("#"):
                        raise GuessAssistantError("The OpenRouter key entry in .env is malformed.")
                    value = value[1:end]
                else:
                    value = value.split("#", 1)[0].strip()
                if value:
                    return value
    except FileNotFoundError:
        return None
    except OSError as error:
        raise GuessAssistantError(f"Could not read the project .env file: {error}.") from error

    return None


def _validate_round(history, guesses_remaining):
    if isinstance(guesses_remaining, bool) or not isinstance(guesses_remaining, int) or guesses_remaining <= 0:
        raise GuessAssistantError("The AI helper is unavailable when no guesses remain.")
    if not isinstance(history, list):
        raise GuessAssistantError("AI helper history must be a list.")

    for entry in history:
        if not isinstance(entry, dict):
            raise GuessAssistantError("AI helper history contains invalid guess feedback.")
        guess = entry.get("guess")
        feedback = entry.get("feedback")
        if (
            not isinstance(guess, str)
            or WORD_PATTERN.fullmatch(guess) is None
            or not isinstance(feedback, list)
            or len(feedback) != 6
            or any(not isinstance(value, str) or value not in FEEDBACK_VALUES for value in feedback)
        ):
            raise GuessAssistantError("AI helper history contains invalid guess feedback.")


def get_guess(history, guesses_remaining, api_key=None, client_factory=OpenAI):
    _validate_round(history, guesses_remaining)
    key = _load_api_key() if api_key is None else api_key
    if not key:
        raise GuessAssistantError("Set OPR_KEY in the project .env or OPENROUTER_API_KEY in the environment.")

    prompt = (
        "Suggest one six-letter English word for this Wordle round. "
        "Feedback values mean: correct is the right letter and position, present is in the word "
        "but in another position, and absent is not in the word. Use the complete history to "
        "choose a useful guess, preferably one not already tried. Return exactly one six-letter "
        "guess using A-Z, with no punctuation, explanation, or formatting.\n"
        f"Guesses remaining: {guesses_remaining}\n"
        f"Guess history: {json.dumps(history, separators=(',', ':'))}"
    )
    client = None
    try:
        client = client_factory(
            api_key=key,
            base_url=OPENROUTER_BASE_URL,
            default_headers={"X-Title": "Wordle Clone"},
            timeout=20,
            max_retries=1
        )
        response = client.chat.completions.create(
            model=MODEL,
            temperature=0.2,
            messages=[
                {
                    "role": "system",
                    "content": "You are a Wordle guess assistant. Follow the requested response format exactly."
                },
                {"role": "user", "content": prompt}
            ]
        )
    except APIStatusError as error:
        raise GuessAssistantError(f"OpenRouter request failed with HTTP {error.status_code}.") from error
    except APITimeoutError as error:
        raise GuessAssistantError("OpenRouter request timed out; the model may be slow. Try again.") from error
    except APIConnectionError as error:
        raise GuessAssistantError("Could not reach OpenRouter.") from error
    except OpenAIError as error:
        raise GuessAssistantError("OpenRouter request failed.") from error
    finally:
        if client is not None:
            client.close()

    try:
        content = response.choices[0].message.content
    except (AttributeError, IndexError, TypeError) as error:
        raise GuessAssistantError("OpenRouter returned an invalid response.") from error

    if not isinstance(content, str):
        raise GuessAssistantError("OpenRouter returned an invalid response.")
    guess = content.strip()
    if WORD_PATTERN.fullmatch(guess) is None:
        raise GuessAssistantError("OpenRouter returned an invalid guess; expected exactly six letters.")
    return guess.lower()


def run_worker(input_stream=None, output_stream=None):
    if input_stream is None:
        input_stream = sys.stdin
    if output_stream is None:
        output_stream = sys.stdout
    output_stream.write(json.dumps({"event": "ready"}) + "\n")
    output_stream.flush()

    for line in input_stream:
        request_id = None
        try:
            request = json.loads(line)
            if not isinstance(request, dict):
                raise GuessAssistantError("AI helper input must be a JSON object.")
            request_id = request.get("id")
            if isinstance(request_id, bool) or not isinstance(request_id, int):
                raise GuessAssistantError("AI helper request is missing a valid id.")
            guess = get_guess(request.get("history"), request.get("guessesRemaining"))
            response = {"id": request_id, "guess": guess}
        except (json.JSONDecodeError, GuessAssistantError) as error:
            response = {"id": request_id, "error": str(error)}

        output_stream.write(json.dumps(response) + "\n")
        output_stream.flush()

    return 0


def main():
    return run_worker()


if __name__ == "__main__":
    sys.exit(main())
