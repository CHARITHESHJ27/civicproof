# CivicProof — Production-Grade MVP Project Specification
## Zerops Challenge | Version 2.0 | 8–9 August 2026

> **Goal:** Build and deploy a production-oriented civic infrastructure reporting and verification platform that works without paid AI APIs.
>
> **Core principle:** AI assists citizens and reviewers; it must never pretend to be an unquestionable authority.

---

## 1. Product Vision

**CivicProof** helps citizens report road damage and other civic infrastructure problems using a phone camera or an existing gallery image.

The platform does more than "detect a pothole":

1. Capture/upload evidence
2. Validate image quality
3. Detect and classify damage with computer vision
4. Associate evidence with location/time signals
5. Score evidence quality and model confidence
6. Detect duplicate reports
7. Allow community confirmation
8. Prioritize reports for action
9. Provide an AI-assisted recommended action
10. Track the report lifecycle
11. Verify whether a reported issue was actually resolved
12. Preserve an auditable evidence history
13. Allow controlled public/social sharing

### Core promise

> **Report → Verify → Prioritize → Resolve → Re-verify**

---

# 2. Real-World Problem

India has recurring problems such as:

- potholes
- damaged roads
- broken streetlights
- blocked drains
- damaged sidewalks
- unsafe road markings
- garbage accumulation
- damaged public infrastructure

Existing reporting systems often focus on submitting a complaint. CivicProof focuses on **evidence quality, verification, prioritization and resolution evidence**.

The first production MVP should focus on **road damage/potholes**. Other categories should be added only after the first category is reliable.

---

# 3. Target Users

### Citizen
- Capture using camera
- Select image from gallery
- Submit report
- View report status
- Confirm nearby issues
- Share a report

### Reviewer / Moderator
- Review evidence
- Inspect AI prediction
- Accept/reject/flag
- Merge duplicates
- Request better evidence

### Administrator
- Manage users/roles
- Review system health
- Inspect audit logs
- Manage model versions
- Manage categories/configuration

---

# 4. Functional Requirements

## 4.1 Image Input

Support:

- live camera capture
- gallery upload
- JPEG/PNG/WebP
- image-size limits
- MIME/content validation
- corrupted-image detection
- EXIF inspection
- optional EXIF stripping on public copies

The client should compress oversized images before upload while preserving enough detail for inference.

---

## 4.2 OpenCV Image Quality Pipeline

Use OpenCV for:

- resizing
- normalization
- blur detection
- brightness estimation
- contrast estimation
- noise checks
- perspective/quality heuristics
- optional cropping
- preprocessing

If the image quality is inadequate:

> **"Image quality is insufficient. Please capture the road from a closer/clearer angle."**

Do not silently feed unusable images into the model.

---

# 5. Computer Vision / ML

## 5.1 Initial Model

Start with **road-damage detection** using an appropriate public dataset such as RDD2022, subject to its license/terms.

Potential classes include:

- longitudinal crack
- transverse crack
- alligator crack
- pothole

The exact class set must match the training data.

## 5.2 Model Options

Prototype/evaluate:

- CNN-based classifier for image-level classification
- object detection model for localization
- transfer learning
- lightweight model for mobile/server inference

The final model must be selected based on measured validation performance and inference cost, not by name.

## 5.3 ML Pipeline

```text
Dataset
  ↓
Data validation
  ↓
Train / validation / test split
  ↓
Augmentation
  ↓
Training
  ↓
Evaluation
  ↓
Error analysis
  ↓
Model version
  ↓
Inference service
  ↓
Production monitoring
  ↓
Feedback / retraining
```

---

# 6. ML Evaluation — Mandatory

Never claim arbitrary accuracy.

Track:

- precision
- recall
- F1
- mAP for detection
- confusion matrix where applicable
- per-class performance
- false-positive rate
- false-negative rate
- inference latency
- model size

### Production release gate

A model is not promoted simply because it has high overall accuracy.

Check:

- worst-performing class
- difficult lighting
- night images
- blurry images
- rural roads
- crowded scenes
- unusual camera angles
- false positives
- false negatives

---

# 7. Model Confidence vs Evidence Confidence

These must be separate.

### Model confidence

How confident the model is in its prediction.

### Evidence confidence

How trustworthy the complete report is.

Example:

```text
Model confidence:       94%
Image quality:           91%
Location confidence:     88%
Duplicate confidence:    96%
Community confirmation:  3 users

Overall evidence score:  HIGH
```

