import pytest
import os
import cv2
from backend.app.ml.resolution_cv import resolution_verifier

def test_resolution_before_after_comparison(sample_sharp_road_image, sample_repaired_road_image, tmp_path):
    # Save original before image to disk
    before_path = str(tmp_path / "before.jpg")
    heatmap_path = str(tmp_path / "heatmap.jpg")
    
    with open(before_path, "wb") as f:
        f.write(sample_sharp_road_image)
        
    result = resolution_verifier.compare_evidence(
        before_image_path=before_path,
        after_image_bytes=sample_repaired_road_image,
        output_heatmap_path=heatmap_path
    )
    
    assert 0.0 <= result["structural_similarity_index"] <= 1.0
    assert result["damage_region_reduction_pct"] >= 0.0
    assert result["resolution_evidence_score"] >= 0.0
    assert result["resolution_status"] in ("likely_resolved", "insufficient_evidence", "rejected")
    assert os.path.exists(heatmap_path)
