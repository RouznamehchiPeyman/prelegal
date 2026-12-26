"""Health check."""

from fastapi import APIRouter

from app.database import Database

router = APIRouter()


@router.get("/health")
def health(db: Database) -> dict[str, str]:
    """Report that the app is up and the users table is readable."""
    db.execute("SELECT 1 FROM users LIMIT 1")
    return {"status": "ok"}
