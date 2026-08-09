import pytest
from backend.app.services.duplicate_service import duplicate_service

def test_phash_computation_identical_image(sample_sharp_road_image):
    hash1 = duplicate_service.compute_phash(sample_sharp_road_image)
    hash2 = duplicate_service.compute_phash(sample_sharp_road_image)
    assert len(hash1) == 16
    assert hash1 == hash2
    assert duplicate_service.hamming_distance(hash1, hash2) == 0

def test_haversine_distance_calculation():
    # Bengaluru coordinates: Bellandur to Marathahalli (~3.2 km)
    lat1, lon1 = 12.926, 77.676
    lat2, lon2 = 12.956, 77.701
    dist = duplicate_service.haversine_distance_meters(lat1, lon1, lat2, lon2)
    assert 3000.0 < dist < 4500.0
    
    # Same point distance should be 0
    same_dist = duplicate_service.haversine_distance_meters(lat1, lon1, lat1, lon1)
    assert same_dist == 0.0
