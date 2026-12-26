"""Calls to the AI model."""

from dotenv import load_dotenv
from litellm import completion
from pydantic import BaseModel

load_dotenv()

MODEL = "openai/gpt-6-luna"
TIMEOUT_SECONDS = 30


def complete[T: BaseModel](messages: list[dict[str, str]], response_model: type[T]) -> T:
    """Send a conversation to the model and return its structured answer."""
    response = completion(
        model=MODEL,
        messages=messages,
        response_format=response_model,
        reasoning_effort="none",
        timeout=TIMEOUT_SECONDS,
        max_retries=0,
    )
    return response_model.model_validate_json(response.choices[0].message.content)
