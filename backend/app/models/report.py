from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Text, JSON
from sqlalchemy.orm import relationship
import enum
from datetime import datetime, timezone
from backend.app.db.session import Base

class ReportStatus(str, enum.Enum):
    SUBMITTED = "submitted"
    PROCESSING = "processing"
    PROCESSING_FAILED = "processing_failed"
    PENDING_REVIEW = "pending_review"
    VERIFIED = "verified"
    ACTION_REQUIRED = "action_required"
    IN_PROGRESS = "in_progress"
    RESOLVED_PENDING_VERIFICATION = "resolved_pending_verification"
    RESOLVED = "resolved"
    REJECTED = "rejected"
    DUPLICATE_MERGED = "duplicate_merged"

class DamageClass(str, enum.Enum):
    POTHOLE = "pothole"
    ALLIGATOR_CRACK = "alligator_crack"
    LONGITUDINAL_CRACK = "longitudinal_crack"
    TRANSVERSE_CRACK = "transverse_crack"
    OTHER_ROAD_DAMAGE = "other_road_damage"

class SeverityLevel(str, enum.Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"

class Report(Base):
    __tablename__ = "reports"

    id = Column(Integer, primary_key=True, index=True)
    report_code = Column(String(50), unique=True, index=True, nullable=False) # e.g. "CP-1042"
    creator_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    category = Column(String(50), default="road_damage", nullable=False)
    
    status = Column(String(50), default=ReportStatus.SUBMITTED.value, index=True, nullable=False)
    failure_reason = Column(Text, nullable=True)
    
    # Decoupled AI and Evidence scores
    model_confidence = Column(Float, default=0.0)      # Raw ML detector confidence (0.0 - 1.0)
    image_quality_score = Column(Float, default=0.0)   # OpenCV quality score (0.0 - 100.0)
    evidence_score = Column(Float, default=0.0)        # Overall multi-factor evidence score (0.0 - 100.0)
    evidence_strength = Column(String(20), default="LOW") # "LOW", "MEDIUM", "HIGH"
    
    # Priority & Recommendations
    priority_score = Column(Float, default=0.0)        # AI-assisted priority rank
    severity = Column(String(20), default=SeverityLevel.MEDIUM.value)
    ai_recommendation = Column(String(255), nullable=True) # e.g. "Patch pothole with hot-mix asphalt"
    is_recommendation_disclaimed = Column(Boolean, default=True) # Must always be True per Responsible AI
    
    # Duplicate indicators
    is_duplicate = Column(Boolean, default=False)
    merged_into_report_id = Column(Integer, ForeignKey("reports.id"), nullable=True)
    perceptual_hash = Column(String(64), index=True, nullable=True)
    
    # Confirmation count
    confirmation_count = Column(Integer, default=0)
    
    # Metadata & Timestamps
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), index=True)
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    # Relationships
    creator = relationship("User", back_populates="reports")
    evidence = relationship("ReportEvidence", back_populates="report", uselist=False, cascade="all, delete-orphan")
    prediction = relationship("ReportPrediction", back_populates="report", uselist=False, cascade="all, delete-orphan")
    location = relationship("ReportLocation", back_populates="report", uselist=False, cascade="all, delete-orphan")
    confirmations = relationship("ReportConfirmation", back_populates="report", cascade="all, delete-orphan")
    resolutions = relationship("ResolutionEvidence", back_populates="report", cascade="all, delete-orphan")
    moderation_actions = relationship("ModerationAction", back_populates="report", cascade="all, delete-orphan")
    share_link = relationship("ShareLink", back_populates="report", uselist=False, cascade="all, delete-orphan")

class ReportEvidence(Base):
    __tablename__ = "report_evidence"

    id = Column(Integer, primary_key=True, index=True)
    report_id = Column(Integer, ForeignKey("reports.id"), unique=True, nullable=False)
    
    original_image_path = Column(String(500), nullable=False)
    processed_image_path = Column(String(500), nullable=False)
    thumbnail_path = Column(String(500), nullable=False)
    
    # OpenCV Quality Metrics
    blur_variance = Column(Float, nullable=False)
    brightness_mean = Column(Float, nullable=False)
    contrast_std = Column(Float, nullable=False)
    noise_estimate = Column(Float, default=0.0)
    image_quality_score = Column(Float, nullable=False)
    is_quality_sufficient = Column(Boolean, default=True)
    quality_feedback = Column(String(255), nullable=True)
    
    # File Metadata
    mime_type = Column(String(50), default="image/jpeg")
    file_size_bytes = Column(Integer, nullable=False)
    width = Column(Integer, nullable=False)
    height = Column(Integer, nullable=False)
    exif_sanitized = Column(Boolean, default=True)
    
    report = relationship("Report", back_populates="evidence")

class ReportPrediction(Base):
    __tablename__ = "report_predictions"

    id = Column(Integer, primary_key=True, index=True)
    report_id = Column(Integer, ForeignKey("reports.id"), unique=True, nullable=False)
    
    damage_class = Column(String(50), nullable=False)
    confidence = Column(Float, nullable=False)
    bounding_boxes = Column(JSON, nullable=True)  # List of [x1, y1, x2, y2, label, score]
    
    model_name = Column(String(100), nullable=False)
    model_version = Column(String(50), nullable=False)
    dataset_version = Column(String(50), nullable=False)
    preprocessing_version = Column(String(50), nullable=False)
    inference_latency_ms = Column(Float, nullable=False)
    
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    report = relationship("Report", back_populates="prediction")

class ReportLocation(Base):
    __tablename__ = "report_locations"

    id = Column(Integer, primary_key=True, index=True)
    report_id = Column(Integer, ForeignKey("reports.id"), unique=True, nullable=False)
    
    # Exact coordinates (Protected, not exposed in public views)
    exact_latitude = Column(Float, nullable=True)
    exact_longitude = Column(Float, nullable=True)
    accuracy_meters = Column(Float, nullable=True)
    
    # Privacy-Safe public coordinates (geohashed / rounded to ~100m)
    public_latitude = Column(Float, nullable=False)
    public_longitude = Column(Float, nullable=False)
    geohash = Column(String(12), index=True, nullable=True)
    road_name = Column(String(255), nullable=True)
    area_name = Column(String(255), nullable=True)
    city = Column(String(100), default="Bengaluru", nullable=True)
    
    report = relationship("Report", back_populates="location")