Never convert model confidence directly into "truth".

---

# 8. Location / Coordinate Strategy

If the user grants permission:

- capture latitude
- capture longitude
- capture timestamp
- record location accuracy when available

Store:

- latitude
- longitude
- accuracy
- timestamp
- location-source metadata

### Important privacy rule

Do not expose exact coordinates publicly by default.

Public views may use:

- approximate location
- road/area name
- geohash/rounded coordinates

Exact coordinates remain restricted to authorized users/services.

---

# 9. Duplicate Detection

A major feature.

When a new report arrives:

```text
New image
  ↓
Visual similarity
  +
Geographic proximity
  +
Time window
  ↓
Duplicate likelihood
```

Possible methods:

- perceptual hash
- image embeddings
- spatial distance
- temporal proximity

If likely duplicate:

> "A similar report already exists nearby. Would you like to confirm it instead?"

This reduces duplicate complaints and improves prioritization.

---

# 10. Community Verification

Citizens can confirm an existing report.

Example:

```text
Report #CP-1042

AI: pothole detected
Evidence: HIGH
Confirmed by citizens: 7
Last observed: today
```

Community confirmation is supporting evidence, not ground truth.

Abuse controls:

- rate limits
- account-level limits
- duplicate voting prevention
- suspicious activity detection
- audit trail

---

# 11. Priority / Severity Engine

Reports should be ranked using multiple signals:

```text
Priority =
    damage severity
  + model/evidence confidence
  + road context
  + repeated confirmations
  + recurrence
  + proximity to critical locations
  + age of report
```

Do not present this as an official government severity classification.

Use:

> **AI-assisted priority**

---

# 12. AI-Assisted Recommendation Engine

The platform may recommend:

- inspect site
- patch pothole
- resurface section
- inspect drainage
- repaint road marking
- replace damaged infrastructure

But it must clearly state:

> **AI-assisted recommendation — human/authority review required.**

No paid LLM API is required for the core product.

Rules and ML-based ranking should handle the MVP.

---

# 13. Resolution Verification — Key Differentiator

When an authority/reviewer marks a report as resolved, the platform should request evidence.

```text
Original report
      ↓
Original image + location
      ↓
Repair completed
      ↓
New image
      ↓
Location consistency
      +
Visual comparison
      +
Damage-region comparison
      ↓
Resolution evidence score
```

Output:

```text
Likely resolved — 91% evidence strength
```

or:

```text
Insufficient evidence
Please capture the same location again.
```

The result is **evidence strength**, not a guarantee.

---

# 14. Before / After Computer Vision

Use OpenCV and computer vision to compare:

- structural similarity
- image alignment
- damaged-region change
- feature similarity
- location consistency

Potential future models:

- Siamese networks
- image embeddings
- segmentation
- learned similarity models

Start with robust classical methods before introducing unnecessary model complexity.

---

# 15. Human-in-the-Loop

High-impact decisions should support human review.

```text
AI prediction
      ↓
Confidence/evidence threshold
      ↓
High confidence → normal workflow
Low confidence → review
Suspicious → moderation
```

The system should provide:

- prediction
- confidence
- detected region
- evidence signals
- model version
- timestamp

---

# 16. Production Architecture

## API

**FastAPI**

Responsibilities:

- authentication
- reports
- uploads
- inference jobs
- report status
- moderation
- verification
- social-share links
- health endpoints

## Database

**PostgreSQL**

Stores:

- users
- reports
- evidence metadata
- model predictions
- model versions
- verification records
- moderation actions
- audit events

## Object Storage

Use S3-compatible object storage where available.

Store:

- original/private evidence
- processed image
- thumbnails
- before/after evidence

Never store large image binaries directly inside PostgreSQL.

## Background Workers

Heavy operations should not block API requests.

```text
API
 ↓
Job queue
 ↓
Inference worker
 ↓
Database/object storage
```

Candidate technology:

- Redis
- Celery/RQ or an equivalent worker architecture

For the hackathon MVP, keep the worker system minimal but production-shaped.

---

# 17. Failure-Resilient Inference

The API must not depend on the ML worker always being available.

If inference fails:

```text
Report created
Status = PROCESSING_FAILED
Reason recorded internally
User gets a retry option
```

Do not lose the report.

Use:

