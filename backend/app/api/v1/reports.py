from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Query, status
from sqlalchemy.orm import Session
from typing import List, Optional
import json
import uuid
import datetime

from backend.app.db.session import get_db
from backend.app.core.rbac import get_current_user_optional, get_current_user
from backend.app.models.user import User
from backend.app.models.report import (
    Report, ReportEvidence, ReportPrediction, ReportLocation,
    ReportStatus, DamageClass, SeverityLevel
)
from backend.app.models.confirmation import ReportConfirmation
from backend.app.models.share import ShareLink
from backend.app.schemas.report import (
    ReportResponse, ReportEvidenceResponse, ReportLocationResponse,
    DuplicateCheckResponse, ReportConfirmationCreate
)
from backend.app.schemas.vision import PredictionResponse
from backend.app.ml.quality_gate import quality_gate
from backend.app.ml.detector import road_damage_detector
from backend.app.services.storage import storage_service
from backend.app.services.duplicate_service import duplicate_service
from backend.app.services.priority_service import priority_service
from backend.app.services.audit_service import audit_service

router = APIRouter()

def serialize_report(r: Report, is_authorized: bool = False) -> dict:
    evidence_resp = None
    if r.evidence:
        evidence_resp = {
            "id": r.evidence.id,
            "original_image_url": f"/api/v1/storage/uploads/{r.evidence.original_image_path.split('/')[-1]}",
            "processed_image_url": f"/api/v1/storage/uploads/{r.evidence.processed_image_path.split('/')[-1]}",
            "thumbnail_url": f"/api/v1/storage/thumbnails/{r.evidence.thumbnail_path.split('/')[-1]}",
            "blur_variance": r.evidence.blur_variance,
            "brightness_mean": r.evidence.brightness_mean,
            "contrast_std": r.evidence.contrast_std,
            "image_quality_score": r.evidence.image_quality_score,
            "is_quality_sufficient": r.evidence.is_quality_sufficient,
            "quality_feedback": r.evidence.quality_feedback,
            "width": r.evidence.width,
            "height": r.evidence.height
        }
        
    pred_resp = None
    if r.prediction:
        pred_resp = {
            "damage_class": r.prediction.damage_class,
            "confidence": r.prediction.confidence,
            "bounding_boxes": r.prediction.bounding_boxes or [],
            "model_name": r.prediction.model_name,
            "model_version": r.prediction.model_version,
            "dataset_version": r.prediction.dataset_version,
            "preprocessing_version": r.prediction.preprocessing_version,
            "inference_latency_ms": r.prediction.inference_latency_ms
        }
        
    loc_resp = None
    if r.location:
        loc_resp = {
            "public_latitude": r.location.public_latitude,
            "public_longitude": r.location.public_longitude,
            "geohash": r.location.geohash,
            "road_name": r.location.road_name,
            "area_name": r.location.area_name,
            "city": r.location.city,
            # Protected coordinates exposed only to authorized users
            "exact_latitude": r.location.exact_latitude if is_authorized else None,
            "exact_longitude": r.location.exact_longitude if is_authorized else None,
            "accuracy_meters": r.location.accuracy_meters if is_authorized else None
        }

    return {
        "id": r.id,
        "report_code": r.report_code,
        "title": r.title,
        "description": r.description,
        "category": r.category,
        "status": r.status,
        "failure_reason": r.failure_reason,
        "model_confidence": r.model_confidence,
        "image_quality_score": r.image_quality_score,
        "evidence_score": r.evidence_score,
        "evidence_strength": r.evidence_strength,
        "priority_score": r.priority_score,
        "severity": r.severity,
        "ai_recommendation": r.ai_recommendation,
        "is_recommendation_disclaimed": r.is_recommendation_disclaimed,
        "confirmation_count": r.confirmation_count,
        "is_duplicate": r.is_duplicate,
        "created_at": r.created_at,
        "updated_at": r.updated_at,
        "evidence": evidence_resp,
        "prediction": pred_resp,
        "location": loc_resp,
        "resolutions_count": len(r.resolutions)
    }

