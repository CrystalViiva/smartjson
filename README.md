# SmartJSON

SmartJSON is a small, stateless text-processing application. Submit text in the web interface and receive normalized text plus deterministic word, character, and line counts as structured JSON. Processing happens in the Python API; no external AI service or database is used.

## Features

- Normalizes leading/trailing whitespace and repeated spaces or tabs while preserving line breaks.
- Reports the original and normalized text, word count, character count, and line count.
- Validates input with Pydantic and limits requests to 10,000 characters.
- Provides a responsive interface with request feedback, JSON copy, and clear controls.

## Architecture and technology

- **Backend:** Python 3.12+, FastAPI, Pydantic, Uvicorn.
- **Frontend:** Next.js 15 Pages Router, React 19, TypeScript, Tailwind CSS 4.
- **Tests:** Pytest and FastAPI TestClient.
- **API:** The browser calls the FastAPI service directly. CORS defaults to `http://localhost:4321` and can be configured with `SMARTJSON_CORS_ORIGINS`.

The backend is split into `app/main.py` (routes and app setup), `app/schemas.py` (request/response validation), and `app/processor.py` (text processing). The application has no persistence layer.

## Prerequisites

- Python 3.12 or newer
- [uv](https://docs.astral.sh/uv/)
- Node.js 20 or newer and npm

## Install and run

### Backend

From the repository root:

```sh
cd backend
uv sync --group dev
uv run fastapi dev app/main.py --port 8765
```

The API listens on `http://localhost:8765`.

### Frontend

In another terminal, from the repository root:

```sh
cd frontend
npm install
npm run dev
```

Open <http://localhost:4321>.

The frontend API URL is read from `NEXT_PUBLIC_API_URL`; its default is `http://localhost:8765`. Set it to the deployed backend URL before building the frontend. Configure the backend's `SMARTJSON_CORS_ORIGINS` to a comma-separated list of allowed frontend origins, for example `https://example.com,https://www.example.com`. Whitespace around entries is ignored; empty entries are discarded. If unset, only `http://localhost:4321` is allowed. Credentials are disabled.

## API

### `POST /api/process`

Request:

```json
{
  "text": "  John   purchased 5 laptops.\nPaid in naira.  "
}
```

Success response (`200 OK`):

```json
{
  "status": "success",
  "data": {
    "original_input": "  John   purchased 5 laptops.\nPaid in naira.  ",
    "processed_text": "John purchased 5 laptops.\nPaid in naira.",
    "word_count": 7,
    "character_count": 40,
    "line_count": 2
  }
}
```

Text must contain at least one non-whitespace character and may be at most 10,000 characters. Leading and trailing whitespace is trimmed. Runs of spaces or tabs inside each line become one space; line breaks, including blank lines, are preserved as `\n`. Counts use the processed text: words are whitespace-separated tokens, characters are Python string characters, and lines are its lines. `original_input` always contains the submitted string unchanged.

Validation failures return `422 Unprocessable Entity` in this form:

```json
{
  "status": "error",
  "detail": "Request validation failed.",
  "errors": [
    { "field": "text", "message": "Field required", "type": "missing" }
  ]
}
```

HTTP exceptions use the same `status`, `detail`, and `errors` fields while preserving their HTTP status; unexpected server errors return a generic `500` response without internal details. For deployment, set `SMARTJSON_CORS_ORIGINS` in the backend environment and `NEXT_PUBLIC_API_URL` in the frontend build environment to the public API URL. For example, use `https://api.example.com` for the frontend API URL and `https://example.com` as the backend allowed origin. These variables belong in the hosting provider's environment configuration; rebuild the frontend after changing `NEXT_PUBLIC_API_URL`.

### Health and API documentation

- `GET /health` returns `{"status":"ok"}` when the stateless application is available.
- Interactive Swagger UI: <http://localhost:8765/docs>
- OpenAPI JSON: <http://localhost:8765/openapi.json>

## Tests and checks

From the repository root:

```sh
cd backend
python -m pytest
```

Frontend checks:

```sh
cd frontend
npm.cmd run lint
npm.cmd run build
```

The Makefile provides `make backend`, `make frontend`, `make test`, `make lint`, and `make build` shortcuts.

## Production build

Build the frontend with:

```sh
cd frontend
npm run build
npm run start
```

Run the backend with a production ASGI server, for example:

```sh
cd backend
uv run uvicorn app.main:app --host 0.0.0.0 --port 8765
```