- retries
- bounded timeouts
- idempotency keys
- dead-letter/retry strategy where practical
- graceful degradation

---

# 18. API Reliability

Implement:

- request validation
- timeouts
- bounded retries
- idempotent report creation
- pagination
- consistent error schema
- API versioning
- request IDs
- rate limiting

Example:

```text
POST /api/v1/reports
GET  /api/v1/reports/{id}
POST /api/v1/reports/{id}/confirm
POST /api/v1/reports/{id}/resolution-evidence
GET  /api/v1/health
GET  /api/v1/ready
```

---

# 19. Security

Mandatory:

- hashed passwords
- authentication
- RBAC
- JWT/session security
- upload validation
- file-size limits
- MIME/content verification
- path traversal protection
- secrets through environment variables
- no secrets in Git
- SQL injection protection
- CORS configuration
- rate limiting
- audit logging

Public sharing must never accidentally expose private user information.

---

# 20. Privacy

Store only information required for the product.

Controls:

- location permission
- privacy-aware public coordinates
- private originals
- retention policy
- account deletion
- report deletion policy
- metadata stripping for public images where appropriate

Users must know what information is collected.

---

# 21. Observability

Production deployment needs visibility.

Track:

### Application

- request count
- latency
- HTTP error rate
- worker failures
- queue depth

### ML

- inference latency
- prediction distribution
- confidence distribution
- model version
- failure rate
- input quality distribution

### Database

- connection health
- slow queries
- errors

Use structured JSON logs.

Every request should have a correlation/request ID.

---

# 22. Health Checks

Provide:

```text
/health
```

For process health.

And:

```text
/ready
```

For readiness.

Readiness should check required dependencies such as:

- database
- queue
- required model availability

---

# 23. Database Reliability

Use:

- SQLAlchemy
- Alembic migrations
- indexes
- constraints
- transactions
- foreign keys

Production plan:

- automated backups
- tested restore process
- migration rollback strategy
- connection pooling

---

# 24. Testing Strategy

## Unit tests

Test:

- image validation
- scoring
- priority calculation
- duplicate logic
- permission rules

## Integration tests

Test:

```text
API → DB
API → object storage
API → worker
worker → model
```

## End-to-end

Test:

```text
Capture/upload
 → report
 → inference
 → prediction
 → confirmation
 → resolution
 → verification
```

## ML tests

Use a fixed evaluation set and regression tests.

A new model must not silently degrade important classes.

---

# 25. CI/CD

GitHub Actions pipeline:

```text
Push / PR
   ↓
Lint
   ↓
Type/static checks
   ↓
Unit tests
   ↓
Integration tests
   ↓
Build Docker image
   ↓
Security checks
   ↓
Deploy
   ↓
Health check
```

Never deploy a failed build.

---

# 26. Docker

Services should be containerized.

Candidate structure:

```text
frontend
backend
worker
postgres
redis
```

For the Zerops deployment, use the platform's supported service model and keep local development reproducible with Docker Compose.

---

# 27. Zerops Deployment

Deployment requirements:

- `zerops.yaml`
- environment variables
- service configuration
- public API access
- internal service networking
- health checks
- deployment logs

The deployed system must be demonstrably functional, not merely contain configuration files.

---

# 28. Model Versioning

Every prediction should record:

```text
model_name
model_version
training_dataset_version
preprocessing_version
confidence
timestamp
```

Example:

```text
road_damage_detector
v0.1.0
rdd2022-v1
preprocess-v1
0.93
2026-08-08T...
```

This enables reproducibility.

---

# 29. Model Rollback

If a new model performs worse:

```text
v0.2 → bad production metrics
       ↓
rollback
       ↓
v0.1
```

Never overwrite the previous model blindly.

---

# 30. Model Drift

Monitor whether real-world inputs differ from training data.

Watch:

- image brightness
- resolution
- camera types
- confidence distribution
- class distribution
- error feedback

Potential drift should trigger evaluation/retraining rather than automatic blind retraining.

---

# 31. Dataset Strategy

Initial research/training sources:

1. **RDD2022**
2. Relevant street-scene datasets where licensing permits
3. Public Indian road imagery where licensing permits
4. Later: CivicProof consented user evidence

Dataset rules:

- verify license
- document source
- preserve dataset version
- maintain train/validation/test separation
- avoid leakage
- maintain class balance where possible

---

# 32. CivicProof Feedback Dataset

Future user-submitted data can become a high-value domain dataset.

