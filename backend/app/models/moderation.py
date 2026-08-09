from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, JSON
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from backend.app.db.session import Base

class ModerationAction(Base):
    __tablename__ = "moderation_actions"

    id = Column(Integer, primary_key=True, index=True)
    report_id = Column(Integer, ForeignKey("reports.id"), index=True, nullable=False)
    reviewer_id = Column(Integer, ForeignKey("users.id"), index=True, nullable=False)
    
    action = Column(String(50), nullable=False) # e.g. "ACCEPTED", "REJECTED", "MERGED_DUPLICATE", "REQUEST_BETTER_EVIDENCE"
    previous_status = Column(String(50), nullable=False)
    new_status = Column(String(50), nullable=False)
    reason = Column(Text, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    report = relationship("Report", back_populates="moderation_actions")
    reviewer = relationship("User", back_populates="moderation_actions")

class AuditEvent(Base):
    __tablename__ = "audit_events"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    action_type = Column(String(100), index=True, nullable=False) # "REPORT_CREATED", "EVIDENCE_VALIDATED", "STATUS_CHANGED", "RESOLUTION_VERIFIED"
    resource_type = Column(String(50), nullable=False)
    resource_id = Column(String(50), nullable=False)
    ip_address = Column(String(50), nullable=True)
    details = Column(JSON, nullable=True)
    timestamp = Column(DateTime, default=lambda: datetime.now(timezone.utc), index=True)
