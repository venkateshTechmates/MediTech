from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from .. import models, schemas
from ..audit import log_audit, verify_chain
from ..auth import get_current_user, require_roles
from ..database import get_db

router = APIRouter(prefix="/api/audit-logs", tags=["audit"])


@router.get("", response_model=list[schemas.AuditLogOut])
def list_audit_logs(
    action: str | None = None,
    resource_type: str | None = None,
    patient_id: int | None = None,
    actor_user_id: int | None = None,
    break_glass: bool | None = None,
    limit: int = Query(200, le=1000),
    db: Session = Depends(get_db),
    user: models.User = Depends(require_roles("admin", "compliance_officer")),
):
    q = db.query(models.AuditLog)
    # Tenant scope: super_user sees all; everyone else only their tenant.
    if user.role != "super_user":
        q = q.filter(models.AuditLog.tenant_id == user.tenant_id)
    if action:
        q = q.filter(models.AuditLog.action == action)
    if resource_type:
        q = q.filter(models.AuditLog.resource_type == resource_type)
    if patient_id:
        q = q.filter(models.AuditLog.patient_id == patient_id)
    if actor_user_id:
        q = q.filter(models.AuditLog.actor_user_id == actor_user_id)
    if break_glass is not None:
        q = q.filter(models.AuditLog.break_glass == break_glass)
    rows = q.order_by(models.AuditLog.id.desc()).limit(limit).all()
    # Reading audit logs is itself an auditable action.
    log_audit(db, action="read", resource_type="audit_log", actor=user,
              detail={"count": len(rows), "filters": {"action": action, "resource_type": resource_type}})
    db.commit()
    return rows


@router.post("/verify")
def verify(
    db: Session = Depends(get_db),
    user: models.User = Depends(require_roles("admin", "compliance_officer")),
):
    ok, broken_id = verify_chain(db, limit=10000)
    return {"ok": ok, "broken_id": broken_id}