With appropriate consent/privacy controls, retain:

- image quality metadata
- model prediction
- reviewer decision
- corrected label
- resolution verification result

This enables:

```text
Real-world feedback
      ↓
Curated dataset
      ↓
Error analysis
      ↓
Retraining
      ↓
New model
      ↓
Evaluation
      ↓
Deployment
```

This is a long-term competitive advantage.

---

# 33. Social Sharing

Users can generate a controlled public report page.

Example:

```text
CivicProof Report #CP-1042

Road damage detected
Area: [approximate location]
Evidence: High
Status: Under review

View evidence
```

Provide share links for platforms such as:

- WhatsApp
- X
- Facebook

Do not expose:

- private coordinates
- phone number
- private account information
- internal moderation information

---

# 34. Anti-Abuse / Trust

Because the platform could influence public attention, abuse protection is essential.

Implement:

- rate limits
- duplicate prevention
- account reputation signals
- suspicious submission detection
- moderation
- report history
- audit logs

Never let the platform automatically accuse an individual, organization or authority of wrongdoing.

---

# 35. Responsible AI

The UI must communicate:

> AI prediction ≠ fact.

Show:

- model confidence
- evidence quality
- verification status
- model version where appropriate

Do not claim:

- guaranteed accuracy
- official government verification
- automatic legal/administrative decisions

---

# 36. Suggested Database Tables

```text
users
roles
reports
report_evidence
report_predictions
model_versions
report_confirmations
duplicate_matches
resolution_evidence
moderation_actions
audit_events
share_links
```

---

# 37. Repository Structure

```text
civicproof/
├── backend/
│   ├── app/
│   │   ├── api/
│   │   ├── core/
│   │   ├── db/
│   │   ├── models/
│   │   ├── schemas/
│   │   ├── services/
│   │   ├── ml/
│   │   └── workers/
│   └── tests/
├── frontend/
├── ml/
│   ├── datasets/
│   ├── training/
│   ├── evaluation/
│   ├── inference/
│   └── models/
├── infra/
│   ├── docker/
│   └── zerops/
├── docs/
├── scripts/
├── .github/
│   └── workflows/
├── docker-compose.yml
├── zerops.yaml
└── README.md
```

---

# 38. Zero-Cost / No-Paid-API Strategy

The MVP must not depend on paid APIs.

Use:

- open-source computer vision
- OpenCV
- PyTorch/Ultralytics or another suitable open-source framework
- PostgreSQL
- Redis
- FastAPI
- Docker
- Zerops challenge credits
- public datasets with compatible licenses

Avoid building the critical path around:

- OpenAI API
- paid vision APIs
- paid geocoding APIs
- paid map APIs

Optional APIs can be added later.

---

# 39. Production-Grade Acceptance Criteria

The MVP is considered production-oriented only when:

### Functional

- [ ] camera/gallery input works
- [ ] report creation works
- [ ] ML inference works
- [ ] report status works
- [ ] duplicate detection works
- [ ] community confirmation works
- [ ] resolution evidence works
- [ ] public share page works

### ML

- [ ] dataset documented
- [ ] train/test split documented
- [ ] metrics measured
- [ ] model version stored
- [ ] inference latency measured
- [ ] failure cases documented

### Backend

- [ ] authentication
- [ ] RBAC
- [ ] validation
- [ ] rate limiting
- [ ] migrations
- [ ] structured errors
- [ ] health/readiness checks

### Infrastructure

- [ ] Docker
- [ ] CI pipeline
- [ ] deployment
- [ ] environment configuration
- [ ] logs
- [ ] monitoring basics
- [ ] backup strategy documented

### Security

- [ ] secrets excluded from repository
- [ ] uploads validated
- [ ] private coordinates protected
- [ ] public sharing sanitized

---

# 40. Weekend Execution Plan

## Phase 1 — Foundation

- Repository
- FastAPI
- PostgreSQL
- frontend
- Docker
- Zerops skeleton
- environment configuration

## Phase 2 — Computer Vision

- acquire permitted dataset
- preprocess
- train/evaluate first model
- save versioned artifact
- inference endpoint

## Phase 3 — Citizen Flow

```text
Camera/Gallery
 → Upload
 → OpenCV quality check
 → Report
 → ML job
 → Prediction
 → Evidence score
```

## Phase 4 — Trust Layer

- GPS
- duplicate detection
- community confirmation
- priority score
- moderation

