from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from .. import models, schemas
from ..audit import log_audit
from ..auth import get_current_user
from ..database import get_db

router = APIRouter(prefix="/api/patients/{patient_id}/allergies", tags=["allergies"])


def _patient_in_tenant(db: Session, patient_id: int, user: models.User) -> models.Patient:
    p = db.get(models.Patient, patient_id)
    if not p or p.tenant_id != user.tenant_id:
        raise HTTPException(404, "Patient not found")
    return p


@router.get("", response_model=list[schemas.AllergyOut])
def list_for_patient(
    patient_id: int,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    _patient_in_tenant(db, patient_id, user)
    return (
        db.query(models.Allergy)
        .filter(models.Allergy.patient_id == patient_id, models.Allergy.active.is_(True))
        .order_by(models.Allergy.id.desc())
        .all()
    )


@router.post("", response_model=schemas.AllergyOut, status_code=201)
def add_allergy(
    patient_id: int,
    body: schemas.AllergyCreate,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    _patient_in_tenant(db, patient_id, user)
    sub = body.substance.strip().lower()
    a = models.Allergy(
        tenant_id=user.tenant_id,
        patient_id=patient_id,
        substance=sub,
        display=(body.display or body.substance).strip(),
        reaction=body.reaction,
        severity=body.severity,
        recorded_by_id=user.id,
    )
    db.add(a)
    db.flush()
    log_audit(db, action="create", resource_type="allergy", resource_id=a.id,
              actor=user, patient_id=patient_id,
              detail={"substance": sub, "severity": body.severity})
    db.commit()
    db.refresh(a)
    return a


@router.delete("/{allergy_id}", status_code=204)
def deactivate(
    patient_id: int,
    allergy_id: int,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    _patient_in_tenant(db, patient_id, user)
    a = db.get(models.Allergy, allergy_id)
    if not a or a.patient_id != patient_id or a.tenant_id != user.tenant_id:
        raise HTTPException(404, "Allergy not found")
    a.active = False
    log_audit(db, action="delete", resource_type="allergy", resource_id=allergy_id,
              actor=user, patient_id=patient_id)
    db.commit()
