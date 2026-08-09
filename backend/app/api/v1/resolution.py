from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, status
from sqlalchemy.orm import Session
from typing import Optional, List
import os

from backend.app.db.session import get_db
from backend.app.core.rbac import get_current_user
from backend.app.models.user import User
from backend.app.models.report import Report, ReportStatus
from backend.app.models.resolution import ResolutionEvidence
from backend.app.schemas.vision import ResolutionMetricsResponse
from backend.app.ml.quality_gate import quality_gate
from backend.app.ml.resolution_cv import resolution_verifier
from backend.app.services.storage import storage_service
from backend.app.services.audit_service import audit_service

router = APIRouter()

@router.post("/reports/{report_id}/resolution-evidence", response_model=ResolutionMetricsResponse)
async def submit_resolution_evidence(
    report_id: int,
    notes: Optional[str] = Form(None),
    image: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Resolution Verification Engine:
    Validates post-repair photos, compares structural difference with original report,
    measures damage region reduction, computes SSIM and ORB feature consistency,
    and returns resolution evidence strength.
    """
    report = db.query(Report).filter(Report.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
        
    if not report.evidence or not os.path.exists(report.evidence.processed_image_path):
        raise HTTPException(status_code=400, detail="Original report evidence image is missing or invalid.")
        
    file_bytes = await image.read()
    if len(file_bytes) == 0:
        raise HTTPException(status_code=400, detail="Empty repair image received.")

    # 1. OpenCV Quality Gate for the After-Repair photo
    q_result = quality_gate.analyze_image(file_bytes)
    if not q_result["is_valid"]:
        raise HTTPException(status_code=400, detail=q_result["quality_feedback"])

    # 2. Save Resolution Asset
    saved_files = storage_service.save_evidence_image(file_bytes, image.filename)
    heatmap_filename = f"heatmap_{report.id}_{saved_files['processed_filename']}"
    heatmap_path = os.path.join(storage_service.upload_dir, heatmap_filename)

    # 3. Computer Vision Before/After Comparison
    comparison = resolution_verifier.compare_evidence(
        before_image_path=report.evidence.processed_image_path,
        after_image_bytes=file_bytes,
        output_heatmap_path=heatmap_path
    )

    # 4. Save Resolution Record
    res_record = ResolutionEvidence(
        report_id=report.id,
        uploaded_by_id=current_user.id,
        after_image_path=saved_files["original_image_path"],
        processed_after_path=saved_files["processed_image_path"],
        comparison_heatmap_path=heatmap_path,
        structural_similarity_index=comparison["structural_similarity_index"],
        damage_region_reduction_pct=comparison["damage_region_reduction_pct"],
        orb_feature_matches=comparison["orb_feature_matches"],
        location_consistency_score=comparison["location_consistency_score"],
        resolution_evidence_score=comparison["resolution_evidence_score"],
        resolution_status=comparison["resolution_status"],
        guidance_message=comparison["guidance_message"],
        notes=notes
    )
    db.add(res_record)

    # 5. Update Report Status based on resolution evidence strength
    if comparison["resolution_status"] == "likely_resolved":
        report.status = ReportStatus.RESOLVED.value
    else:
        report.status = ReportStatus.RESOLVED_PENDING_VERIFICATION.value

    db.commit()
    db.refresh(report)

    audit_service.log_event(
        db=db,
        action_type="RESOLUTION_EVIDENCE_SUBMITTED",
        resource_type="report",
        resource_id=str(report.id),
        user_id=current_user.id,
        details={
            "ssim": comparison["structural_similarity_index"],
            "reduction_pct": comparison["damage_region_reduction_pct"],
            "resolution_evidence_score": comparison["resolution_evidence_score"],
            "status": report.status
        }
    )

    heatmap_url = f"/api/v1/storage/uploads/{heatmap_filename}"

    return {
        "structural_similarity_index": comparison["structural_similarity_index"],
        "damage_region_reduction_pct": comparison["damage_region_reduction_pct"],
        "orb_feature_matches": comparison["orb_feature_matches"],
        "location_consistency_score": comparison["location_consistency_score"],
        "resolution_evidence_score": comparison["resolution_evidence_score"],
        "resolution_status": comparison["resolution_status"],
        "guidance_message": comparison["guidance_message"],
        "comparison_heatmap_url": heatmap_url
    }

@router.get("/reports/{report_id}/resolution-evidence")
def get_resolution_history(
    report_id: int,
    db: Session = Depends(get_db)
):
    """
    Returns list of resolution attempts with before/after comparisons and heatmaps.
    """
    report = db.query(Report).filter(Report.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
        
    records = db.query(ResolutionEvidence).filter(ResolutionEvidence.report_id == report_id).order_by(ResolutionEvidence.created_at.desc()).all()
    results = []
    for r in records:
        heatmap_url = f"/api/v1/storage/uploads/{r.comparison_heatmap_path.split('/')[-1]}" if r.comparison_heatmap_path else None
        results.append({
            "id": r.id,
            "after_image_url": f"/api/v1/storage/uploads/{r.processed_after_path.split('/')[-1]}",
            "comparison_heatmap_url": heatmap_url,
            "structural_similarity_index": r.structural_similarity_index,
            "damage_region_reduction_pct": r.damage_region_reduction_pct,
            "orb_feature_matches": r.orb_feature_matches,
            "resolution_evidence_score": r.resolution_evidence_score,
            "resolution_status": r.resolution_status,
            "guidance_message": r.guidance_message,
            "notes": r.notes,
            "created_at": r.created_at
        })
    return results
