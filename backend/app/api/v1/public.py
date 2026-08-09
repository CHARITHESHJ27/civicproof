from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
import urllib.parse

from backend.app.db.session import get_db
from backend.app.models.report import Report
from backend.app.models.share import ShareLink
from backend.app.schemas.report import PublicShareReportResponse

router = APIRouter()

@router.get("/reports/{token_or_code}", response_model=PublicShareReportResponse)
def get_public_report(
    token_or_code: str,
    db: Session = Depends(get_db)
):
    """
    Public sanitized report card.
    Strictly protects citizen privacy:
    - Coordinates are rounded/geohashed (~100m)
    - EXIF metadata is stripped from images
    - Private user details and reviewer notes are excluded
    """
    share = db.query(ShareLink).filter(ShareLink.share_token == token_or_code).first()
    if share:
        report = share.report
        share.view_count = (share.view_count or 0) + 1
        db.commit()
    else:
        report = db.query(Report).filter(Report.report_code == token_or_code).first()
        
    if not report:
        raise HTTPException(status_code=404, detail="Public report not found or link has expired.")

    # Sanitized image URL
    sanitized_img = "/static/placeholder.jpg"
    if report.evidence:
        filename = report.evidence.processed_image_path.split("/")[-1]
        sanitized_img = f"/api/v1/storage/uploads/{filename}"

    damage_cls = report.prediction.damage_class if report.prediction else "road_damage"
    pub_lat = report.location.public_latitude if report.location else 0.0
    pub_lon = report.location.public_longitude if report.location else 0.0
    road = report.location.road_name if report.location else None
    area = report.location.area_name if report.location else None
    city = report.location.city if report.location else None

    share_token = report.share_link.share_token if report.share_link else report.report_code
    share_url = f"/public-report.html?token={share_token}"

    return {
        "report_code": report.report_code,
        "title": report.title,
        "category": report.category,
        "status": report.status,
        "damage_class": damage_cls,
        "evidence_strength": report.evidence_strength,
        "evidence_score": report.evidence_score,
        "confirmation_count": report.confirmation_count,
        "ai_recommendation": report.ai_recommendation,
        "is_recommendation_disclaimed": report.is_recommendation_disclaimed,
        "public_latitude": pub_lat,
        "public_longitude": pub_lon,
        "road_name": road,
        "area_name": area,
        "city": city,
        "sanitized_image_url": sanitized_img,
        "created_at": report.created_at,
        "share_url": share_url
    }

@router.get("/reports/{report_code}/social-share-links")
def get_social_share_links(
    report_code: str,
    base_url: str = "http://localhost:8000",
    db: Session = Depends(get_db)
):
    """
    Generates sanitized social sharing links for WhatsApp, X (Twitter), and Facebook.
    """
    report = db.query(Report).filter(Report.report_code == report_code).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
        
    share_token = report.share_link.share_token if report.share_link else report.report_code
    target_url = f"{base_url}/public-report.html?token={share_token}"
    
    text_content = f"CivicProof Report #{report.report_code}: {report.title} ({report.damage_class if hasattr(report, 'damage_class') else 'Road Damage'}). Evidence: {report.evidence_strength}. Status: {report.status}. View report:"
    
    encoded_url = urllib.parse.quote(target_url)
    encoded_text = urllib.parse.quote(text_content)
    
    return {
        "report_code": report.report_code,
        "share_url": target_url,
        "whatsapp_url": f"https://api.whatsapp.com/send?text={encoded_text}%20{encoded_url}",
        "twitter_x_url": f"https://twitter.com/intent/tweet?text={encoded_text}&url={encoded_url}",
        "facebook_url": f"https://www.facebook.com/sharer/sharer.php?u={encoded_url}"
    }
