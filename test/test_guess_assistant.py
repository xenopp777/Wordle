# Edited by Zoie D with help from VS Copilot - 11/23/26 - CS212

import io
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch

from openai import APITimeoutError, APIStatusError

from src.ai.guess_assistant import (
    OPENROUTER_BASE_URL,
    GuessAssistantError,
    MODEL,
    _load_api_key,
    get_guess,
    run_worker
)


def create_fake_client(content=None, error=None):
    create_completion = Mock()
    if error is not None:
        create_completion.side_effect = error
    else:
        create_completion.return_value = SimpleNamespace(
            choices=[SimpleNamespace(message=SimpleNamespace(content=content))]
        )
    client = SimpleNamespace(
        chat=SimpleNamespace(completions=SimpleNamespace(create=create_completion)),
        close=Mock()
    )
    return client, create_completion


class GuessAssistantTests(unittest.TestCase):
    def test_sends_model_and_history_and_returns_normalized_guess(self):
        client, create_completion = create_fake_client(" PLANET\n")
        client_factory = Mock(return_value=client)
        history = [{"guess": "silver", "feedback": ["absent"] * 6}]
        guess = get_guess(history, 4, api_key="test-key", client_factory=client_factory)
        client_options = client_factory.call_args.kwargs
        completion_options = create_completion.call_args.kwargs

        self.assertEqual(guess, "planet")
        self.assertEqual(client_options["api_key"], "test-key")
        self.assertEqual(client_options["base_url"], OPENROUTER_BASE_URL)
        self.assertEqual(client_options["timeout"], 20)
        self.assertEqual(client_options["max_retries"], 1)
        self.assertEqual(client_options["default_headers"], {"X-Title": "Wordle Clone"})
        self.assertEqual(completion_options["model"], MODEL)
        self.assertIn('"guess":"silver"', completion_options["messages"][1]["content"])
        client.close.assert_called_once_with()

    def test_rejects_non_guess_model_responses(self):
        for content in ("Guess: planet", "planet and peach", "plan3t"):
            with self.subTest(content=content):
                client, _ = create_fake_client(content)
                client_factory = Mock(return_value=client)
                with self.assertRaisesRegex(GuessAssistantError, "exactly six letters"):
                    get_guess([], 7, api_key="test-key", client_factory=client_factory)

    def test_reports_http_failure_without_returning_a_guess(self):
        response = SimpleNamespace(status_code=429, headers={}, request=SimpleNamespace())
        error = APIStatusError("Rate limited", response=response, body=None)
        client, _ = create_fake_client(error=error)

        with self.assertRaisesRegex(GuessAssistantError, "HTTP 429"):
            get_guess([], 7, api_key="test-key", client_factory=lambda **kwargs: client)
        client.close.assert_called_once_with()

    def test_reports_timeout_without_returning_a_guess(self):
        client, _ = create_fake_client(error=APITimeoutError(request=SimpleNamespace()))

        with self.assertRaisesRegex(GuessAssistantError, "request timed out"):
            get_guess([], 7, api_key="test-key", client_factory=lambda **kwargs: client)
        client.close.assert_called_once_with()

    def test_rejects_malformed_sdk_responses(self):
        client, create_completion = create_fake_client()
        create_completion.return_value = SimpleNamespace(choices=[])

        with self.assertRaisesRegex(GuessAssistantError, "invalid response"):
            get_guess([], 7, api_key="test-key", client_factory=lambda **kwargs: client)

    def test_requires_an_api_key_and_positive_remaining_guesses(self):
        with self.assertRaisesRegex(GuessAssistantError, "OPR_KEY"):
            get_guess([], 7, api_key="")
        with self.assertRaisesRegex(GuessAssistantError, "no guesses remain"):
            get_guess([], 0, api_key="test-key")

    def test_reads_opr_key_from_dotenv_and_prefers_process_environment(self):
        with TemporaryDirectory() as directory:
            dotenv_path = Path(directory) / ".env"
            dotenv_path.write_text('OPR_KEY = "dotenv-test-key" # local key\n', encoding="utf-8")
            with patch.dict(os.environ, {}, clear=True):
                self.assertEqual(_load_api_key(dotenv_path), "dotenv-test-key")
            with patch.dict(os.environ, {"OPENROUTER_API_KEY": "environment-key"}, clear=True):
                self.assertEqual(_load_api_key(dotenv_path), "environment-key")

    def test_worker_handles_multiple_requests_and_surfaces_each_result(self):
        requests = [
            {"id": 1, "history": [], "guessesRemaining": 7},
            {"id": 2, "history": [], "guessesRemaining": 6}
        ]
        input_stream = io.StringIO("\n".join(json.dumps(request) for request in requests) + "\n")
        output_stream = io.StringIO()
        with patch(
            "src.ai.guess_assistant.get_guess",
            side_effect=[GuessAssistantError("OpenRouter unavailable."), "planet"]
        ) as request_guess:
            result = run_worker(input_stream, output_stream)

        responses = [json.loads(line) for line in output_stream.getvalue().splitlines()]
        self.assertEqual(result, 0)
        self.assertEqual(responses[0], {"event": "ready"})
        self.assertEqual(responses[1], {"id": 1, "error": "OpenRouter unavailable."})
        self.assertEqual(responses[2], {"id": 2, "guess": "planet"})
        self.assertEqual(request_guess.call_count, 2)


if __name__ == "__main__":
    unittest.main()
