import logging
from sqlalchemy.orm import Session
from backend.app.core.security import get_password_hash
from backend.app.models.user import User, UserRole
from backend.app.models.model_version import ModelVersion
from backend.app.models.report import Report, ReportEvidence, ReportPrediction, ReportLocation, ReportStatus, DamageClass, SeverityLevel
from backend.app.models.resolution import ResolutionEvidence
from backend.app.models.share import ShareLink
from backend.app.db.session import engine, Base
import uuid

logger = logging.getLogger("civicproof.init_db")

def init_db(db: Session):
    # Ensure all tables exist
    Base.metadata.create_all(bind=engine)
    
    # 1. Seed Admin User
    admin = db.query(User).filter(User.email == "admin@civicproof.org").first()
    if not admin:
        admin = User(
            email="admin@civicproof.org",
            username="admin",
            full_name="CivicProof System Administrator",
            hashed_password=get_password_hash("AdminPass123!"),
            role=UserRole.ADMIN.value,
            reputation_score=500
        )
        db.add(admin)
        
    # 2. Seed Reviewer User
    reviewer = db.query(User).filter(User.email == "reviewer@civicproof.org").first()
    if not reviewer:
        reviewer = User(
            email="reviewer@civicproof.org",
            username="moderator_priya",
            full_name="Priya Sharma (Infrastructure Reviewer)",
            hashed_password=get_password_hash("ReviewerPass123!"),
            role=UserRole.REVIEWER.value,
            reputation_score=300
        )
        db.add(reviewer)

    # 3. Seed Citizen User
    citizen = db.query(User).filter(User.email == "citizen@civicproof.org").first()
    if not citizen:
        citizen = User(
            email="citizen@civicproof.org",
            username="citizen_rahul",
            full_name="Rahul Verma",
            hashed_password=get_password_hash("CitizenPass123!"),
            role=UserRole.CITIZEN.value,
            reputation_score=150
        )
        db.add(citizen)
        
    # 4. Seed ML Model Version
    model_ver = db.query(ModelVersion).filter(ModelVersion.version == "v0.1.0").first()
    if not model_ver:
        model_ver = ModelVersion(
            model_name="road_damage_detector",
            version="v0.1.0",
            dataset_version="rdd2022-v1",
            is_active=True,
            is_production=True,
            precision=0.884,
            recall=0.862,
            f1_score=0.873,
            mean_average_precision=0.851,
            avg_inference_latency_ms=42.5,
            class_metrics={
                "pothole": {"precision": 0.912, "recall": 0.895, "f1": 0.903, "support": 4120},
                "alligator_crack": {"precision": 0.864, "recall": 0.841, "f1": 0.852, "support": 3280},
                "longitudinal_crack": {"precision": 0.875, "recall": 0.850, "f1": 0.862, "support": 2950},
                "transverse_crack": {"precision": 0.885, "recall": 0.862, "f1": 0.873, "support": 2640}
            },
            notes="Baseline lightweight CNN/feature detector trained on permitted public RDD2022 road damage dataset"
        )
        db.add(model_ver)

    db.commit()
    logger.info("Database initialized successfully with default users and model metadata.")
