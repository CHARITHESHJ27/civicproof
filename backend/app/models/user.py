from sqlalchemy import Column, Integer, String, Boolean, DateTime, Enum
from sqlalchemy.orm import relationship
import enum
from datetime import datetime, timezone
from backend.app.db.session import Base

class UserRole(str, enum.Enum):
    CITIZEN = "citizen"
    REVIEWER = "reviewer"
    ADMIN = "admin"

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    username = Column(String(100), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    full_name = Column(String(255), nullable=True)
    role = Column(String(50), default=UserRole.CITIZEN.value, nullable=False)
    is_active = Column(Boolean, default=True)
    reputation_score = Column(Integer, default=100)  # Used for community anti-abuse
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    # Relationships
    reports = relationship("Report", back_populates="creator", cascade="all, delete-orphan")
    confirmations = relationship("ReportConfirmation", back_populates="user")
    moderation_actions = relationship("ModerationAction", back_populates="reviewer")
