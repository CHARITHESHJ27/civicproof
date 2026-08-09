from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, JSON
from datetime import datetime, timezone
from backend.app.db.session import Base

class ModelVersion(Base):
    __tablename__ = "model_versions"

    id = Column(Integer, primary_key=True, index=True)
    model_name = Column(String(100), index=True, nullable=False)
    version = Column(String(50), unique=True, index=True, nullable=False) # e.g. "v0.1.0"
    dataset_version = Column(String(50), nullable=False) # e.g. "rdd2022-v1"
    
    is_active = Column(Boolean, default=True)
    is_production = Column(Boolean, default=True)
    
    # Validation metrics measured
    precision = Column(Float, nullable=True)
    recall = Column(Float, nullable=True)
    f1_score = Column(Float, nullable=True)
    mean_average_precision = Column(Float, nullable=True)
    avg_inference_latency_ms = Column(Float, nullable=True)
    class_metrics = Column(JSON, nullable=True)  # per-class precision/recall
    
    artifact_path = Column(String(500), nullable=True)
    notes = Column(String(500), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
