export interface ReportEvidence {
  id: number;
  original_image_url: string;
  processed_image_url: string;
  thumbnail_url: string;
  blur_variance: number;
  brightness_mean: number;
  contrast_std: number;
  image_quality_score: number;
  is_quality_sufficient: boolean;
  quality_feedback?: string;
  width: number;
  height: number;
}

export interface BoundingBox {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  label: string;
  confidence: number;
}

export interface ReportPrediction {
  damage_class: string;
  confidence: number;
  bounding_boxes: BoundingBox[];
  model_name: string;
  model_version: string;
  dataset_version: string;
  preprocessing_version: string;
  inference_latency_ms: number;
}

export interface ReportLocation {
  public_latitude: number;
  public_longitude: number;
  geohash?: string;
  road_name?: string;
  area_name?: string;
  city?: string;
  exact_latitude?: number;
  exact_longitude?: number;
  accuracy_meters?: number;
}

export interface Report {
  id: number;
  report_code: string;
  title: string;
  description?: string;
  category: string;
  status: string;
  failure_reason?: string;
  model_confidence: number;
  image_quality_score: number;
  evidence_score: number;
  evidence_strength: string;
  priority_score: number;
  severity: string;
  ai_recommendation?: string;
  is_recommendation_disclaimed: boolean;
  confirmation_count: number;
  is_duplicate: boolean;
  created_at: string;
  updated_at: string;
  evidence?: ReportEvidence;
  prediction?: ReportPrediction;
  location?: ReportLocation;
  resolutions_count: number;
}

export interface DuplicateCandidate {
  report_id: number;
  report_code: string;
  title: string;
  damage_class: string;
  status: string;
  spatial_distance_meters: number;
  visual_similarity_score: number;
  duplicate_likelihood: number;
  public_thumbnail_url: string;
  created_at: string;
}

export interface DuplicateCheckResponse {
  is_likely_duplicate: boolean;
  prompt_message?: string;
  candidates: DuplicateCandidate[];
}

export interface ResolutionMetrics {
  structural_similarity_index: number;
  damage_region_reduction_pct: number;
  orb_feature_matches: number;
  location_consistency_score: number;
  resolution_evidence_score: number;
  resolution_status: string;
  guidance_message: string;
  comparison_heatmap_url?: string;
}

export interface ModelMetrics {
  active_model: {
    model_name: string;
    version: string;
    dataset_version: string;
    precision: number;
    recall: number;
    f1_score: number;
    mAP: number;
    avg_inference_latency_ms: number;
    class_metrics: Record<string, { precision: number; recall: number; f1: number; support?: number }>;
    notes?: string;
  };
  live_prediction_distribution: Record<string, number>;
  all_model_versions: Array<{
    version: string;
    dataset: string;
    is_active: boolean;
    is_production: boolean;
    f1_score: number;
    created_at: string;
  }>;
}

export interface SystemMetrics {
  total_reports: number;
  status_breakdown: Record<string, number>;
  average_evidence_score: number;
  average_image_quality_score: number;
  total_confirmations: number;
}
