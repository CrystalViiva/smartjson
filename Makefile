# Convenience targets. The README documents the underlying commands.

.PHONY: backend frontend test build lint

backend:       ## Run the FastAPI dev server (port 8765)
	cd backend && uv run fastapi dev app/main.py --port 8765

frontend:      ## Run the Next.js dev server (port 4321)
	cd frontend && npm run dev

test:          ## Run backend tests
	cd backend && uv run pytest

build:         ## Build the frontend for production
	cd frontend && npm run build

lint:          ## Lint and type-check the frontend
	cd frontend && npm run lint
