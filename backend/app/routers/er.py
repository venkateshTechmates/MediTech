from datetime import datetime, timedelta
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from .. import models, schemas
from ..audit import log_audit
from ..auth import get_current_user
from ..database import get_db
from ..notify import notify
from ..realtime import hub
from ..workflow import transition

router = APIRouter(prefix="/api/er", tags=["er"])


@router.get("/visits", response_model=list[schemas.ERVisitOut])
def list_visits(status: str | None = None, db: Session = Depends(get_db)):
    q = db.query(models.ERVisit)
    if status:
        q = q.filter(models.ERVisit.status == status)
    return q.order_by(models.ERVisit.triage_level.asc(), models.ERVisit.arrival_at.asc()).all()


@router.post("/visits", response_model=schemas.ERVisitOut, status_code=201)
def create_visit(
    payload: schemas.ERVisitCreate,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    v = models.ERVisit(**payload.model_dump())
    db.add(v); db.flush()
    db.add(models.Event(category="clinical", title="ER Triage",
                        body=f"New ER visit: {v.chief_complaint} (level {v.triage_level})"))
    # v3 §3.1 — when the ER triages a known patient, advance the patient's
    # workflow phase. Walk-ins (no patient_id) just create the visit row.
    if v.patient_id:
        p = db.get(models.Patient, v.patient_id)
        if p and p.tenant_id == user.tenant_id:
            transition(db, p, "TRIAGED", actor=user,
                       reason=f"ER triage L{v.triage_level} — {v.chief_complaint[:80]}")
    db.commit(); db.refresh(v)
    return v


@router.patch("/visits/{vid}", response_model=schemas.ERVisitOut)
def update_visit(
    vid: int,
    payload: schemas.ERVisitStatusPatch,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    v = db.get(models.ERVisit, vid)
    if not v:
        raise HTTPException(404, "Visit not found")
    v.status = payload.status
    # Mirror visit status into patient phase for the workflow timeline.
    if v.patient_id:
        p = db.get(models.Patient, v.patient_id)
        if p and p.tenant_id == user.tenant_id:
            target = {
                "in_treatment": "IN_TREATMENT",
                "admitted": "ADMITTED",
                "discharged": "DISCHARGED",
            }.get(payload.status)
            if target:
                transition(db, p, target, actor=user, reason=f"ER → {payload.status}")
    db.commit(); db.refresh(v)
    return v


# ----- v3 §3.1 — ED → Admit / Discharge wizards (real, multi-step procedures) -----

class _ERStartBody(BaseModel):
    note: Optional[str] = None
    order_set: Optional[str] = None  # "chest_pain" | "sepsis_bundle" | "stroke" | None


# Coded order sets — v3 §15.8 (clinical pathways).
ORDER_SETS = {
    "chest_pain": [
        ("lab", "CBC w/ diff", "stat"),
        ("lab", "Troponin I", "stat"),
        ("lab", "BMP", "stat"),
        ("imaging", "EKG 12-lead", "stat"),
        ("imaging", "Chest X-ray PA + lateral", "urgent"),
        ("medication", "Aspirin 325 mg PO ×1", "stat"),
    ],
    "sepsis_bundle": [
        ("lab", "Lactate", "stat"),
        ("lab", "Blood culture × 2 (before antibiotics)", "stat"),
        ("lab", "CBC w/ diff", "stat"),
        ("lab", "BMP", "stat"),
        ("medication", "Piperacillin-Tazobactam 4.5 g IV", "stat"),
        ("medication", "30 mL/kg crystalloid bolus IV", "stat"),
    ],
    "stroke": [
        ("imaging", "CT Head non-contrast", "stat"),
        ("imaging", "CTA head and neck", "stat"),
        ("lab", "INR / PT", "stat"),
        ("lab", "Glucose fingerstick", "stat"),
        ("lab", "BMP, CBC, troponin", "stat"),
        ("nursing", "NIHSS scoring q15min", "stat"),
    ],
}


@router.post("/visits/{vid}/start")
def start_visit(
    vid: int,
    body: _ERStartBody,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    """Begin treatment: visit → in_treatment, patient → IN_TREATMENT,
    optional clinical note + one-click order set."""
    v = db.get(models.ERVisit, vid)
    if not v:
        raise HTTPException(404, "Visit not found")

    v.status = "in_treatment"

    # If patient known, transition phase + add note.
    p = None
    if v.patient_id:
        p = db.get(models.Patient, v.patient_id)
        if p and p.tenant_id == user.tenant_id:
            transition(db, p, "IN_TREATMENT", actor=user,
                       reason=f"ED workup started — {v.chief_complaint[:60]}")
            if body.note:
                # Reuse a doctor row as the author; clinical note schema requires doctor_id.
                doc = db.query(models.Doctor).first()
                if doc:
                    db.add(models.ClinicalNote(
                        patient_id=p.id, author_id=doc.id, kind="progress",
                        ts=datetime.utcnow(), body=body.note,
                    ))

    # One-click order set: bulk-create CPOE orders.
    orders_created: list[int] = []
    if body.order_set and p:
        bundle = ORDER_SETS.get(body.order_set, [])
        for kind, name, priority in bundle:
            o = models.ClinicalOrder(
                tenant_id=user.tenant_id,
                patient_id=p.id, ordered_by_id=user.id,
                kind=kind, name=name, priority=priority,
                status="signed", signed_at=datetime.utcnow(),
            )
            db.add(o); db.flush()
            orders_created.append(o.id)
        if bundle:
            log_audit(db, action="create", resource_type="order_set", resource_id=body.order_set,
                      actor=user, patient_id=p.id,
                      detail={"set": body.order_set, "orders": orders_created})
            notify(db, tenant_id=user.tenant_id, severity="medium", kind="order",
                   title=f"Order set launched: {body.order_set.replace('_', ' ').title()}",
                   body=f"{len(orders_created)} STAT orders signed for patient #{p.id}",
                   link=f"/orders?patient_id={p.id}", patient_id=p.id,
                   recipient_role="charge_nurse")

    log_audit(db, action="update", resource_type="er_visit", resource_id=vid,
              actor=user, patient_id=v.patient_id,
              detail={"action": "start", "order_set": body.order_set, "orders": orders_created})
    hub.publish(user.tenant_id, "meditech.ed.visit.started.v1", {
        "visit_id": vid, "patient_id": v.patient_id, "orders_created": len(orders_created),
    })
    db.commit(); db.refresh(v)
    return {
        "visit_id": v.id, "status": v.status,
        "patient_id": v.patient_id,
        "orders_created": orders_created,
        "patient_phase": p.workflow_phase if p else None,
    }


class _ERAdmitBody(BaseModel):
    service: str = Field(min_length=1, max_length=80)  # hospitalist, cardio, ICU…
    ward: Optional[str] = None
    reason: str = Field(min_length=3, max_length=400)
    level: str = "med-surg"  # med-surg | step-down | icu | telemetry


@router.post("/visits/{vid}/admit")
def admit_from_er(
    vid: int,
    body: _ERAdmitBody,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    """ED admit decision (v3 §3.1.3 step 8b → 9). Patient moves to ADMIT_PENDING.
    Bed grid now sees the request and admit chain continues on bed assignment."""
    v = db.get(models.ERVisit, vid)
    if not v:
        raise HTTPException(404, "Visit not found")
    if not v.patient_id:
        raise HTTPException(400, "Cannot admit walk-in without registered patient")
    p = db.get(models.Patient, v.patient_id)
    if not p or p.tenant_id != user.tenant_id:
        raise HTTPException(404, "Patient not found")

    v.status = "admitted"
    p.ward = body.ward or body.level.upper()  # placeholder ward request
    p.notes = (
        f"Admit from ED — service: {body.service}, level: {body.level}.\n"
        f"Reason: {body.reason}\n"
        f"ED CC: {v.chief_complaint} (ESI L{v.triage_level})"
    )
    transition(db, p, "ADMIT_PENDING", actor=user,
               reason=f"Admit to {body.service} ({body.level}) — {body.reason[:80]}")
    log_audit(db, action="create", resource_type="admission_request", resource_id=p.id,
              actor=user, patient_id=p.id,
              detail={"service": body.service, "level": body.level, "ward": body.ward,
                      "reason": body.reason, "from_er_visit": vid})
    notify(db, tenant_id=user.tenant_id, severity="high", kind="admit",
           title=f"Admit requested: {p.first_name} {p.last_name}",
           body=f"Service: {body.service} · Level: {body.level} · Ward: {body.ward or 'any'}",
           link=f"/beds?admit_for={p.id}", patient_id=p.id,
           recipient_role="charge_nurse")
    hub.publish(user.tenant_id, "meditech.admission.requested.v1", {
        "patient_id": p.id, "service": body.service, "level": body.level,
        "ward": body.ward, "from_er_visit": vid,
    })
    db.commit(); db.refresh(v)
    return {
        "visit_id": v.id, "patient_id": p.id,
        "patient_phase": p.workflow_phase,
        "next": {"action": "assign_bed", "url": f"/beds?admit_for={p.id}"},
    }


class _ERDischargeBody(BaseModel):
    diagnosis: str = Field(min_length=2, max_length=200)
    instructions: str = Field(min_length=5, max_length=4000)
    follow_up_in_days: Optional[int] = None
    follow_up_doctor_id: Optional[int] = None
    prescriptions: list[str] = []  # free-text "drug + dose + sig" lines


@router.post("/visits/{vid}/discharge")
def discharge_from_er(
    vid: int,
    body: _ERDischargeBody,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    """ED discharge wizard (v3 §3.1.3 step 8a). Generates summary note,
    optional follow-up appointment, queued prescriptions."""
    v = db.get(models.ERVisit, vid)
    if not v:
        raise HTTPException(404, "Visit not found")
    if not v.patient_id:
        raise HTTPException(400, "Cannot discharge walk-in without registered patient")
    p = db.get(models.Patient, v.patient_id)
    if not p or p.tenant_id != user.tenant_id:
        raise HTTPException(404, "Patient not found")

    v.status = "discharged"

    summary = (
        f"ED Discharge Summary\n"
        f"Diagnosis: {body.diagnosis}\n\n"
        f"After-care instructions:\n{body.instructions}\n\n"
        f"Prescriptions: {'; '.join(body.prescriptions) if body.prescriptions else 'none'}\n"
        f"Follow-up: in {body.follow_up_in_days}d" if body.follow_up_in_days else "as needed"
    )
    doc = db.query(models.Doctor).first()
    if doc:
        db.add(models.ClinicalNote(
            patient_id=p.id, author_id=doc.id, kind="discharge",
            ts=datetime.utcnow(), body=summary,
        ))

    # Follow-up appointment (only if both provided).
    follow_up_id: Optional[int] = None
    if body.follow_up_in_days and body.follow_up_doctor_id:
        d = db.get(models.Doctor, body.follow_up_doctor_id)
        if d and d.tenant_id == user.tenant_id:
            appt = models.Appointment(
                tenant_id=user.tenant_id,
                patient_id=p.id, doctor_id=d.id,
                scheduled_at=datetime.utcnow() + timedelta(days=body.follow_up_in_days),
                reason=f"ED follow-up: {body.diagnosis[:80]}",
                status="scheduled",
            )
            db.add(appt); db.flush()
            follow_up_id = appt.id

    # Discharge prescription lines as orders (kind=medication, status=signed).
    rx_orders: list[int] = []
    for line in body.prescriptions:
        if not line.strip():
            continue
        o = models.ClinicalOrder(
            tenant_id=user.tenant_id, patient_id=p.id, ordered_by_id=user.id,
            kind="medication", name=line.strip()[:200], priority="routine",
            status="signed", signed_at=datetime.utcnow(),
            details="ED discharge prescription",
        )
        db.add(o); db.flush()
        rx_orders.append(o.id)

    transition(db, p, "DISCHARGED", actor=user,
               reason=f"ED discharge — {body.diagnosis[:80]}")
    p.status = "discharged"
    p.discharged_at = datetime.utcnow()

    log_audit(db, action="create", resource_type="discharge_summary", resource_id=p.id,
              actor=user, patient_id=p.id,
              detail={"diagnosis": body.diagnosis,
                      "follow_up_appt": follow_up_id,
                      "rx_orders": rx_orders,
                      "from_er_visit": vid})
    notify(db, tenant_id=user.tenant_id, severity="low", kind="discharge",
           title=f"Discharged from ED: {p.first_name} {p.last_name}",
           body=f"Dx: {body.diagnosis}",
           link=f"/patients/{p.id}", patient_id=p.id,
           recipient_role="billing")
    hub.publish(user.tenant_id, "meditech.patient.discharged.v1", {
        "patient_id": p.id, "from_er_visit": vid,
        "rx_count": len(rx_orders), "follow_up": follow_up_id,
    })
    db.commit(); db.refresh(v)
    return {
        "visit_id": v.id, "patient_id": p.id,
        "patient_phase": p.workflow_phase,
        "follow_up_appt": follow_up_id,
        "rx_orders": rx_orders,
    }


@router.get("/order-sets")
def order_sets():
    """Available CPOE order sets (v3 §15.8)."""
    return [
        {"key": k, "label": k.replace("_", " ").title(), "items": v}
        for k, v in ORDER_SETS.items()
    ]
