from sqlalchemy import Column, Integer, Float, DateTime, ForeignKey, String, Boolean
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from backend.app.db.session import Base

class DuplicateMatch(Base):
    __tablename__ = "duplicate_matches"

    id = Column(Integer, primary_key=True, index=True)
    source_report_id = Column(Integer, ForeignKey("reports.id"), index=True, nullable=False)
    matched_report_id = Column(Integer, ForeignKey("reports.id"), index=True, nullable=False)
    
    spatial_distance_meters = Column(Float, nullable=False)
    phash_distance = Column(Integer, nullable=False) # Hamming distance (0 = identical)
    visual_similarity_score = Column(Float, nullable=False) # 0.0 - 100.0%
    duplicate_likelihood = Column(Float, nullable=False) # Combined probability
    
    is_confirmed_by_user = Column(Boolean, default=False)
    is_merged_by_moderator = Column(Boolean, default=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    source_report = relationship("Report", foreign_keys=[source_report_id])
    matched_report = relationship("Report", foreign_keys=[matched_report_id])
