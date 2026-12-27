"""Application factory."""

from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.auth import current_user
from app.config import Settings
from app.database import reset_database
from app.routers import auth, chat, documents, health

MAX_BODY_BYTES = 2_000_000


async def limit_body_size(
    request: Request, call_next: Callable[[Request], Awaitable[Response]]
) -> Response:
    """Refuse a very large request before reading it."""
    # A chunked request doesn't say how large it is. Browsers don't send them.
    if "transfer-encoding" in request.headers:
        return JSONResponse({"detail": "The request must state its size."}, 411)
    if int(request.headers.get("content-length", 0)) > MAX_BODY_BYTES:
        return JSONResponse({"detail": "The request is too large."}, 413)
    return await call_next(request)


async def refuse_invalid_data(request: Request, error: RequestValidationError) -> JSONResponse:
    """Answer without repeating what was sent, which could be a password."""
    return JSONResponse(
        {"detail": "Something entered isn't valid. Please check it and try again."}, 422
    )


async def set_cache_control(
    request: Request, call_next: Callable[[Request], Awaitable[Response]]
) -> Response:
    """Cache hashed build files for good, never store API data, and recheck everything else."""
    response = await call_next(request)
    path = request.url.path
    if path.startswith("/api/"):
        policy = "no-store"
    elif path.startswith("/_next/static/") and response.status_code < 400:
        policy = "public, max-age=31536000, immutable"
    else:
        policy = "no-cache"
    response.headers["Cache-Control"] = policy
    return response


def create_app(settings: Settings | None = None) -> FastAPI:
    """Build the API and serve the static frontend."""
    settings = settings or Settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        reset_database(settings.db_path)
        yield

    app = FastAPI(
        title="Prelegal",
        lifespan=lifespan,
        docs_url="/api/docs",
        openapi_url="/api/openapi.json",
        redoc_url=None,
    )
    app.state.settings = settings
    app.exception_handler(RequestValidationError)(refuse_invalid_data)
    app.middleware("http")(limit_body_size)
    app.middleware("http")(set_cache_control)
    app.include_router(health.router, prefix="/api")
    app.include_router(auth.router, prefix="/api")
    app.include_router(documents.router, prefix="/api")
    # Each message costs money, so the chat is only for users.
    app.include_router(chat.router, prefix="/api", dependencies=[Depends(current_user)])
    app.frontend("/", directory=settings.static_dir)
    return app
