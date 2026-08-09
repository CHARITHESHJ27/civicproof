import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from contextlib import asynccontextmanager

from backend.app.core.config import settings
from backend.app.core.logging import setup_logging, RequestCorrelationMiddleware
from backend.app.db.session import SessionLocal
from backend.app.db.init_db import init_db

# API Routers
from backend.app.api.v1.auth import router as auth_router
from backend.app.api.v1.reports import router as reports_router
from backend.app.api.v1.resolution import router as resolution_router
from backend.app.api.v1.moderation import router as moderation_router
from backend.app.api.v1.public import router as public_router
from backend.app.api.v1.metrics import router as metrics_router
from backend.app.api.v1.health import router as health_router

setup_logging()

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Initialize Database & Seed Default Roles and Models
    db = SessionLocal()
    try:
        init_db(db)
    finally:
        db.close()
    yield

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Production-Grade Civic Infrastructure Reporting & Resolution Verification Platform",
    lifespan=lifespan
)

# Request Correlation & Structured Logging Middleware
app.add_middleware(RequestCorrelationMiddleware)

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.BACKEND_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# API Routers
api_v1_prefix = settings.API_V1_STR
app.include_router(health_router, prefix=api_v1_prefix, tags=["Health"])
app.include_router(auth_router, prefix=f"{api_v1_prefix}/auth", tags=["Auth & RBAC"])
app.include_router(reports_router, prefix=f"{api_v1_prefix}/reports", tags=["Reports & Evidence"])
app.include_router(resolution_router, prefix=api_v1_prefix, tags=["Resolution Verification"])
app.include_router(moderation_router, prefix=f"{api_v1_prefix}/moderation", tags=["Reviewer & Moderation"])
app.include_router(public_router, prefix=f"{api_v1_prefix}/public", tags=["Public Sanitized Sharing"])
app.include_router(metrics_router, prefix=f"{api_v1_prefix}/metrics", tags=["Observability & ML Metrics"])

# Static Storage Mounts
os.makedirs(settings.STORAGE_DIR, exist_ok=True)
os.makedirs(settings.THUMBNAILS_DIR, exist_ok=True)
app.mount("/api/v1/storage/uploads", StaticFiles(directory=settings.STORAGE_DIR), name="uploads")
app.mount("/api/v1/storage/thumbnails", StaticFiles(directory=settings.THUMBNAILS_DIR), name="thumbnails")

# Mount Frontend static files if directory exists
frontend_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "frontend")
if os.path.exists(frontend_dir):
    app.mount("/", StaticFiles(directory=frontend_dir, html=True), name="frontend")
