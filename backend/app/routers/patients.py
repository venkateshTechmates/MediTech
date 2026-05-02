from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import or_
from sqlalchemy.orm import Session

from .. import models, schemas
from ..audit import log_audit
from ..auth import get_current_user
from ..database import get_db
from ..notify import notify
from ..realtime import hub
from ..workflow import transition

router = APIRouter(prefix="/api/patients", tags=["patients"])


def _next_mrn(db: Session) -> str:
    last = db.query(models.Patient).order_by(models.Patient.id.desc()).first()
    n = (last.id + 1) if last else 1
    return f"MRN-{100000 + n}"


@router.get("", response_model=list[schemas.PatientOut])
def list_patients(
    q: str | None = None,
    status: str | None = None,
    skip: int = 0,
    limit: int = Query(50, le=200),
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    query = db.query(models.Patient).filter(models.Patient.tenant_id == user.tenant_id)
    if q:
        like = f"%{q}%"
        query = query.filter(or_(
            models.Patient.first_name.ilike(like),
            models.Patient.last_name.ilike(like),
            models.Patient.mrn.ilike(like),
        ))
    if status:
        query = query.filter(models.Patient.status == status)
    return query.order_by(models.Patient.id.desc()).offset(skip).limit(limit).all()


@router.post("", response_model=schemas.PatientOut, status_code=201)
def admit_patient(
    payload: schemas.PatientCreate,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    mrn = payload.mrn or _next_mrn(db)
    if db.query(models.Patient).filter_by(mrn=mrn).first():
        raise HTTPException(409, "MRN already exists")

    p = models.Patient(
        tenant_id=user.tenant_id,
        mrn=mrn,
        first_name=payload.first_name,
        last_name=payload.last_name,
        dob=payload.dob,
        gender=payload.gender,
        ward=payload.ward,
        room=payload.room,
        attending_id=payload.attending_id,
        notes=payload.notes,
        status="active" if payload.ward else "outpatient",
        admitted_at=datetime.utcnow() if payload.ward else None,
        workflow_phase="ADMITTED" if payload.ward else "OUTPATIENT",
        phase_changed_at=datetime.utcnow(),
    )
    db.add(p)
    db.flush()

    db.add(models.Event(
        category="clinical",
        title="New Patient Admission" if payload.ward else "New Outpatient Registered",
        body=(f"{p.first_name} {p.last_name} admitted to Ward {p.ward}, Room {p.room}."
              if payload.ward else f"{p.first_name} {p.last_name} registered as outpatient."),
    ))
    log_audit(db, action="create", resource_type="patient", resource_id=p.id,
              actor=user, patient_id=p.id,
              detail={"mrn": p.mrn, "ward": p.ward})
    notify(db, tenant_id=user.tenant_id, severity="low", kind="admit",
           title="New patient admission" if payload.ward else "New outpatient registered",
           body=f"{p.first_name} {p.last_name} ({p.mrn})",
           link=f"/patients/{p.id}", patient_id=p.id, recipient_role="charge_nurse")
    db.commit()
    db.refresh(p)
    hub.publish(user.tenant_id, "meditech.adt.patient.admitted.v1", {
        "patient_id": p.id, "mrn": p.mrn, "ward": p.ward, "room": p.room,
    })
    return p


@router.get("/{patient_id}", response_model=schemas.PatientDetail)
def get_patient(
    patient_id: int,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    p = db.get(models.Patient, patient_id)
    if not p or p.tenant_id != user.tenant_id:
        raise HTTPException(404, "Patient not found")
    appts = (
        db.query(models.Appointment)
        .filter(models.Appointment.patient_id == patient_id)
        .order_by(models.Appointment.scheduled_at.desc())
        .limit(5).all()
    )
    invs = (
        db.query(models.Invoice)
        .filter(models.Invoice.patient_id == patient_id)
        .order_by(models.Invoice.issued_at.desc())
        .limit(5).all()
    )
    out = schemas.PatientDetail.model_validate(p)
    out.recent_appointments = [schemas.AppointmentOut.model_validate(a) for a in appts]
    out.recent_invoices = [schemas.InvoiceListOut.model_validate(i) for i in invs]
    return out


@router.post("/{patient_id}/discharge", response_model=schemas.PatientOut)
def discharge_patient(
    patient_id: int,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    p = db.get(models.Patient, patient_id)
    if not p or p.tenant_id != user.tenant_id:
        raise HTTPException(404, "Patient not found")
    if p.status == "discharged":
        raise HTTPException(409, "Already discharged")
    p.status = "discharged"
    p.discharged_at = datetime.utcnow()
    p.ward = None
    p.room = None
    transition(db, p, "DISCHARGED", actor=user, reason="discharge endpoint")
    db.add(models.Event(
        category="clinical",
        title="Patient Discharged",
        body=f"{p.first_name} {p.last_name} discharged.",
    ))
    log_audit(db, action="update", resource_type="patient", resource_id=p.id,
              actor=user, patient_id=p.id, detail={"status": "discharged"})
    notify(db, tenant_id=user.tenant_id, severity="low", kind="discharge",
           title="Patient discharged",
           body=f"{p.first_name} {p.last_name} ({p.mrn})",
           link=f"/patients/{p.id}", patient_id=p.id, recipient_role="billing")
    db.commit()
    db.refresh(p)
    hub.publish(user.tenant_id, "meditech.adt.patient.discharged.v1", {
        "patient_id": p.id, "mrn": p.mrn,
    })
    return p
