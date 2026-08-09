import cv2
import numpy as np
import math
from datetime import datetime, timezone, timedelta
from typing import List, Tuple, Optional, Dict, Any
from sqlalchemy.orm import Session
from backend.app.core.config import settings
from backend.app.models.report import Report, ReportLocation, ReportStatus

class DuplicateService:
    @staticmethod
    def compute_phash(image_bytes: bytes) -> str:
        """
        Computes a 64-bit DCT (Discrete Cosine Transform) Perceptual Hash.
        """
        np_arr = np.frombuffer(image_bytes, np.uint8)
        img = cv2.imdecode(np_arr, cv2.IMREAD_GRAYSCALE)
        if img is None:
            return "0000000000000000"
            
        # Resize to 32x32
        resized = cv2.resize(img, (32, 32), interpolation=cv2.INTER_AREA)
        # Compute 2D DCT
        dct = cv2.dct(np.float32(resized))
        # Extract top-left 8x8 DCT frequencies (excluding DC term [0,0])
        dct_low = dct[0:8, 0:8]
        med = np.median(dct_low)
        # 64-bit boolean array
        hash_bits = dct_low > med
        # Convert to 16-hex char string
        hex_str = ""
        flat_bits = hash_bits.flatten()
        for i in range(0, 64, 4):
            val = 0
            for j in range(4):
                if flat_bits[i + j]:
                    val |= (1 << (3 - j))
            hex_str += f"{val:x}"
        return hex_str

    @staticmethod
    def hamming_distance(hash1: str, hash2: str) -> int:
        """
        Calculates Hamming distance between two 16-hex pHash strings.
        """
        if not hash1 or not hash2 or len(hash1) != len(hash2):
            return 64
        dist = 0
        for c1, c2 in zip(hash1, hash2):
            val = int(c1, 16) ^ int(c2, 16)
            dist += bin(val).count("1")
        return dist

    @staticmethod
    def haversine_distance_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
        """
        Calculates great-circle distance between two coordinates in meters.
        """
        if None in (lat1, lon1, lat2, lon2):
            return 999999.0
            
        R = 6371000.0  # Earth radius in meters
        phi1 = math.radians(lat1)
        phi2 = math.radians(lat2)
        delta_phi = math.radians(lat2 - lat1)
        delta_lambda = math.radians(lon2 - lon1)
        
        a = math.sin(delta_phi / 2.0)**2 + math.cos(phi1) * math.cos(phi2) * math.sin(delta_lambda / 2.0)**2
        c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
        return float(round(R * c, 2))

    def find_potential_duplicates(
        self,
        db: Session,
        new_phash: str,
        new_lat: Optional[float],
        new_lon: Optional[float],
        exclude_report_id: Optional[int] = None
    ) -> List[Dict[str, Any]]:
        """
        Scans active reports for geospatial proximity and visual similarity.
        """
        time_limit = datetime.now(timezone.utc) - timedelta(days=settings.DUPLICATE_TIME_WINDOW_DAYS)
        query = db.query(Report).filter(
            Report.created_at >= time_limit,
            Report.status.in_([
                ReportStatus.SUBMITTED.value,
                ReportStatus.PENDING_REVIEW.value,
                ReportStatus.VERIFIED.value,
                ReportStatus.ACTION_REQUIRED.value,
                ReportStatus.IN_PROGRESS.value
            ])
        )
        if exclude_report_id:
            query = query.filter(Report.id != exclude_report_id)
            
        candidate_reports = query.all()
        duplicates = []
        
        for rep in candidate_reports:
            # 1. Spatial proximity check
            rep_lat = rep.location.exact_latitude if rep.location else None
            rep_lon = rep.location.exact_longitude if rep.location else None
            
            spatial_dist = 999999.0
            if new_lat is not None and new_lon is not None and rep_lat is not None and rep_lon is not None:
                spatial_dist = self.haversine_distance_meters(new_lat, new_lon, rep_lat, rep_lon)
                
            # 2. Visual pHash distance
            h_dist = self.hamming_distance(new_phash, rep.perceptual_hash)
            visual_sim = max(0.0, 100.0 - (h_dist / 64.0 * 100.0))
            
            # 3. Combined Duplicate Likelihood
            # Close spatial proximity (< 50m) + good visual similarity (> 60%) or very close spatial (< 15m)
            is_spatial_near = spatial_dist <= settings.DUPLICATE_DISTANCE_METERS
            is_visual_near = h_dist <= settings.DUPLICATE_PHASH_THRESHOLD
            
            if is_spatial_near or is_visual_near:
                # Weight spatial proximity (60%) and visual match (40%)
                spatial_score = max(0.0, 1.0 - (spatial_dist / 100.0))
                visual_score = visual_sim / 100.0
                likelihood = round((0.6 * spatial_score + 0.4 * visual_score) * 100.0, 1)
                
                thumb_url = f"/api/v1/storage/thumbnails/{rep.evidence.thumbnail_path.split('/')[-1]}" if rep.evidence else "/static/placeholder.jpg"
                
                duplicates.append({
                    "report_id": rep.id,
                    "report_code": rep.report_code,
                    "title": rep.title,
                    "damage_class": rep.prediction.damage_class if rep.prediction else "road_damage",
                    "status": rep.status,
                    "spatial_distance_meters": spatial_dist,
                    "phash_distance": h_dist,
                    "visual_similarity_score": round(visual_sim, 1),
                    "duplicate_likelihood": likelihood,
                    "public_thumbnail_url": thumb_url,
                    "created_at": rep.created_at
                })

        # Sort descending by likelihood
        duplicates.sort(key=lambda x: x["duplicate_likelihood"], reverse=True)
        return duplicates[:5]

duplicate_service = DuplicateService()
