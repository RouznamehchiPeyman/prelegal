"""Application factory."""

from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, Response

from app.config import Settings
from app.database import reset_database
from app.routers import chat, health


async def set_cache_control(
    request: Request, call_next: Callable[[Request], Awaitable[Response]]
) -> Response:
    """Cache hashed build files for good, and make browsers recheck everything else."""
    response = await call_next(request)
    hashed = request.url.path.startswith("/_next/static/") and response.status_code < 400
    response.headers["Cache-Control"] = (
        "public, max-age=31536000, immutable" if hashed else "no-cache"
    )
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
    app.middleware("http")(set_cache_control)
    app.include_router(health.router, prefix="/api")
    app.include_router(chat.router, prefix="/api")
    app.frontend("/", directory=settings.static_dir)
    return app
