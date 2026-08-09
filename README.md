# CivicProof — Production-Grade Civic Infrastructure Reporting & Verification Platform

[![CivicProof CI](https://github.com/civicproof/civicproof/actions/workflows/ci.yml/badge.svg)](https://github.com/civicproof/civicproof/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)
[![Python: 3.9+](https://img.shields.io/badge/python-3.9+-blue.svg)](https://www.python.org/downloads/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.110+-009688.svg)](https://fastapi.tiangolo.com)
[![Next.js](https://img.shields.io/badge/Next.js-16.3+-black.svg)](https://nextjs.org/)
[![OpenCV](https://img.shields.io/badge/OpenCV-4.9+-5C3EE8.svg)](https://opencv.org/)

> **CivicProof is an evidence-first civic reporting and verification platform.** It leverages open-source computer vision, geospatial signals, duplicate mitigation, community confirmations, and before/after structural verification to turn citizen observations into actionable, auditable infrastructure reports **without paid AI APIs**.

---

## 🌟 Core Differentiators & Specification Fulfillment

1. **Zero-Paid-API Strategy**: Built strictly on OpenCV, open morphological feature detectors, 64-bit perceptual hashing, and SSIM comparison—costing $0 in recurring Vision/LLM API calls.
2. **OpenCV Quality Gate**: Rejects blurry ($\text{Var}(\nabla^2 I) < 100$), underexposed, or corrupt captures at the source with actionable feedback (*"Image is too blurry. Please capture the road from a steady angle."*).
3. **Decoupled Evidence vs. Model Confidence**: Separates raw ML detector confidence from overall report trust.
4. **Geospatial & Perceptual Duplicate Engine**: Uses 64-bit DCT pHash and Haversine distance (<50m) to surface existing nearby reports, reducing duplicate spam.
5. **Resolution Verification (Before/After Engine)**: Compares pre-repair damage against post-repair evidence via Structural Similarity (SSIM), ORB keypoint matching, and damage cavity reduction percentage ($\Delta_{\text{cavity}}$).
6. **Privacy-Preserving Public Sharing**: Exact coordinates and sensitive camera EXIF data are safeguarded; public cards expose only geohashed (~100m) coordinates and sanitized imagery.

---

## 📁 Repository Folder Structure

```text
civicproof/
├── package.json                         # Root project scripts (dev, backend:dev, test)
├── README.md                            # Complete architecture & developer guide
├── CivicProof_PRODUCTION_GRADE_PROJECT_PLAN_v2.md  # Production specification & blueprint
├── docker-compose.yml                   # Multi-container orchestration (FastAPI, Next.js, Postgres, Redis)
├── zerops.yaml                          # Production cloud deployment blueprint
├── requirements.txt                     # Backend Python dependencies
│
├── backend/                             # FastAPI + OpenCV + PyTorch/CV Backend
│   ├── README.md                        # Backend architecture, schemas & endpoints
│   ├── app/
│   │   ├── main.py                      # FastAPI app entry point, routers, CORS & static mounts
│   │   ├── api/v1/
│   │   │   ├── auth.py                  # JWT authentication & Role-Based Access Control (RBAC)
│   │   │   ├── reports.py               # Citizen report ingestion, quality gating, duplicate checks
│   │   │   ├── resolution.py            # Before/After CV verification & SSIM comparison
│   │   │   ├── moderation.py            # Reviewer queue & auditable moderation actions
│   │   │   ├── public.py                # Privacy-sanitized public share cards
│   │   │   └── metrics.py               # ML observability, per-class stats & model rollback gate
│   │   ├── core/
│   │   │   ├── config.py                # Application settings & OpenCV threshold configurations
│   │   │   └── security.py              # Bcrypt password hashing & JWT token validation
│   │   ├── db/
│   │   │   ├── base.py                  # SQLAlchemy declarative base & model registries
│   │   │   └── session.py               # Database engine, session factories & SQLite/Postgres support
│   │   ├── models/
│   │   │   ├── user.py                  # User accounts (citizen, reviewer, admin)
│   │   │   ├── report.py                # Core infrastructure reports & status lifecycle
│   │   │   ├── evidence.py              # Image quality scores, blur variance & hashes
│   │   │   ├── prediction.py            # Bounding boxes, damage class, confidence & model version
│   │   │   ├── verification.py          # SSIM, cavity reduction delta & verification score
│   │   │   └── location.py              # Privacy geohash, public coordinates & exact coordinates
│   │   ├── schemas/
│   │   │   └── report.py                # Pydantic v2 validation schemas
│   │   ├── ml/
│   │   │   ├── quality_gate.py          # OpenCV blur variance, luminance & contrast evaluator
│   │   │   ├── detector.py              # Road damage morphological & contour ML detector
│   │   │   ├── resolution_cv.py         # SSIM, ORB feature alignment & difference heatmap engine
│   │   │   └── model_registry.py        # Model versioning (v0.1.0-rdd) & rollback simulation
│   │   └── services/
│   │       ├── storage.py               # Private/public image pipeline & thumbnail generation
│   │       ├── duplicate_service.py     # 64-bit DCT pHash & Haversine proximity engine
│   │       └── priority_service.py      # Multi-factor priority score & Responsible AI disclaimers
│   └── tests/                           # 100% Passing Pytest Suite (11 test files)
│       ├── test_quality_gate.py         # Blur, darkness, and corrupt image rejection tests
│       ├── test_detector.py             # Road damage bounding box & class tests
│       ├── test_duplicate.py            # pHash Hamming distance & Haversine tests
│       ├── test_resolution.py           # SSIM & before/after delta tests
│       ├── test_auth_rbac.py            # Role-based access control & token tests
│       └── test_reports_api.py          # End-to-end report creation & confirmation flow
│
├── frontend/                            # Next.js 16/React 19 App Router + TypeScript + TailwindCSS
│   ├── README.md                        # Frontend design system, pages & state management
│   ├── package.json                     # Frontend dependencies
│   ├── tsconfig.json                    # TypeScript compiler configuration
│   ├── tailwind.config.ts               # Custom dark glassmorphism design tokens
│   ├── src/
│   │   ├── app/
│   │   │   ├── layout.tsx               # Root Layout, Google Fonts (Outfit & Inter), Header
│   │   │   ├── page.tsx                 # Citizen Portal (Camera, Quality Preview, Map, Feed)
│   │   │   ├── resolution/page.tsx      # Before/After Resolution Verification Portal & Split Slider
│   │   │   ├── reviewer/page.tsx        # Moderator Queue & AI Bounding Box Inspector
│   │   │   ├── metrics/page.tsx         # ML Observability, per-class stats & Admin Rollback
│   │   │   ├── public/[token]/page.tsx  # Privacy-Sanitized Public Share Card
│   │   │   └── globals.css              # Glassmorphic utilities, status badges & glow styles
│   │   ├── components/
│   │   │   ├── Header.tsx               # Navigation Bar with Role Switcher (Citizen <-> Moderator)
│   │   │   ├── Icons.tsx                # Zero-dependency SVG Icon library
│   │   │   ├── CameraCapture.tsx        # HTML5 Video + Canvas pre-compression & Quality Feedback
│   │   │   ├── LeafletMap.tsx           # Interactive Dark Geospatial Map with ~100m Privacy Circle
│   │   │   ├── ReportCard.tsx           # Glassmorphic report card with AI suggestion disclaimer
│   │   │   ├── SplitSlider.tsx          # Touch/Drag Before-After split comparison slider
│   │   │   └── DuplicateModal.tsx       # Near-duplicate prompt & instant "Confirm Existing" flow
│   │   └── lib/
│   │       ├── api.ts                   # Strongly typed API client connecting to FastAPI backend
│   │       └── types.ts                 # Shared TypeScript interfaces
│   └── public/                          # Static assets
│
├── infra/                               # Containerization & Deployment
│   └── docker/
│       ├── Dockerfile.backend           # Python 3.9 + OpenCV system dependencies (libgl1)
│       └── Dockerfile.frontend          # Multi-stage Next.js production build
└── storage/                             # Uploaded images, thumbnails, and difference heatmaps
```

---

## ⚡ Quick Start: Running Locally

### 1. Start Backend (FastAPI on Port 8000)

```bash
# Create and activate virtual environment
python3 -m venv venv
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Start backend dev server
python3 -m uvicorn backend.app.main:app --reload --port 8000
```
- Interactive Swagger API Docs: `http://localhost:8000/docs`
- Health Endpoint: `http://localhost:8000/api/v1/health`

### 2. Start Frontend (Next.js on Port 3000)

From the project root:
```bash
# Run Next.js App Router dev server
npm run dev
# or cd frontend && npm run dev
```
- Open your browser at `http://localhost:3000`

---

## 🧪 Running Automated Tests

Run the complete backend integration and unit test suite:
```bash
python3 -m pytest backend/tests -v
```
**Test Coverage Breakdown**:
- `test_quality_gate.py`: Rejection of blur, darkness, and corrupt byte streams.
- `test_detector.py`: Contour classification and model metadata verification.
- `test_duplicate.py`: 64-bit DCT pHash distance and Haversine geographic radius.
- `test_resolution.py`: SSIM structural index and cavity reduction delta.
- `test_auth_rbac.py`: JWT login and reviewer-only access restrictions.
- `test_reports_api.py`: Multipart report submission and citizen confirmation counts.

---

## 🐳 Docker Deployment

To launch the full stack (FastAPI Backend, Next.js Frontend, PostgreSQL, Redis) in isolated containers:

```bash
docker compose up --build
```
- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:8000`
- PostgreSQL: `localhost:5432`
- Redis: `localhost:6379`
