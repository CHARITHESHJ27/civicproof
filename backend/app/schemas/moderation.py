from pydantic import BaseModel, Field, ConfigDict
from typing import Optional, List, Any
from datetime import datetime

class ModerationActionCreate(BaseModel):
    action: str = Field(..., description="'ACCEPTED', 'REJECTED', 'MERGED_DUPLICATE', 'REQUEST_BETTER_EVIDENCE', 'IN_PROGRESS', 'RESOLVED'")
    reason: Optional[str] = None
    merged_into_report_id: Optional[int] = None

class ModerationActionResponse(BaseModel):
    id: int
    report_id: int
    reviewer_username: str
    action: str
    previous_status: str
    new_status: str
    reason: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

class AuditEventResponse(BaseModel):
    id: int
    action_type: str
    resource_type: str
    resource_id: str
    ip_address: Optional[str] = None
    details: Optional[Any] = None
    timestamp: datetime

    model_config = ConfigDict(from_attributes=True)
