from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
from datetime import datetime

class QualityMetricsResponse(BaseModel):
    blur_variance: float = Field(..., description="Laplacian variance threshold. Lower means blurrier.")
    brightness_mean: float = Field(..., description="Mean grayscale luminance (0-255).")
    contrast_std: float = Field(..., description="Standard deviation of luminance.")
    noise_estimate: float = Field(..., description="Estimated noise variance.")
    image_quality_score: float = Field(..., description="Calculated 0-100% quality score.")
    is_quality_sufficient: bool = Field(..., description="True if passes OpenCV quality gate.")
    quality_feedback: str = Field(..., description="Citizen-facing actionable guidance.")

class BoundingBox(BaseModel):
    x1: int
    y1: int
    x2: int
    y2: int
    label: str
    confidence: float

class PredictionResponse(BaseModel):
    damage_class: str
    confidence: float
    bounding_boxes: List[BoundingBox] = []
    model_name: str
    model_version: str
    dataset_version: str
    preprocessing_version: str
    inference_latency_ms: float

class ResolutionMetricsResponse(BaseModel):
    structural_similarity_index: float
    damage_region_reduction_pct: float
    orb_feature_matches: int
    location_consistency_score: float
    resolution_evidence_score: float
    resolution_status: str
    guidance_message: str
    comparison_heatmap_url: Optional[str] = None