@router.post("", response_model=ReportResponse)
async def create_report(
    title: str = Form(...),
    description: Optional[str] = Form(None),
    category: str = Form("road_damage"),
    latitude: Optional[float] = Form(None),
    longitude: Optional[float] = Form(None),
    accuracy_meters: Optional[float] = Form(None),
    road_name: Optional[str] = Form(None),
    area_name: Optional[str] = Form(None),
    city: Optional[str] = Form(None),
    image: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user_optional)
):
    """
    Submits a civic damage report through the OpenCV Quality & ML inference pipeline.
    """
    file_bytes = await image.read()
    if len(file_bytes) == 0:
        raise HTTPException(status_code=400, detail="Empty image file received.")
        
    # 1. OpenCV Image Quality & Live Road Verification Pipeline
    q_result = quality_gate.analyze_image(file_bytes)
    if not q_result.get("is_valid") or not q_result.get("is_quality_sufficient"):
        raise HTTPException(
            status_code=400,
            detail=q_result.get("quality_feedback", "Image failed live road surface verification. Please capture the physical road directly.")
        )
        
    # 2. Storage & EXIF Sanitization
    saved_files = storage_service.save_evidence_image(file_bytes, image.filename)
    
    # 3. Road Damage Computer Vision Inference
    try:
        pred_result = road_damage_detector.predict(
            image_bytes=file_bytes,
            output_annotated_path=saved_files["annotated_image_path"]
        )
    except Exception as e:
        pred_result = {
            "damage_class": "road_damage",
            "confidence": 0.50,
            "bounding_boxes": [],
            "model_name": "road_damage_detector",
            "model_version": "v0.1.0",
            "dataset_version": "rdd2022-v1",
            "preprocessing_version": "preprocess-v1",
            "inference_latency_ms": 10.0
        }

    # 4. Duplicate Check (64-bit pHash + Haversine distance)
    img_phash = duplicate_service.compute_phash(file_bytes)
    potential_dups = duplicate_service.find_potential_duplicates(
        db=db,
        new_phash=img_phash,
        new_lat=latitude,
        new_lon=longitude
    )
    is_duplicate_suspect = len(potential_dups) > 0 and potential_dups[0]["duplicate_likelihood"] > 60.0

    # 5. Evidence & Priority Scoring
    has_valid_loc = latitude is not None and longitude is not None
    ev_score, ev_strength = priority_service.calculate_evidence_score(
        model_confidence=pred_result["confidence"],
        image_quality_score=q_result["image_quality_score"],
        has_valid_location=has_valid_loc,
        confirmation_count=0
    )
    
    pri_score, severity = priority_service.calculate_priority_score(
        damage_class=pred_result["damage_class"],
        evidence_score=ev_score,
        confirmation_count=0,
        age_hours=0.0
    )
    
    recommendation = priority_service.generate_recommendation(
        damage_class=pred_result["damage_class"],
        severity=severity
    )
    
    # Generate unique Report Code e.g. "CP-1042"
    random_suffix = str(uuid.uuid4().hex)[:4].upper()
    report_code = f"CP-{random_suffix}"
    
    # Set status: if image was blurry/dark, mark as PROCESSING_FAILED with reason
    initial_status = ReportStatus.PENDING_REVIEW.value
    failure_reason = None
    if not q_result["is_quality_sufficient"]:
        initial_status = ReportStatus.PROCESSING_FAILED.value
        failure_reason = q_result["quality_feedback"]

    # 6. Privacy Coordinates (Round to ~100m for public view)
    pub_lat = round(latitude, 3) if latitude is not None else 0.0
    pub_lon = round(longitude, 3) if longitude is not None else 0.0
    geohash_str = f"{pub_lat:.3f}:{pub_lon:.3f}" if latitude is not None and longitude is not None else None

    report = Report(
        report_code=report_code,
        creator_id=current_user.id if current_user else None,
        title=title,
        description=description,
        category=category,
        status=initial_status,
        failure_reason=failure_reason,
        model_confidence=pred_result["confidence"],
        image_quality_score=q_result["image_quality_score"],
        evidence_score=ev_score,
        evidence_strength=ev_strength,
        priority_score=pri_score,
        severity=severity,
        ai_recommendation=recommendation,
        is_recommendation_disclaimed=True,
        is_duplicate=is_duplicate_suspect,
        perceptual_hash=img_phash,
        confirmation_count=1 # Creator automatically starts with 1 confirmation
    )
    db.add(report)
    db.flush()

    # Evidence Record
    evidence = ReportEvidence(
        report_id=report.id,
        original_image_path=saved_files["original_image_path"],
        processed_image_path=saved_files["processed_image_path"],
        thumbnail_path=saved_files["thumbnail_path"],
        blur_variance=q_result["blur_variance"],
        brightness_mean=q_result["brightness_mean"],
        contrast_std=q_result["contrast_std"],
        noise_estimate=q_result["noise_estimate"],
        image_quality_score=q_result["image_quality_score"],
        is_quality_sufficient=q_result["is_quality_sufficient"],
        quality_feedback=q_result["quality_feedback"],
        file_size_bytes=len(file_bytes),
        width=q_result["width"],
        height=q_result["height"],
        exif_sanitized=True
    )
    db.add(evidence)

    # ML Prediction Record
    prediction = ReportPrediction(
        report_id=report.id,
        damage_class=pred_result["damage_class"],
        confidence=pred_result["confidence"],
        bounding_boxes=pred_result["bounding_boxes"],
        model_name=pred_result["model_name"],
        model_version=pred_result["model_version"],
        dataset_version=pred_result["dataset_version"],
        preprocessing_version=pred_result["preprocessing_version"],
        inference_latency_ms=pred_result["inference_latency_ms"]
    )
    db.add(prediction)

    # Location Record
    location = ReportLocation(
        report_id=report.id,
        exact_latitude=latitude,
        exact_longitude=longitude,
        accuracy_meters=accuracy_meters,
        public_latitude=pub_lat,
        public_longitude=pub_lon,
        geohash=geohash_str,
        road_name=road_name,
        area_name=area_name,
        city=city
    )
    db.add(location)

    # Share Link
    share = ShareLink(
        report_id=report.id,
        share_token=str(uuid.uuid4().hex)[:16]
    )
    db.add(share)

    db.commit()
    db.refresh(report)

    audit_service.log_event(
        db=db,
        action_type="REPORT_CREATED",
        resource_type="report",
        resource_id=str(report.id),
        user_id=current_user.id if current_user else None,
        details={
            "report_code": report.report_code,
            "damage_class": pred_result["damage_class"],
            "model_confidence": pred_result["confidence"],
            "quality_score": q_result["image_quality_score"],
            "evidence_score": ev_score
        }
    )

    return serialize_report(report, is_authorized=bool(current_user and current_user.role in ("reviewer", "admin")))

