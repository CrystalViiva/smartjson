import asyncio

from fastapi.testclient import TestClient

from app.main import app, configured_cors_origins

client = TestClient(app)


def test_success_response_structure_and_original_input() -> None:
    source = "Example input"
    response = client.post("/api/process", json={"text": source})

    assert response.status_code == 200
    assert response.json() == {
        "status": "success",
        "data": {
            "original_input": source,
            "processed_text": source,
            "word_count": 2,
            "character_count": 13,
            "line_count": 1,
        },
    }


def assert_validation_error(response, field: str, error_type: str) -> None:
    assert response.status_code == 422
    body = response.json()
    assert body["status"] == "error"
    assert body["detail"] == "Request validation failed."
    assert body["errors"]
    assert body["errors"][0]["field"] == field
    assert body["errors"][0]["type"] == error_type
    assert isinstance(body["errors"][0]["message"], str)


def test_empty_and_whitespace_only_strings_are_rejected() -> None:
    for value in ("", " \n\t "):
        response = client.post("/api/process", json={"text": value})
        assert_validation_error(response, "text", "value_error")
        assert "at least one" in response.json()["errors"][0]["message"]


def test_missing_text_field_is_rejected() -> None:
    assert_validation_error(
        client.post("/api/process", json={}), "text", "missing"
    )


def test_wrong_input_type_is_rejected() -> None:
    assert_validation_error(
        client.post("/api/process", json={"text": 42}), "text", "string_type"
    )


def test_input_over_limit_is_rejected_and_exact_limit_is_accepted() -> None:
    too_long = client.post("/api/process", json={"text": "a" * 10_001})
    assert_validation_error(too_long, "text", "string_too_long")

    maximum = client.post("/api/process", json={"text": "a" * 10_000})
    assert maximum.status_code == 200
    assert maximum.json()["data"]["character_count"] == 10_000


def test_unexpected_request_fields_are_rejected() -> None:
    response = client.post("/api/process", json={"text": "valid", "extra": True})
    assert_validation_error(response, "extra", "extra_forbidden")


def test_whitespace_separated_word_count_and_horizontal_normalization() -> None:
    response = client.post("/api/process", json={"text": "  one   two\tthree  "})
    data = response.json()["data"]

    assert data["processed_text"] == "one two three"
    assert data["word_count"] == 3
    assert data["character_count"] == len("one two three")
    assert data["original_input"] == "  one   two\tthree  "


def test_internal_blank_lines_and_crlf_are_preserved_as_lines() -> None:
    source = "  first\r\n\r\n  second\r\nthird  "
    response = client.post("/api/process", json={"text": source})
    data = response.json()["data"]

    assert data["original_input"] == source
    assert data["processed_text"] == "first\n\nsecond\nthird"
    assert data["word_count"] == 3
    assert data["line_count"] == 4
    assert data["character_count"] == len("first\n\nsecond\nthird")


def test_leading_trailing_whitespace_and_punctuation_are_normalized_only_at_edges() -> None:
    source = " \tHello,   world!\nIt's still here. \n "
    response = client.post("/api/process", json={"text": source})
    data = response.json()["data"]

    assert data["original_input"] == source
    assert data["processed_text"] == "Hello, world!\nIt's still here."
    assert data["word_count"] == 5
    assert data["line_count"] == 2


def test_unicode_text_is_retained_and_counted() -> None:
    source = "  こんにちは、   世界！\nCafé 😊  "
    response = client.post("/api/process", json={"text": source})
    data = response.json()["data"]
    expected = "こんにちは、 世界！\nCafé 😊"

    assert data["original_input"] == source
    assert data["processed_text"] == expected
    assert data["word_count"] == len(expected.split())
    assert data["character_count"] == len(expected)
    assert data["line_count"] == 2


def test_http_exceptions_use_consistent_error_structure() -> None:
    response = client.get("/not-found")

    assert response.status_code == 404
    assert response.json() == {
        "status": "error",
        "detail": "Not Found",
        "errors": [],
    }


def test_health_endpoint() -> None:
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_cors_origin_configuration(monkeypatch) -> None:
    monkeypatch.delenv("SMARTJSON_CORS_ORIGINS", raising=False)
    assert configured_cors_origins() == ["http://localhost:4321"]

    monkeypatch.setenv(
        "SMARTJSON_CORS_ORIGINS", " https://example.com, , https://www.example.com "
    )
    assert configured_cors_origins() == [
        "https://example.com",
        "https://www.example.com",
    ]


def test_cors_allows_configured_frontend_origin() -> None:
    response = client.get(
        "/health", headers={"Origin": "http://localhost:4321"}
    )

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "http://localhost:4321"
    assert "access-control-allow-credentials" not in response.headers


def test_cors_does_not_allow_unconfigured_origin() -> None:
    response = client.get(
        "/health", headers={"Origin": "https://untrusted.example"}
    )

    assert response.status_code == 200
    assert "access-control-allow-origin" not in response.headers


def test_cors_preflight_allows_process_post_and_content_type() -> None:
    response = client.options(
        "/api/process",
        headers={
            "Origin": "http://localhost:4321",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        },
    )

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "http://localhost:4321"
    assert "POST" in response.headers["access-control-allow-methods"]
    assert "content-type" in response.headers["access-control-allow-headers"].lower()


def test_http_server_error_does_not_expose_exception_detail() -> None:
    from fastapi import HTTPException
    from starlette.requests import Request

    from app.main import http_error_handler

    request = Request({"type": "http", "method": "GET", "path": "/test"})
    response = asyncio.run(
        http_error_handler(
            request,
            HTTPException(status_code=500, detail="C:\\private\\traceback.py token=secret"),
        )
    )

    assert response.status_code == 500
    assert response.body == b'{"status":"error","detail":"An unexpected error occurred.","errors":[]}'


def test_unexpected_error_handler_returns_generic_error_envelope() -> None:
    from starlette.requests import Request

    from app.main import unexpected_error_handler

    request = Request(
        {
            "type": "http",
            "method": "GET",
            "path": "/test",
            "headers": [],
            "server": ("testserver", 80),
            "client": ("testclient", 50000),
        }
    )
    private_details = "C:\\private\\traceback.py token=secret"
    response = asyncio.run(
        unexpected_error_handler(request, RuntimeError(private_details))
    )

    assert response.status_code == 500
    assert response.body == (
        b'{"status":"error","detail":"An unexpected error occurred.","errors":[]}'
    )
    assert private_details.encode() not in response.body
    assert b"Traceback" not in response.body
