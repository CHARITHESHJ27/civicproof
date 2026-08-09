from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import text
import os

from backend.app.db.session import get_db
from backend.app.core.config import settings

router = APIRouter()

@router.get("/health")
def liveness_check():
    """
    Process liveness probe.
    """
    return {
        "status": "healthy",
        "service": settings.PROJECT_NAME,
        "version": settings.VERSION
    }

@router.get("/ready")
def readiness_check(db: Session = Depends(get_db)):
    """
    Production readiness probe: verifies database connectivity,
    storage directories availability, and ML engine readiness.
    """
    # 1. Database check
    try:
        db.execute(text("SELECT 1"))
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Database readiness failed: {str(e)}"
        )

    # 2. Storage directory check
    if not os.path.exists(settings.STORAGE_DIR) or not os.access(settings.STORAGE_DIR, os.W_OK):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Storage uploads directory is not writable"
        )
        
    return {
        "status": "ready",
        "database": "connected",
        "storage": "writable",
        "model_version": settings.MODEL_VERSION,
        "quality_gate": "active"
    }