## Phase 5 — Resolution

- before/after image
- visual comparison
- location consistency
- resolution evidence

## Phase 6 — Production Hardening

- tests
- rate limiting
- structured logging
- health checks
- CI/CD
- security checks
- failure handling

## Phase 7 — Demo

Demonstrate:

1. Capture pothole
2. GPS captured
3. OpenCV quality validation
4. AI detects damage
5. Evidence score generated
6. Nearby duplicate detected
7. Citizen confirmation
8. Priority updated
9. Resolution evidence uploaded
10. Before/after verification
11. Public share page
12. Show Zerops deployment

---

# 41. What NOT to Build During the Hackathon

Do not waste the weekend on:

- 20 civic categories
- complex mobile native apps
- expensive LLM integrations
- advanced GIS platform
- automatic government integrations
- complicated blockchain
- full social network
- perfect model accuracy
- unnecessary microservices

Build **one excellent vertical**:

> Road damage → evidence → verification → resolution.

---

# 42. Final Product Positioning

### Weak positioning

> "An AI pothole detection app."

### Strong positioning

> **"CivicProof is an evidence-first civic reporting platform that uses computer vision, geospatial signals, community verification and before/after analysis to turn citizen observations into auditable infrastructure reports."**

---

# 43. Career Value

This project demonstrates:

### AI/ML
- CNN/transfer learning
- object detection
- computer vision
- OpenCV
- evaluation
- model versioning
- similarity detection
- model monitoring

### Backend
- Python
- FastAPI
- PostgreSQL
- asynchronous/background processing
- REST APIs
- authentication/RBAC

### MLOps
- Docker
- CI/CD
- model lifecycle
- deployment
- observability
- rollback
- testing

### Production engineering
- reliability
- security
- privacy
- rate limiting
- auditability
- failure handling

---

# 44. Final Architecture

```text
                         ┌───────────────────────┐
                         │       Citizen         │
                         │ Camera / Gallery      │
                         └───────────┬───────────┘
                                     │
                                     ▼
                         ┌───────────────────────┐
                         │      Frontend         │
                         │ Validation + UX       │
                         └───────────┬───────────┘
                                     │
                                     ▼
                         ┌───────────────────────┐
                         │       FastAPI         │
                         │ Auth / Reports / API  │
                         └───────┬────────┬──────┘
                                 │        │
                       ┌─────────┘        └─────────┐
                       ▼                            ▼
                ┌──────────────┐             ┌──────────────┐
                │ PostgreSQL   │             │ Object Store │
                │ Metadata     │             │ Images       │
                └──────────────┘             └──────────────┘
                       ▲
                       │
                ┌──────┴───────┐
                │ Queue / Redis │
                └──────┬───────┘
                       │
                       ▼
                ┌──────────────┐
                │ ML Worker    │
                │ OpenCV       │
                │ Detector     │
                │ Similarity   │
                └──────┬───────┘
                       │
                       ▼
             ┌──────────────────────┐
             │ Evidence Engine      │
             │ Confidence / GPS /   │
             │ Duplicate / Priority │
             └──────────┬───────────┘
                        │
             ┌──────────┴───────────┐
             ▼                      ▼
      ┌───────────────┐     ┌────────────────┐
      │ Human Review  │     │ Resolution     │
      │ / Moderation  │     │ Verification   │
      └───────────────┘     └───────┬────────┘
                                    │
                                    ▼
                           ┌──────────────────┐
                           │ Public Share     │
                           │ Sanitized Report │
                           └──────────────────┘

             ───────── Zerops Deployment ─────────
```

---

# 45. Definition of Done

The project is **not done** when:

> "The model predicts a pothole."

It is done when:

> **A real citizen can submit evidence, the system can process it reliably, explain what the model found, prevent obvious duplicates/abuse, preserve an audit trail, support human verification, track the report, compare resolution evidence, and safely expose a sanitized public result.**

That is the production-grade direction for CivicProof.

---

## Immediate Next Step

Start with:

```text
1. Create repository
2. Create backend/frontend structure
3. Set up Docker
4. Set up PostgreSQL
5. Download/verify RDD2022 license and dataset
6. Build OpenCV preprocessing
7. Train baseline detector
8. Measure real metrics
9. Build FastAPI inference endpoint
10. Connect camera/gallery upload
```

**Do not add more features until this vertical path works end-to-end.**
