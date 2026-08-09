from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, UniqueConstraint
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from backend.app.db.session import Base

class ReportConfirmation(Base):
    __tablename__ = "report_confirmations"

    id = Column(Integer, primary_key=True, index=True)
    report_id = Column(Integer, ForeignKey("reports.id"), index=True, nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), index=True, nullable=False)
    
    # Location at time of confirmation
    user_latitude = Column(Float, nullable=True)
    user_longitude = Column(Float, nullable=True)
    distance_meters = Column(Float, nullable=True)
    
    comment = Column(String(500), nullable=True)
    ip_address = Column(String(50), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    # Anti-abuse: 1 confirmation per user per report
    __table_args__ = (UniqueConstraint('report_id', 'user_id', name='_user_report_confirmation_uc'),)

    report = relationship("Report", back_populates="confirmations")
    user = relationship("User", back_populates="confirmations")
