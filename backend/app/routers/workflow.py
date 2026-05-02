"""Patient workflow endpoints (v3 §1.4 patient header phase, §2.8 timeline)."""
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from .. import models, schemas
from ..auth import get_current_user
from ..database import get_db
from ..workflow import PHASES, transition

router = APIRouter(prefix="/api/patients/{patient_id}", tags=["workflow"])


def _patient(db: Session, pid: int, user: models.User) -> models.Patient:
    p = db.get(models.Patient, pid)
    if not p or p.tenant_id != user.tenant_id:
        raise HTTPException(404, "Patient not found")
    return p


class _PhaseBody(BaseModel):
    phase: Literal[
        "OUTPATIENT", "ARRIVED", "TRIAGED", "ROOMED", "IN_TREATMENT",
        "DISPOSITION_PENDING", "ADMIT_PENDING", "ADMITTED", "DISCHARGE_PENDING",
        "DISCHARGED", "TRANSFERRED_OUT", "LWOT",
    ]
    reason: str | None = None


@router.patch("/workflow")
def patch_phase(
    patient_id: int,
    body: _PhaseBody,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    p = _patient(db, patient_id, user)
    transition(db, p, body.phase, actor=user, reason=body.reason)
    db.commit()
    db.refresh(p)
    return {"id": p.id, "workflow_phase": p.workflow_phase, "phase_changed_at": p.phase_changed_at}


@router.get("/timeline")
def get_timeline(
    patient_id: int,
    limit: int = 200,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    """Workflow Timeline (v3 §2.8) — every audit row touching this patient."""
    _patient(db, patient_id, user)
    rows = (
        db.query(models.AuditLog)
        .filter(
            models.AuditLog.tenant_id == user.tenant_id,
            models.AuditLog.patient_id == patient_id,
        )
        .order_by(models.AuditLog.id.desc())
        .limit(min(limit, 1000))
        .all()
    )
    return [
        {
            "id": r.id, "ts": r.ts, "action": r.action,
            "resource_type": r.resource_type, "resource_id": r.resource_id,
            "actor_user_id": r.actor_user_id, "actor_role": r.actor_role,
            "reason": r.reason, "detail": r.detail, "break_glass": r.break_glass,
        }
        for r in rows
    ]
