from backend.app.db.session import Base
from backend.app.models.user import User, UserRole
from backend.app.models.report import Report, ReportEvidence, ReportPrediction, ReportLocation, ReportStatus, DamageClass, SeverityLevel
from backend.app.models.model_version import ModelVersion
from backend.app.models.confirmation import ReportConfirmation
from backend.app.models.duplicate import DuplicateMatch
from backend.app.models.resolution import ResolutionEvidence
from backend.app.models.moderation import ModerationAction, AuditEvent
from backend.app.models.share import ShareLink
