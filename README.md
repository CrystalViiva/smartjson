# SmartJSON

SmartJSON is a small, stateless text-processing application. Submit text in the web interface to receive normalized text and deterministic word, character, and line counts as JSON. Processing happens in the Python API; the project uses no database or external AI service.

## Features

- Normalizes leading/trailing whitespace and repeated spaces or tabs while preserving line breaks.
- Reports the original and normalized text, word count, character count, and line count.
- Validates input with Pydantic and limits requests to 10,000 characters.
- Provides a responsive interface with validation feedback, loading and success states, JSON copy, and clear controls.

## Architecture and technology

- **Backend:** Python 3.12+, FastAPI, Pydantic, Uvicorn.
- **Frontend:** Next.js 15 Pages Router, React 19, TypeScript, Tailwind CSS 4.
- **Tests:** Pytest and FastAPI TestClient on the backend; Vitest, jsdom, and React Testing Library on the frontend.
- **API:** The browser calls the FastAPI service directly. CORS defaults to `http://localhost:4321` and can be configured with `SMARTJSON_CORS_ORIGINS`.

The backend is split into `app/main.py` (routes and app setup), `app/schemas.py` (request/response validation), and `app/processor.py` (text processing). The application has no persistence layer.

## Prerequisites

- Python 3.12 or newer
- [uv](https://docs.astral.sh/uv/)
- Node.js 24 or newer and npm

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
npm ci
npm run dev
```

Open <http://localhost:4321>.

The frontend API URL is read from `NEXT_PUBLIC_API_URL`; its default is `http://localhost:8765`. To point the frontend to another backend, create `frontend/.env.local` with `NEXT_PUBLIC_API_URL=https://api.example.com` before building. Set `SMARTJSON_CORS_ORIGINS` in the backend's environment to a comma-separated list of allowed frontend origins, such as `https://example.com,https://www.example.com`. Whitespace around entries is ignored and empty entries are discarded. If unset, only `http://localhost:4321` is allowed. Credentials are disabled. Set environment variables through your hosting provider for deployment; rebuild the frontend after changing `NEXT_PUBLIC_API_URL`.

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

Text must contain at least one non-whitespace character and may be at most 10,000 characters. Leading and trailing whitespace is trimmed. Runs of spaces or tabs inside each line become one space; internal line breaks, including blank lines, are preserved as `\n`. Counts use the processed text: words are whitespace-separated tokens, characters are Python string characters, and lines are its lines. `original_input` always contains the submitted string unchanged.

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

`GET /health` returns `{"status":"ok"}`. Interactive Swagger UI is at <http://localhost:8765/docs>, and OpenAPI JSON is at <http://localhost:8765/openapi.json>.

## Tests and checks

Backend, from the `backend` directory:

```sh
uv run python -m pytest
```

Frontend, from the `frontend` directory:

```sh
npm test
npm run lint
npm run build
```

On pushes and pull requests, GitHub Actions installs the locked backend and frontend dependencies, runs both test suites, lints the frontend, and builds it for production. The workflow caches uv and npm dependencies. It does not deploy the application.

## Production build

Build the frontend with:

```sh
cd frontend
npm ci
npm run build
npm run start
```

Run the backend with a production ASGI server, for example:

```sh
cd backend
uv run uvicorn app.main:app --host 0.0.0.0 --port 8765
```

Set the backend's `SMARTJSON_CORS_ORIGINS` and frontend build's `NEXT_PUBLIC_API_URL` to their public deployment origins as described above.

## Deployment

The application is prepared for a separate frontend and API deployment. A practical free demo arrangement is a Vercel project rooted at `frontend` and a Render Web Service rooted at `backend`, both connected to this GitHub repository. On Render, install with `uv sync --frozen --no-dev` and start with `uv run uvicorn app.main:app --host 0.0.0.0 --port $PORT`. Set `NEXT_PUBLIC_API_URL` on Vercel to the Render API origin (without `/api/process`) and set `SMARTJSON_CORS_ORIGINS` on Render to the Vercel site origin. The frontend variable is read at build time, so redeploy after changing it.

Free hosting has limits: Vercel Hobby is intended for personal, non-commercial use and can pause workloads when usage limits are reached. Render free web services spin down after 15 minutes without traffic, so the first request after idle can take about a minute. Review the providers' current [Vercel Hobby limits](https://vercel.com/docs/plans/hobby) and [Render free instance limits](https://render.com/docs/free) before relying on a public demo. Production deployment is not configured in this repository yet.
