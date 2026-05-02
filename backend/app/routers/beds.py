from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from .. import models, schemas
from ..audit import log_audit
from ..auth import get_current_user
from ..database import get_db
from ..notify import notify
from ..realtime import hub
from ..workflow import transition

router = APIRouter(prefix="/api", tags=["beds"])


@router.get("/wards", response_model=list[schemas.WardOut])
def list_wards(db: Session = Depends(get_db)):
    rows = db.query(models.Ward).order_by(models.Ward.name).all()
    counts = dict(
        db.query(models.Bed.ward_id, func.count(models.Bed.id))
        .filter(models.Bed.status == "occupied").group_by(models.Bed.ward_id).all()
    )
    out = []
    for w in rows:
        d = schemas.WardOut.model_validate(w)
        d.occupied = counts.get(w.id, 0)
        out.append(d)
    return out


@router.get("/beds", response_model=list[schemas.BedOut])
def list_beds(ward_id: int | None = None, status: str | None = None, db: Session = Depends(get_db)):
    q = db.query(models.Bed)
    if ward_id:
        q = q.filter(models.Bed.ward_id == ward_id)
    if status:
        q = q.filter(models.Bed.status == status)
    return q.order_by(models.Bed.code).all()


@router.post("/beds/{bed_id}/assign", response_model=schemas.BedOut)
def assign_bed(
    bed_id: int,
    payload: schemas.BedAssign,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    """Assign bed to patient → completes the v3 §3.1 admit chain.
    On success, the patient transitions to ADMITTED."""
    bed = db.get(models.Bed, bed_id)
    if not bed:
        raise HTTPException(404, "Bed not found")
    if bed.status == "occupied":
        raise HTTPException(409, "Bed already occupied")
    p = db.get(models.Patient, payload.patient_id)
    if not p or p.tenant_id != user.tenant_id:
        raise HTTPException(404, "Patient not found")

    bed.patient_id = p.id
    bed.status = "occupied"
    p.ward = bed.ward.name if bed.ward else p.ward
    p.room = bed.code
    p.status = "active"
    p.discharged_at = None
    transition(db, p, "ADMITTED", actor=user, reason=f"Bed {bed.code} assigned")
    log_audit(db, action="update", resource_type="bed", resource_id=bed.id,
              actor=user, patient_id=p.id, detail={"action": "assign", "patient_id": p.id})
    db.add(models.Event(category="operations", title="Bed Assigned",
                        body=f"{p.first_name} {p.last_name} assigned to {bed.code}."))
    notify(db, tenant_id=user.tenant_id, severity="low", kind="admit",
           title="Bed assigned",
           body=f"{p.first_name} {p.last_name} → {bed.code}",
           link=f"/patients/{p.id}", patient_id=p.id, recipient_role="nurse")
    hub.publish(user.tenant_id, "meditech.bed.assigned.v1", {
        "bed_id": bed.id, "code": bed.code, "patient_id": p.id,
    })
    db.commit()
    db.refresh(bed)
    return bed


@router.post("/beds/{bed_id}/release", response_model=schemas.BedOut)
def release_bed(
    bed_id: int,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    bed = db.get(models.Bed, bed_id)
    if not bed:
        raise HTTPException(404, "Bed not found")
    pid = bed.patient_id
    bed.patient_id = None
    bed.status = "cleaning"
    log_audit(db, action="update", resource_type="bed", resource_id=bed.id,
              actor=user, patient_id=pid, detail={"action": "release"})
    notify(db, tenant_id=user.tenant_id, severity="medium", kind="workflow",
           title=f"Bed {bed.code} ready for cleaning",
           body="EVS task auto-created.",
           link="/beds", recipient_role="evs_staff")
    hub.publish(user.tenant_id, "meditech.bed.dirty.v1", {
        "bed_id": bed.id, "code": bed.code,
    })
    db.commit()
    db.refresh(bed)
    return bed


@router.post("/beds/{bed_id}/ready", response_model=schemas.BedOut)
def ready_bed(
    bed_id: int,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    bed = db.get(models.Bed, bed_id)
    if not bed:
        raise HTTPException(404, "Bed not found")
    bed.status = "available"
    log_audit(db, action="update", resource_type="bed", resource_id=bed.id,
              actor=user, detail={"action": "ready"})
    hub.publish(user.tenant_id, "meditech.bed.ready.v1", {
        "bed_id": bed.id, "code": bed.code,
    })
    db.commit()
    db.refresh(bed)
    return bed


# ----- v3 §3.1 ED admit / discharge wizards -----

@router.get("/admissions/pending")
def list_pending_admissions(
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    """Patients in ADMIT_PENDING — fed by ER admit wizard, consumed by bed grid."""
    rows = (
        db.query(models.Patient)
        .filter(
            models.Patient.tenant_id == user.tenant_id,
            models.Patient.workflow_phase == "ADMIT_PENDING",
        )
        .order_by(models.Patient.phase_changed_at.asc().nulls_last())
        .all()
    )
    return [
        {
            "id": p.id, "mrn": p.mrn,
            "name": f"{p.first_name} {p.last_name}",
            "ward_requested": p.ward, "phase_changed_at": p.phase_changed_at,
            "notes": (p.notes or "")[:200],
        }
        for p in rows
    ]
