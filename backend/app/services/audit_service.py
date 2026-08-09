import logging
from typing import Optional, Dict, Any
from sqlalchemy.orm import Session
from backend.app.models.moderation import AuditEvent

logger = logging.getLogger("civicproof.audit")

class AuditService:
    @staticmethod
    def log_event(
        db: Session,
        action_type: str,
        resource_type: str,
        resource_id: str,
        user_id: Optional[int] = None,
        ip_address: Optional[str] = None,
        details: Optional[Dict[str, Any]] = None
    ) -> AuditEvent:
        event = AuditEvent(
            user_id=user_id,
            action_type=action_type,
            resource_type=resource_type,
            resource_id=str(resource_id),
            ip_address=ip_address,
            details=details
        )
        db.add(event)
        try:
            db.commit()
        except Exception as e:
            db.rollback()
            logger.error(f"Failed to persist audit log: {e}")
        return event

audit_service = AuditService()
