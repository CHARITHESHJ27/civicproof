import pytest
import io
import numpy as np
import cv2

def test_create_report_and_confirmation_workflow(client, sample_sharp_road_image, citizen_token):
    # 1. Create Report with Image Upload
    files = {"image": ("test_road.jpg", sample_sharp_road_image, "image/jpeg")}
    data = {
        "title": "Severe Pothole near Bellandur EcoSpace",
        "description": "Deep asphalt depression causing slow traffic and bike safety hazard",
        "category": "road_damage",
        "latitude": 12.924,
        "longitude": 77.676,
        "accuracy_meters": 5.0,
        "road_name": "Outer Ring Road",
        "area_name": "Bellandur",
        "city": "Bengaluru"
    }
    
    headers = {"Authorization": f"Bearer {citizen_token}"}
    response = client.post("/api/v1/reports", data=data, files=files, headers=headers)
    assert response.status_code == 200
    res_data = response.json()
    assert "CP-" in res_data["report_code"]
    assert res_data["evidence_score"] > 0
    assert res_data["evidence"]["is_quality_sufficient"] is True
    assert res_data["prediction"]["damage_class"] in ("pothole", "alligator_crack", "longitudinal_crack", "transverse_crack")
    assert res_data["priority_score"] > 0
    assert res_data["ai_recommendation"] is not None
    
    report_id = res_data["id"]

    # 2. Get Report by ID
    get_res = client.get(f"/api/v1/reports/{report_id}")
    assert get_res.status_code == 200
    assert get_res.json()["report_code"] == res_data["report_code"]

    # 3. Check Duplicate Endpoint
    dup_files = {"image": ("test_road_dup.jpg", sample_sharp_road_image, "image/jpeg")}
    dup_data = {"latitude": 12.924, "longitude": 77.676}
    dup_res = client.post("/api/v1/reports/check-duplicate", data=dup_data, files=dup_files)
    assert dup_res.status_code == 200
    dup_json = dup_res.json()
    assert dup_json["is_likely_duplicate"] is True
    assert len(dup_json["candidates"]) > 0

    # 4. Attempting to upload a solid non-road image should be rejected with 400 Bad Request
    solid_non_road = np.full((300, 400, 3), 128, dtype=np.uint8)
    _, encoded_non_road = cv2.imencode(".jpg", solid_non_road)
    bad_files = {"image": ("fake_road.jpg", encoded_non_road.tobytes(), "image/jpeg")}
    bad_res = client.post("/api/v1/reports", data=data, files=bad_files, headers=headers)
    assert bad_res.status_code == 400
    assert "road" in bad_res.json()["detail"].lower() or "contrast" in bad_res.json()["detail"].lower()

    # 5. Health & Ready Endpoints
    health_res = client.get("/api/v1/health")
    assert health_res.status_code == 200
    assert health_res.json()["status"] == "healthy"

    ready_res = client.get("/api/v1/ready")
    assert ready_res.status_code == 200
    assert ready_res.json()["status"] == "ready"
