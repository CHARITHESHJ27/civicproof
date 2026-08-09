from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session
from backend.app.models.model_version import ModelVersion

class ModelRegistry:
    @staticmethod
    def get_active_model(db: Session) -> Optional[ModelVersion]:
        return db.query(ModelVersion).filter(ModelVersion.is_active == True, ModelVersion.is_production == True).first()

    @staticmethod
    def list_models(db: Session) -> List[ModelVersion]:
        return db.query(ModelVersion).order_by(ModelVersion.created_at.desc()).all()

    @staticmethod
    def rollback_to_version(db: Session, target_version: str) -> Optional[ModelVersion]:
        target = db.query(ModelVersion).filter(ModelVersion.version == target_version).first()
        if not target:
            return None
        
        # Deactivate current production models
        db.query(ModelVersion).update({ModelVersion.is_production: False, ModelVersion.is_active: False})
        
        # Activate target
        target.is_active = True
        target.is_production = True
        db.commit()
        db.refresh(target)
        return target

model_registry = ModelRegistry()
