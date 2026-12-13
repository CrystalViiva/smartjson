import logging
import os

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from .processor import process_text
from .schemas import ProcessRequest, ProcessResponse, ProcessResult

logger = logging.getLogger("uvicorn.error")

app = FastAPI(title="SmartJSON API", version="1.0.0")


def configured_cors_origins() -> list[str]:
    """Read allowed browser origins from the deployment environment."""
    configured = os.getenv("SMARTJSON_CORS_ORIGINS")
    if configured is None:
        return ["http://localhost:4321"]
    return [origin.strip() for origin in configured.split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=configured_cors_origins(),
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


@app.exception_handler(RequestValidationError)
async def request_validation_error_handler(
    request: Request, exc: RequestValidationError
) -> JSONResponse:
    """Return validation issues without echoing submitted values."""
    errors = []
    for error in exc.errors():
        location = [str(part) for part in error.get("loc", ()) if part != "body"]
        errors.append(
            {
                "field": ".".join(location) or "request",
                "message": str(error.get("msg", "Invalid value.")),
                "type": str(error.get("type", "value_error")),
            }
        )
    return JSONResponse(
        status_code=422,
        content={
            "status": "error",
            "detail": "Request validation failed.",
            "errors": errors,
        },
    )


@app.exception_handler(StarletteHTTPException)
async def http_error_handler(
    request: Request, exc: StarletteHTTPException
) -> JSONResponse:
    """Return HTTP errors in the same documented envelope as validation errors."""
    # HTTP errors can include implementation details when raised by internal
    # code. Keep server-side failures generic while preserving useful 4xx detail.
    if exc.status_code >= 500:
        detail = "An unexpected error occurred."
    else:
        detail = exc.detail if isinstance(exc.detail, str) else "Request failed."
    return JSONResponse(
        status_code=exc.status_code,
        content={"status": "error", "detail": detail, "errors": []},
        headers=exc.headers,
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
        content={
            "status": "error",
            "detail": "An unexpected error occurred.",
            "errors": [],
        },
    )
