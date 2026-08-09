import pytest
import os
import cv2
import numpy as np
import io
from PIL import Image
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from backend.app.main import app
from backend.app.db.session import Base, get_db
from backend.app.db.init_db import init_db
from backend.app.core.security import create_access_token

TEST_DB_URL = "sqlite:///./test_civicproof.db"
test_engine = create_engine(TEST_DB_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)

@pytest.fixture(scope="session", autouse=True)
def setup_test_db():
    Base.metadata.create_all(bind=test_engine)
    db = TestingSessionLocal()
    init_db(db)
    db.close()
    yield
    Base.metadata.drop_all(bind=test_engine)
    if os.path.exists("./test_civicproof.db"):
        try:
            os.remove("./test_civicproof.db")
        except Exception:
            pass

@pytest.fixture
def db_session():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()

@pytest.fixture
def client(db_session):
    def override_get_db():
        try:
            yield db_session
        finally:
            pass
    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()

@pytest.fixture
def sample_sharp_road_image() -> bytes:
    """Generates a synthetic crisp road image with a clear dark pothole cavity."""
    img = np.full((480, 640, 3), 120, dtype=np.uint8) # Asphalt gray
    # Add road texture
    noise = np.random.normal(0, 8, img.shape).astype(np.uint8)
    img = cv2.add(img, noise)
    # Draw dark pothole cavity in center
    cv2.circle(img, (320, 240), 65, (30, 30, 30), -1)
    cv2.circle(img, (320, 240), 72, (50, 50, 50), 4) # Edge rim
    # Add white road marking line
    cv2.line(img, (500, 0), (500, 480), (240, 240, 240), 12)
    
    _, buf = cv2.imencode(".jpg", img)
    return buf.tobytes()

@pytest.fixture
def sample_blurry_road_image() -> bytes:
    """Generates a severely blurred image that should fail the OpenCV quality gate."""
    img = np.full((480, 640, 3), 120, dtype=np.uint8)
    cv2.circle(img, (320, 240), 60, (30, 30, 30), -1)
    # Severe Gaussian blur
    blurry = cv2.GaussianBlur(img, (45, 45), 0)
    _, buf = cv2.imencode(".jpg", blurry)
    return buf.tobytes()

@pytest.fixture
def sample_dark_road_image() -> bytes:
    """Generates an underexposed dark image."""
    img = np.full((480, 640, 3), 15, dtype=np.uint8) # Very dark
    _, buf = cv2.imencode(".jpg", img)
    return buf.tobytes()

@pytest.fixture
def sample_repaired_road_image() -> bytes:
    """Generates an after-repair image where the pothole has been smoothly patched/paved."""
    img = np.full((480, 640, 3), 120, dtype=np.uint8)
    noise = np.random.normal(0, 8, img.shape).astype(np.uint8)
    img = cv2.add(img, noise)
    # Repaired asphalt patch: fresh smooth black asphalt, no cavity
    cv2.circle(img, (320, 240), 65, (70, 70, 70), -1)
    cv2.line(img, (500, 0), (500, 480), (240, 240, 240), 12)
    _, buf = cv2.imencode(".jpg", img)
    return buf.tobytes()

@pytest.fixture
def reviewer_token() -> str:
    return create_access_token(subject="2", role="reviewer")

@pytest.fixture
def citizen_token() -> str:
    return create_access_token(subject="3", role="citizen")

@pytest.fixture
def admin_token() -> str:
    return create_access_token(subject="1", role="admin")
