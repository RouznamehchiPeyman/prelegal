"""Text that is safe to store and send."""

from typing import Annotated

from pydantic import AfterValidator


def _check_encodable(text: str) -> str:
    """Refuse half a character, which JSON allows but UTF-8 can't write."""
    try:
        text.encode()
    except UnicodeEncodeError:
        raise ValueError("Text contains a broken character") from None
    return text


Text = Annotated[str, AfterValidator(_check_encodable)]