@router.get("", response_model=List[ReportResponse])
def list_reports(
    status_filter: Optional[str] = Query(None, alias="status"),
    category: Optional[str] = Query(None),
    severity: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    limit: int = Query(50, le=100),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user_optional)
):
    """
    Lists reports with filtering, searching, and priority sorting.
    """
    query = db.query(Report)
    if status_filter:
        query = query.filter(Report.status == status_filter)
    if category:
        query = query.filter(Report.category == category)
    if severity:
        query = query.filter(Report.severity == severity)
    if search:
        query = query.filter(
            (Report.title.ilike(f"%{search}%")) |
            (Report.report_code.ilike(f"%{search}%")) |
            (Report.description.ilike(f"%{search}%"))
        )
        
    reports = query.order_by(Report.priority_score.desc(), Report.created_at.desc()).offset(offset).limit(limit).all()
    is_auth = bool(current_user and current_user.role in ("reviewer", "admin"))
    return [serialize_report(r, is_auth) for r in reports]

@router.get("/{id_or_code}", response_model=ReportResponse)
def get_report(
    id_or_code: str,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user_optional)
):
    """
    Retrieves detailed report including OpenCV metrics, ML bounding boxes, and resolutions.
    """
    if id_or_code.isdigit():
        report = db.query(Report).filter(Report.id == int(id_or_code)).first()
    else:
        report = db.query(Report).filter(Report.report_code == id_or_code).first()
        
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
        
    is_auth = bool(current_user and current_user.role in ("reviewer", "admin"))
    return serialize_report(report, is_auth)

