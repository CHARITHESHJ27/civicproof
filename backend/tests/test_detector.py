import pytest
import os
from backend.app.ml.detector import road_damage_detector

def test_road_damage_detector_prediction(sample_sharp_road_image, tmp_path):
    annotated_out = str(tmp_path / "annotated.jpg")
    pred = road_damage_detector.predict(sample_sharp_road_image, output_annotated_path=annotated_out)
    
    assert pred["damage_class"] in road_damage_detector.CLASSES
    assert 0.0 < pred["confidence"] <= 1.0
    assert len(pred["bounding_boxes"]) > 0
    assert pred["model_name"] == "road_damage_detector"
    assert pred["model_version"] == "v0.1.0"
    assert pred["dataset_version"] == "rdd2022-v1"
    assert pred["inference_latency_ms"] > 0
    assert os.path.exists(annotated_out)
