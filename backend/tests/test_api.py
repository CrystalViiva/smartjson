from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_valid_input_and_response_structure() -> None:
    response = client.post("/api/process", json={"text": "Example input"})

    assert response.status_code == 200
    assert response.json() == {
        "status": "success",
        "data": {
            "original_input": "Example input",
            "processed_text": "Example input",
            "word_count": 2,
            "character_count": 13,
            "line_count": 1,
        },
    }


def test_empty_input_is_rejected() -> None:
    response = client.post("/api/process", json={"text": ""})

    assert response.status_code == 422
    assert "at least one" in response.json()["detail"][0]["msg"]


def test_whitespace_only_input_is_rejected() -> None:
    response = client.post("/api/process", json={"text": " \n\t "})

    assert response.status_code == 422
    assert "at least one" in response.json()["detail"][0]["msg"]


def test_missing_text_field_is_rejected() -> None:
    response = client.post("/api/process", json={})

    assert response.status_code == 422
    assert response.json()["detail"][0]["type"] == "missing"


def test_invalid_data_type_is_rejected() -> None:
    response = client.post("/api/process", json={"text": 42})

    assert response.status_code == 422


def test_input_over_maximum_length_is_rejected() -> None:
    response = client.post("/api/process", json={"text": "a" * 10_001})

    assert response.status_code == 422
    assert response.json()["detail"][0]["type"] == "string_too_long"


def test_input_at_maximum_length_is_accepted() -> None:
    response = client.post("/api/process", json={"text": "a" * 10_000})

    assert response.status_code == 200
    assert response.json()["data"]["character_count"] == 10_000


def test_word_count() -> None:
    response = client.post("/api/process", json={"text": "one two  three"})

    assert response.json()["data"]["word_count"] == 3


def test_character_count_is_for_processed_text() -> None:
    response = client.post("/api/process", json={"text": "  hello   world  "})

    assert response.json()["data"]["character_count"] == len("hello world")


def test_line_count_preserves_line_breaks() -> None:
    response = client.post("/api/process", json={"text": "first\nsecond\nthird"})

    assert response.json()["data"]["line_count"] == 3


def test_whitespace_is_trimmed_and_normalized() -> None:
    response = client.post("/api/process", json={"text": "  hello   world \n  next\tline  "})

    assert response.json()["data"]["processed_text"] == "hello world\nnext line"


def test_health_endpoint() -> None:
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
