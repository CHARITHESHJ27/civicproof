import os
from typing import List, Set
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    PROJECT_NAME: str = "CivicProof"
    VERSION: str = "0.1.0"
    API_V1_STR: str = "/api/v1"
    
    # Security & Auth
    SECRET_KEY: str = os.getenv("SECRET_KEY", "civicproof-super-secret-production-key-2026-zerops")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    
    # Database
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./civicproof.db")
    
    # Storage
    STORAGE_DIR: str = os.getenv("STORAGE_DIR", "./storage/uploads")
    THUMBNAILS_DIR: str = os.getenv("THUMBNAILS_DIR", "./storage/thumbnails")
    MAX_UPLOAD_SIZE_BYTES: int = 15 * 1024 * 1024  # 15 MB
    ALLOWED_EXTENSIONS: Set[str] = {"jpg", "jpeg", "png", "webp"}
    
    # Computer Vision Quality Gate Thresholds
    BLUR_THRESHOLD: float = 100.0  # Laplacian variance threshold
    MIN_BRIGHTNESS: float = 40.0   # 0-255 scale
    MAX_BRIGHTNESS: float = 220.0  # 0-255 scale
    MIN_CONTRAST: float = 18.0     # Std dev of grayscale
    MIN_QUALITY_SCORE: float = 50.0 # Minimum overall quality score to pass without warning
    
    # Duplicate Detection & Geospatial
    DUPLICATE_DISTANCE_METERS: float = 50.0  # Proximity in meters
    DUPLICATE_PHASH_THRESHOLD: int = 12       # Hamming distance on 64-bit pHash
    DUPLICATE_TIME_WINDOW_DAYS: int = 30     # Active window
    
    # Model Metadata & Versioning
    MODEL_NAME: str = "road_damage_detector"
    MODEL_VERSION: str = "v0.1.0"
    DATASET_VERSION: str = "rdd2022-v1"
    PREPROCESS_VERSION: str = "preprocess-v1"
    
    # CORS
    BACKEND_CORS_ORIGINS: List[str] = [
        "http://localhost",
        "http://localhost:3000",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
        "http://127.0.0.1:3000",
        "*"
    ]

    class Config:
        case_sensitive = True
        extra = "allow"

settings = Settings()

# Ensure storage directories exist
os.makedirs(settings.STORAGE_DIR, exist_ok=True)
os.makedirs(settings.THUMBNAILS_DIR, exist_ok=True)
