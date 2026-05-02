from datetime import datetime, date, time, timedelta
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from .. import models, schemas
from ..auth import get_current_user
from ..database import get_db

router = APIRouter(prefix="/api/appointments", tags=["appointments"])


@router.get("", response_model=list[schemas.AppointmentOut])
def list_appointments(
    date_: date | None = Query(None, alias="date"),
    status: str | None = None,
    doctor_id: int | None = None,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    query = db.query(models.Appointment).filter(models.Appointment.tenant_id == user.tenant_id)
    if date_:
        start = datetime.combine(date_, time.min)
        end = start + timedelta(days=1)
        query = query.filter(models.Appointment.scheduled_at >= start,
                             models.Appointment.scheduled_at < end)
    if status:
        query = query.filter(models.Appointment.status == status)
    if doctor_id:
        query = query.filter(models.Appointment.doctor_id == doctor_id)
    return query.order_by(models.Appointment.scheduled_at.asc()).all()


@router.post("", response_model=schemas.AppointmentOut, status_code=201)
def create_appointment(
    payload: schemas.AppointmentCreate,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    p = db.get(models.Patient, payload.patient_id)
    if not p or p.tenant_id != user.tenant_id:
        raise HTTPException(404, "Patient not found")
    d = db.get(models.Doctor, payload.doctor_id)
    if not d or d.tenant_id != user.tenant_id:
        raise HTTPException(404, "Doctor not found")

    window = timedelta(minutes=15)
    conflict = (
        db.query(models.Appointment)
        .filter(
            models.Appointment.doctor_id == payload.doctor_id,
            models.Appointment.status != "cancelled",
            models.Appointment.scheduled_at >= payload.scheduled_at - window,
            models.Appointment.scheduled_at <= payload.scheduled_at + window,
        )
        .first()
    )
    if conflict:
        raise HTTPException(409, "Doctor has an overlapping appointment")

    appt = models.Appointment(tenant_id=user.tenant_id, **payload.model_dump())
    db.add(appt)
    db.flush()
    db.add(models.Event(
        category="clinical",
        title="Appointment Scheduled",
        body=f"Appointment #{appt.id} booked for {appt.scheduled_at:%b %d, %H:%M}.",
    ))
    db.commit()
    db.refresh(appt)
    return appt


@router.patch("/{appt_id}", response_model=schemas.AppointmentOut)
def update_status(
    appt_id: int,
    payload: schemas.AppointmentStatusPatch,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    appt = db.get(models.Appointment, appt_id)
    if not appt or appt.tenant_id != user.tenant_id:
        raise HTTPException(404, "Appointment not found")
    appt.status = payload.status
    db.add(models.Event(
        category="clinical",
        title=f"Appointment {payload.status.replace('_', ' ').title()}",
        body=f"Appointment #{appt.id} → {payload.status}.",
    ))
    db.commit()
    db.refresh(appt)
    return appt
