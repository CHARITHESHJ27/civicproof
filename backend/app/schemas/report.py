from pydantic import BaseModel, Field, ConfigDict
from typing import Optional, List, Any
from datetime import datetime
from backend.app.schemas.vision import QualityMetricsResponse, PredictionResponse, ResolutionMetricsResponse

class LocationInput(BaseModel):
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    accuracy_meters: Optional[float] = None
    road_name: Optional[str] = None
    area_name: Optional[str] = None
    city: Optional[str] = "Bengaluru"

class ReportCreate(BaseModel):
    title: str = Field(..., max_length=255)
    description: Optional[str] = None
    category: str = "road_damage"
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    accuracy_meters: Optional[float] = None
    road_name: Optional[str] = None
    area_name: Optional[str] = None
    city: Optional[str] = "Bengaluru"

class DuplicateCandidate(BaseModel):
    report_id: int
    report_code: str
    title: str
    damage_class: str
    status: str
    spatial_distance_meters: float
    visual_similarity_score: float
    duplicate_likelihood: float
    public_thumbnail_url: str
    created_at: datetime

class DuplicateCheckResponse(BaseModel):
    is_likely_duplicate: bool
    prompt_message: Optional[str] = None
    candidates: List[DuplicateCandidate] = []

class ReportConfirmationCreate(BaseModel):
    comment: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None

class ReportEvidenceResponse(BaseModel):
    id: int
    original_image_url: str
    processed_image_url: str
    thumbnail_url: str
    blur_variance: float
    brightness_mean: float
    contrast_std: float
    image_quality_score: float
    is_quality_sufficient: bool
    quality_feedback: Optional[str] = None
    width: int
    height: int

class ReportLocationResponse(BaseModel):
    public_latitude: float
    public_longitude: float
    geohash: Optional[str] = None
    road_name: Optional[str] = None
    area_name: Optional[str] = None
    city: Optional[str] = None
    exact_latitude: Optional[float] = None
    exact_longitude: Optional[float] = None
    accuracy_meters: Optional[float] = None

class ReportResponse(BaseModel):
    id: int
    report_code: str
    title: str
    description: Optional[str] = None
    category: str
    status: str
    failure_reason: Optional[str] = None
    
    model_confidence: float
    image_quality_score: float
    evidence_score: float
    evidence_strength: str
    priority_score: float
    severity: str
    ai_recommendation: Optional[str] = None
    is_recommendation_disclaimed: bool = True
    
    confirmation_count: int
    is_duplicate: bool
    created_at: datetime
    updated_at: datetime
    
    evidence: Optional[ReportEvidenceResponse] = None
    prediction: Optional[PredictionResponse] = None
    location: Optional[ReportLocationResponse] = None
    resolutions_count: int = 0

    model_config = ConfigDict(from_attributes=True)

class PublicShareReportResponse(BaseModel):
    report_code: str
    title: str
    category: str
    status: str
    damage_class: str
    evidence_strength: str
    evidence_score: float
    confirmation_count: int
    ai_recommendation: Optional[str] = None
    is_recommendation_disclaimed: bool = True
    
    public_latitude: float
    public_longitude: float
    road_name: Optional[str] = None
    area_name: Optional[str] = None
    city: Optional[str] = None
    
    sanitized_image_url: str
    created_at: datetime
    share_url: str
