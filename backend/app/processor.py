import re

from .schemas import ProcessResult


def process_text(text: str) -> ProcessResult:
    """Trim text and collapse horizontal whitespace while preserving lines."""
    trimmed = text.strip()
    normalized = "\n".join(
        re.sub(r"[^\S\n]+", " ", line).strip()
        for line in trimmed.splitlines()
    )
    return ProcessResult(
        original_input=text,
        processed_text=normalized,
        word_count=len(normalized.split()),
        character_count=len(normalized),
        line_count=len(normalized.splitlines()),
    )
