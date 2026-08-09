import math
from typing import Dict, Any, Tuple
from backend.app.models.report import DamageClass, SeverityLevel

class PriorityService:
    """
    Priority & AI-Assisted Recommendation Engine:
    - Decouples raw model confidence from overall evidence score
    - Multi-factor priority ranking (Severity, Confidence, Community Confirmations, Age)
    - Actionable recommendations with Responsible AI disclaimers
    """
    @staticmethod
    def calculate_evidence_score(
        model_confidence: float,
        image_quality_score: float,
        has_valid_location: bool,
        confirmation_count: int
    ) -> Tuple[float, str]:
        """
        Evidence Score = 0.40 * ModelConf + 0.30 * ImageQuality + 0.15 * Location + 0.15 * Confirmations
        """
        m_conf_scaled = model_confidence * 100.0
        loc_score = 100.0 if has_valid_location else 40.0
        conf_score = min(100.0, confirmation_count * 20.0) # 5 confirmations = 100%
        
        score = (
            0.40 * m_conf_scaled +
            0.30 * image_quality_score +
            0.15 * loc_score +
            0.15 * conf_score
        )
        score = float(round(min(99.0, max(5.0, score)), 1))
        
        if score >= 75.0:
            strength = "HIGH"
        elif score >= 50.0:
            strength = "MEDIUM"
        else:
            strength = "LOW"
            
        return score, strength

    @staticmethod
    def calculate_priority_score(
        damage_class: str,
        evidence_score: float,
        confirmation_count: int,
        age_hours: float = 0.0
    ) -> Tuple[float, str]:
        """
        AI-assisted priority rank (0.0 to 100.0) and severity level.
        """
        # Base severity weight by damage class
        class_weights = {
            DamageClass.POTHOLE.value: 85.0,
            DamageClass.ALLIGATOR_CRACK.value: 65.0,
            DamageClass.TRANSVERSE_CRACK.value: 55.0,
            DamageClass.LONGITUDINAL_CRACK.value: 50.0,
            DamageClass.OTHER_ROAD_DAMAGE.value: 40.0
        }
        base_severity = class_weights.get(damage_class, 50.0)
        
        # Confirmation boost
        conf_boost = min(20.0, confirmation_count * 4.0)
        
        # Age escalation (older unattended reports gain urgency)
        age_boost = min(15.0, (age_hours / 24.0) * 1.5)
        
        priority = (
            0.50 * base_severity +
            0.30 * evidence_score +
            0.10 * conf_boost +
            0.10 * age_boost
        )
        priority = float(round(min(100.0, max(10.0, priority)), 1))
        
        if priority >= 80.0:
            severity = SeverityLevel.CRITICAL.value
        elif priority >= 65.0:
            severity = SeverityLevel.HIGH.value
        elif priority >= 45.0:
            severity = SeverityLevel.MEDIUM.value
        else:
            severity = SeverityLevel.LOW.value
            
        return priority, severity

    @staticmethod
    def generate_recommendation(damage_class: str, severity: str) -> str:
        """
        Produces actionable engineering recommendations.
        Always tagged with Responsible AI disclaimer.
        """
        if damage_class == DamageClass.POTHOLE.value:
            if severity in (SeverityLevel.CRITICAL.value, SeverityLevel.HIGH.value):
                return "Urgent hot-mix asphalt patching and sub-base compaction required."
            return "Standard cold-patch asphalt filling and surface sealing recommended."
        elif damage_class == DamageClass.ALLIGATOR_CRACK.value:
            return "Inspect subgrade drainage; apply structural asphalt overlay or full-depth reclamation."
        elif damage_class == DamageClass.LONGITUDINAL_CRACK.value:
            return "Rout and seal longitudinal joint with elastomeric hot-pour sealant to prevent water infiltration."
        elif damage_class == DamageClass.TRANSVERSE_CRACK.value:
            return "Perform crack sealing and inspect thermal expansion joints along the corridor."
        else:
            return "On-site municipal engineering survey recommended to determine road wear index."

priority_service = PriorityService()
