---
name: openai-inference
description: Use this to write code to call an LLM using LiteLLM with OpenAI's gpt-6-luna model
---

# Calling an LLM via OpenAI

These instructions allow you to write code to call an LLM with OpenAI as the provider.
This method uses LiteLLM and calls OpenAI directly. Do not use OpenRouter or Cerebras.

## Setup

The OPENAI_API_KEY must be set in the .env file in the project root and loaded in as an environment variable.
Never read, print or commit the .env file.

The uv project must include litellm, pydantic and python-dotenv.
`uv add litellm pydantic python-dotenv`

## Code snippets

Use code like these examples in order to use OpenAI.

### Imports and constants

```python
from dotenv import load_dotenv
from litellm import completion

load_dotenv()

MODEL = "openai/gpt-6-luna"
```

### Code to call OpenAI for a text response

```python
response = completion(model=MODEL, messages=messages, reasoning_effort="none")
result = response.choices[0].message.content
```

### Code to call OpenAI for a Structured Outputs response

```python
response = completion(model=MODEL, messages=messages, response_format=MyBaseModelSubclass, reasoning_effort="none")
result = response.choices[0].message.content
result_as_object = MyBaseModelSubclass.model_validate_json(result)
```

## Tests

Tests must never call the real API. Mock `completion`.