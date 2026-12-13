import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .processor import process_text
from .schemas import ProcessRequest, ProcessResponse, ProcessResult

logger = logging.getLogger("uvicorn.error")

app = FastAPI(title="SmartJSON API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:4321"],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


@app.get("/health", tags=["health"])
def health() -> dict[str, str]:
    """Report that the stateless application is ready to process requests."""
    return {"status": "ok"}


@app.post("/api/process", response_model=ProcessResponse, tags=["processing"])
def process(request: ProcessRequest) -> ProcessResponse:
    """Normalize submitted text and return deterministic text statistics."""
    result = process_text(request.text)
    return ProcessResponse(status="success", data=result)


@app.exception_handler(Exception)
async def unexpected_error_handler(
    request: Request, exc: Exception
) -> JSONResponse:
    """Return a stable error body without exposing implementation details."""
    logger.error(
        "Unhandled error while handling %s %s",
        request.method,
        request.url.path,
        exc_info=exc,
    )
    return JSONResponse(
        status_code=500,
        content={"status": "error", "detail": "An unexpected error occurred."},
    )
