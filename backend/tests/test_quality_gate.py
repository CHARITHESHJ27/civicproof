import pytest
import numpy as np
import cv2
from backend.app.ml.quality_gate import quality_gate

def test_sharp_image_passes_quality_gate(sample_sharp_road_image):
    result = quality_gate.analyze_image(sample_sharp_road_image)
    assert result["is_valid"] is True
    assert result["blur_variance"] >= quality_gate.blur_threshold
    assert result["is_quality_sufficient"] is True
    assert result["image_quality_score"] > 50.0
    assert "verified" in result["quality_feedback"].lower()

def test_blurry_image_fails_quality_gate(sample_blurry_road_image):
    result = quality_gate.analyze_image(sample_blurry_road_image)
    assert result["is_valid"] is True
    assert result["blur_variance"] < quality_gate.blur_threshold
    assert result["is_quality_sufficient"] is False
    assert "blur" in result["quality_feedback"].lower()

def test_dark_image_fails_quality_gate(sample_dark_road_image):
    result = quality_gate.analyze_image(sample_dark_road_image)
    assert result["is_valid"] is True
    assert result["brightness_mean"] < quality_gate.min_brightness
    assert result["is_quality_sufficient"] is False
    assert "underexposed" in result["quality_feedback"].lower()

def test_corrupt_image_returns_structured_rejection():
    corrupt_bytes = b"not-a-valid-image-stream"
    result = quality_gate.analyze_image(corrupt_bytes)
    assert result["is_valid"] is False
    assert result["is_quality_sufficient"] is False
    assert "valid jpeg" in result["quality_feedback"].lower()

def test_solid_non_road_image_fails_quality_gate():
    # Synthetic solid grey wall / non-road surface
    solid_img = np.full((300, 400, 3), 128, dtype=np.uint8)
    _, encoded = cv2.imencode(".jpg", solid_img)
    result = quality_gate.analyze_image(encoded.tobytes())
    assert result["is_valid"] is True
    assert result["is_quality_sufficient"] is False
    assert "road" in result["quality_feedback"].lower() or "contrast" in result["quality_feedback"].lower()

def test_human_portrait_fails_quality_gate_with_face_detection():
    # Generate an image with human portrait skin clustering and facial features
    portrait_img = np.zeros((300, 400, 3), dtype=np.uint8)
    # Fill background
    portrait_img[:] = (40, 40, 40)
    # Draw skin tone head oval (BGR: skin tone ~ (140, 180, 230))
    cv2.ellipse(portrait_img, (200, 150), (80, 100), 0, 0, 360, (140, 180, 230), -1)
    # Draw eyes
    cv2.circle(portrait_img, (170, 130), 12, (20, 20, 20), -1)
    cv2.circle(portrait_img, (230, 130), 12, (20, 20, 20), -1)
    # Draw mouth
    cv2.ellipse(portrait_img, (200, 190), (30, 10), 0, 0, 180, (50, 50, 180), -1)

    _, encoded = cv2.imencode(".jpg", portrait_img)
    result = quality_gate.analyze_image(encoded.tobytes())
    assert result["is_valid"] is True
    assert result["face_detected"] is True
    assert result["is_quality_sufficient"] is False
    assert len(result["face_boxes"]) > 0
    assert "face detected" in result["quality_feedback"].lower()
