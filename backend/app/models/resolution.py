from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Text, JSON
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from backend.app.db.session import Base

class ResolutionEvidence(Base):
    __tablename__ = "resolution_evidence"

    id = Column(Integer, primary_key=True, index=True)
    report_id = Column(Integer, ForeignKey("reports.id"), index=True, nullable=False)
    uploaded_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    
    # Image Paths
    after_image_path = Column(String(500), nullable=False)
    processed_after_path = Column(String(500), nullable=False)
    comparison_heatmap_path = Column(String(500), nullable=True)
    
    # Computer Vision Comparison Results
    structural_similarity_index = Column(Float, nullable=False) # SSIM (0.0 to 1.0)
    damage_region_reduction_pct = Column(Float, nullable=False) # % reduction of dark/crack anomaly
    orb_feature_matches = Column(Integer, default=0)            # Keypoint matches for perspective check
    location_consistency_score = Column(Float, default=100.0)   # GPS delta check
    
    # Evidence Strength
    resolution_evidence_score = Column(Float, nullable=False)   # 0.0 to 100.0%
    resolution_status = Column(String(50), default="likely_resolved") # "likely_resolved", "insufficient_evidence", "rejected"
    guidance_message = Column(String(255), nullable=True)
    
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    report = relationship("Report", back_populates="resolutions")
    uploader = relationship("User")
