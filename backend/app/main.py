"""Application factory."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.config import Settings
from app.database import reset_database
from app.routers import health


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
    app.include_router(health.router, prefix="/api")
    app.frontend("/", directory=settings.static_dir)
    return app
