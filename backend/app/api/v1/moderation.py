from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from typing import List, Optional
import json

from backend.app.db.session import get_db
from backend.app.core.rbac import require_reviewer, require_admin
from backend.app.models.user import User
from backend.app.models.report import Report, ReportStatus
from backend.app.models.moderation import ModerationAction, AuditEvent
from backend.app.schemas.moderation import ModerationActionCreate, ModerationActionResponse, AuditEventResponse
from backend.app.schemas.report import ReportResponse
from backend.app.api.v1.reports import serialize_report
from backend.app.services.audit_service import audit_service

router = APIRouter()

@router.get("/queue", response_model=List[ReportResponse])
def get_moderation_queue(
    db: Session = Depends(get_db),
    current_reviewer: User = Depends(require_reviewer)
):
    """
    Reviewer/Moderator queue: returns reports requiring human-in-the-loop decision,
    ordered by AI priority rank.
    """
    reports = db.query(Report).filter(
        Report.status.in_([
            ReportStatus.PENDING_REVIEW.value,
            ReportStatus.ACTION_REQUIRED.value,
            ReportStatus.RESOLVED_PENDING_VERIFICATION.value,
            ReportStatus.PROCESSING_FAILED.value
        ])
    ).order_by(Report.priority_score.desc()).all()
    
    return [serialize_report(r, is_authorized=True) for r in reports]

@router.post("/reports/{report_id}/action", response_model=ModerationActionResponse)
def perform_moderation_action(
    report_id: int,
    action_in: ModerationActionCreate,
    db: Session = Depends(get_db),
    current_reviewer: User = Depends(require_reviewer)
):
    """
    Reviewer actions:
    - ACCEPTED: Promote to VERIFIED / ACTION_REQUIRED
    - REJECTED: Reject bogus or inadequate submission
    - REQUEST_BETTER_EVIDENCE: Ask citizen for clearer photo
    - MERGED_DUPLICATE: Link into existing parent report
    - RESOLVED: Manually certify resolution
    """
    report = db.query(Report).filter(Report.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
        
    prev_status = report.status
    act = action_in.action.upper()
    
    if act == "ACCEPTED":
        new_status = ReportStatus.VERIFIED.value
    elif act == "REJECTED":
        new_status = ReportStatus.REJECTED.value
    elif act == "REQUEST_BETTER_EVIDENCE":
        new_status = ReportStatus.PROCESSING_FAILED.value
        report.failure_reason = action_in.reason or "Reviewer requested higher quality or closer road evidence."
    elif act == "MERGED_DUPLICATE":
        new_status = ReportStatus.DUPLICATE_MERGED.value
        if action_in.merged_into_report_id:
            report.merged_into_report_id = action_in.merged_into_report_id
            report.is_duplicate = True
    elif act == "IN_PROGRESS":
        new_status = ReportStatus.IN_PROGRESS.value
    elif act == "RESOLVED":
        new_status = ReportStatus.RESOLVED.value
    else:
        raise HTTPException(status_code=400, detail=f"Invalid action '{act}'")
        
    report.status = new_status
    
    mod_action = ModerationAction(
        report_id=report.id,
        reviewer_id=current_reviewer.id,
        action=act,
        previous_status=prev_status,
        new_status=new_status,
        reason=action_in.reason
    )
    db.add(mod_action)
    db.commit()
    db.refresh(mod_action)
    
    audit_service.log_event(
        db=db,
        action_type="MODERATION_ACTION",
        resource_type="report",
        resource_id=str(report.id),
        user_id=current_reviewer.id,
        details={
            "action": act,
            "previous_status": prev_status,
            "new_status": new_status,
            "reason": action_in.reason
        }
    )
    
    return {
        "id": mod_action.id,
        "report_id": mod_action.report_id,
        "reviewer_username": current_reviewer.username,
        "action": mod_action.action,
        "previous_status": mod_action.previous_status,
        "new_status": mod_action.new_status,
        "reason": mod_action.reason,
        "created_at": mod_action.created_at
    }

@router.get("/audit-logs", response_model=List[AuditEventResponse])
def get_audit_logs(
    limit: int = Query(50, le=100),
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_admin)
):
    """
    Returns immutable audit logs for compliance, security, and verification checks.
    """
    logs = db.query(AuditEvent).order_by(AuditEvent.timestamp.desc()).limit(limit).all()
    return logs
