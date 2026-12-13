from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

MAX_INPUT_LENGTH = 10_000


class ProcessRequest(BaseModel):
    """Text submitted for deterministic normalization and analysis."""

    model_config = ConfigDict(extra="forbid")

    text: str = Field(
        max_length=MAX_INPUT_LENGTH,
        description="Text to normalize and analyze (up to 10,000 characters).",
    )

    @field_validator("text")
    @classmethod
    def text_must_not_be_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Text must contain at least one non-whitespace character.")
        return value


class ProcessResult(BaseModel):
    original_input: str
    processed_text: str
    word_count: int
    character_count: int
    line_count: int


class ProcessResponse(BaseModel):
    status: Literal["success"]
    data: ProcessResult