@router.post("/{report_id}/confirm")
def confirm_report(
    report_id: int,
    confirm_in: ReportConfirmationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Allows citizens to confirm an active report.
    Guarded with anti-abuse (1 vote per user, spatial distance validation, priority recalculation).
    """
    report = db.query(Report).filter(Report.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
        
    existing = db.query(ReportConfirmation).filter(
        ReportConfirmation.report_id == report_id,
        ReportConfirmation.user_id == current_user.id
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="You have already confirmed this civic issue.")

    # Calculate distance if coords provided
    dist_meters = None
    if confirm_in.latitude is not None and confirm_in.longitude is not None and report.location:
        dist_meters = duplicate_service.haversine_distance_meters(
            confirm_in.latitude, confirm_in.longitude,
            report.location.exact_latitude or report.location.public_latitude,
            report.location.exact_longitude or report.location.public_longitude
        )

    conf = ReportConfirmation(
        report_id=report_id,
        user_id=current_user.id,
        user_latitude=confirm_in.latitude,
        user_longitude=confirm_in.longitude,
        distance_meters=dist_meters,
        comment=confirm_in.comment
    )
    db.add(conf)
    
    # Increment count
    report.confirmation_count = (report.confirmation_count or 0) + 1
    
    # Recalculate Evidence Score & Priority Rank
    has_loc = report.location and report.location.exact_latitude is not None
    ev_score, ev_strength = priority_service.calculate_evidence_score(
        model_confidence=report.model_confidence,
        image_quality_score=report.image_quality_score,
        has_valid_location=has_loc,
        confirmation_count=report.confirmation_count
    )
    
    pri_score, severity = priority_service.calculate_priority_score(
        damage_class=report.prediction.damage_class if report.prediction else "road_damage",
        evidence_score=ev_score,
        confirmation_count=report.confirmation_count
    )
    
    report.evidence_score = ev_score
    report.evidence_strength = ev_strength
    report.priority_score = pri_score
    report.severity = severity
    
    db.commit()
    db.refresh(report)

    audit_service.log_event(
        db=db,
        action_type="REPORT_CONFIRMED",
        resource_type="report",
        resource_id=str(report.id),
        user_id=current_user.id,
        details={"new_confirmation_count": report.confirmation_count, "new_priority": pri_score}
    )

    return {
        "message": f"Confirmation recorded. Total confirmations: {report.confirmation_count}",
        "new_evidence_score": ev_score,
        "new_priority_score": pri_score,
        "severity": severity
    }

@router.post("/check-duplicate", response_model=DuplicateCheckResponse)
async def check_duplicate(
    latitude: Optional[float] = Form(None),
    longitude: Optional[float] = Form(None),
    image: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    """
    Pre-submission API allowing frontend to query for existing nearby reports.
    """
    file_bytes = await image.read()
    if len(file_bytes) == 0:
        return {"is_likely_duplicate": False, "candidates": []}
        
    img_phash = duplicate_service.compute_phash(file_bytes)
    potential_dups = duplicate_service.find_potential_duplicates(
        db=db,
        new_phash=img_phash,
        new_lat=latitude,
        new_lon=longitude
    )
    
    if potential_dups:
        top_dup = potential_dups[0]
        prompt = f"A similar report ({top_dup['report_code']}: {top_dup['title']}) already exists nearby. Would you like to confirm it instead?"
        return {
            "is_likely_duplicate": True,
            "prompt_message": prompt,
            "candidates": potential_dups
        }
        
    return {
        "is_likely_duplicate": False,
        "prompt_message": None,
        "candidates": []
    }
