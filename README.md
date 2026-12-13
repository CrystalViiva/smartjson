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
- **API:** The browser calls the FastAPI service directly. CORS allows `http://localhost:4321`.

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

The backend URL is read from `frontend/.env.development` as `NEXT_PUBLIC_API_URL`; its default is `http://localhost:8765`. For another environment, set that variable before building the frontend and allow the frontend origin in the backend CORS configuration.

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
    "word_count": 8,
    "character_count": 40,
    "line_count": 2
  }
}
```

Empty or whitespace-only text, missing `text`, values of the wrong type, and text longer than 10,000 characters receive FastAPI's structured `422 Unprocessable Entity` validation response. Unexpected server errors return a generic `500` response without internal details.

### Health and API documentation

- `GET /health` returns `{"status":"ok"}` when the stateless application is available.
- Interactive Swagger UI: <http://localhost:8765/docs>
- OpenAPI JSON: <http://localhost:8765/openapi.json>

## Tests and checks

From the repository root:

```sh
cd backend
uv run pytest
```

Frontend checks:

```sh
cd frontend
npm run lint
npm run build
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
