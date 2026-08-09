# CivicProof Backend — Zero-Cost Computer Vision & FastAPI Engine

The CivicProof backend provides high-performance computer vision, geospatial intelligence, and report verification using standard open-source tools with **zero paid API dependencies**.

---

## 🛠️ Tech Stack & Algorithms

- **Web Framework**: FastAPI (Python 3.9+) with Pydantic v2 validation.
- **Computer Vision**: OpenCV (`cv2`), NumPy, SciPy, and Pillow.
- **Quality Gate**: Laplacian variance ($\text{Var}(\nabla^2 I)$), luminance mean, contrast standard deviation.
- **Road Damage Detector**: Multi-scale contour and morphology detector identifying `pothole`, `alligator_crack`, `longitudinal_crack`, and `transverse_crack`.
- **Perceptual Duplicate Engine**: 64-bit Discrete Cosine Transform (DCT) perceptual hashing (`pHash`) with Hamming distance comparison and Haversine geospatial proximity (<50m).
- **Resolution Verification**: Structural Similarity Index (SSIM), ORB keypoint feature matching, damage cavity reduction percentage ($\Delta_{\text{cavity}}$), and color difference heatmap overlay generation.
- **Database**: PostgreSQL (with automatic SQLite fallback for lightweight development).
- **Authentication**: Bcrypt password hashing & JWT tokens with Role-Based Access Control (`citizen`, `reviewer`, `admin`).

---

## 🚀 Running the Backend

```bash
# In virtual environment
pip install -r requirements.txt
python3 -m uvicorn backend.app.main:app --reload --port 8000
```

### Key API Endpoints

- `POST /api/v1/auth/login`: Issue JWT authentication token.
- `GET /api/v1/reports`: Retrieve active community reports.
- `POST /api/v1/reports`: Ingest citizen photo with OpenCV quality check & damage detection.
- `POST /api/v1/reports/check-duplicate`: Surface nearby visual and geospatial duplicates.
- `POST /api/v1/reports/{id}/confirm`: Citizen upvote/confirm issue.
- `POST /api/v1/reports/{id}/resolution-evidence`: Run Before/After SSIM comparison against repaired road photo.
- `GET /api/v1/moderation/queue`: Reviewer queue with AI bounding boxes.
- `POST /api/v1/moderation/reports/{id}/action`: Execute `ACCEPTED`, `REJECTED`, or `REQUEST_BETTER_EVIDENCE`.
- `GET /api/v1/metrics/ml`: Model metrics (mAP, F1-score, latency, per-class breakdown).
- `POST /api/v1/metrics/rollback`: Admin rollback to stable model release `v0.1.0`.
- `GET /api/v1/public/reports/{token}`: Sanitized public card with geohashed coordinates (~100m).
