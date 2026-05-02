"""Global search (v2 §8). Cross-resource lookup scoped to the user's tenant."""
from fastapi import APIRouter, Depends, Query
from sqlalchemy import or_
from sqlalchemy.orm import Session

from .. import models
from ..auth import get_current_user
from ..database import get_db

router = APIRouter(prefix="/api/search", tags=["search"])


@router.get("")
def search(
    q: str = Query(..., min_length=1, max_length=80),
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    needle = q.strip()
    like = f"%{needle}%"
    tid = user.tenant_id
    results: list[dict] = []

    # ---- Patients ----
    pts = (
        db.query(models.Patient)
        .filter(
            models.Patient.tenant_id == tid,
            or_(
                models.Patient.first_name.ilike(like),
                models.Patient.last_name.ilike(like),
                models.Patient.mrn.ilike(like),
            ),
        )
        .limit(8).all()
    )
    for p in pts:
        results.append({
            "kind": "patient",
            "id": p.id,
            "label": f"{p.first_name} {p.last_name}",
            "sub": f"MRN {p.mrn} · {p.workflow_phase} · {p.ward or 'no ward'}",
            "url": f"/patients/{p.id}",
            "icon": "person",
        })

    # ---- Doctors ----
    docs = (
        db.query(models.Doctor)
        .filter(
            models.Doctor.tenant_id == tid,
            or_(
                models.Doctor.full_name.ilike(like),
                models.Doctor.specialty.ilike(like),
                models.Doctor.email.ilike(like),
            ),
        )
        .limit(5).all()
    )
    for d in docs:
        results.append({
            "kind": "doctor",
            "id": d.id,
            "label": d.full_name,
            "sub": f"{d.specialty} · {d.email}",
            "url": "/staff",
            "icon": "stethoscope",
        })

    # ---- Beds ----
    beds = (
        db.query(models.Bed)
        .filter(models.Bed.code.ilike(like))
        .limit(5).all()
    )
    for b in beds:
        results.append({
            "kind": "bed",
            "id": b.id,
            "label": f"Bed {b.code}",
            "sub": f"{(b.ward.name if b.ward else '—')} · {b.status}",
            "url": "/beds",
            "icon": "bed",
        })

    # ---- ER visits ----
    ers = (
        db.query(models.ERVisit)
        .filter(
            models.ERVisit.status.in_(["waiting", "in_treatment"]),
            or_(
                models.ERVisit.chief_complaint.ilike(like),
                models.ERVisit.status.ilike(like),
            ),
        )
        .limit(5).all()
    )
    for v in ers:
        results.append({
            "kind": "er_visit",
            "id": v.id,
            "label": f"ER L{v.triage_level}: {v.chief_complaint[:60]}",
            "sub": f"{v.status}",
            "url": "/er",
            "icon": "emergency",
        })

    # ---- Orders ----
    orders = (
        db.query(models.ClinicalOrder)
        .filter(
            models.ClinicalOrder.tenant_id == tid,
            or_(
                models.ClinicalOrder.name.ilike(like),
                models.ClinicalOrder.code.ilike(like),
            ),
        )
        .limit(5).all()
    )
    for o in orders:
        results.append({
            "kind": "order",
            "id": o.id,
            "label": o.name,
            "sub": f"{o.kind} · {o.status} · patient #{o.patient_id}",
            "url": f"/orders?patient_id={o.patient_id}",
            "icon": "edit_note",
        })

    # ---- Invoices (by number) ----
    invs = (
        db.query(models.Invoice)
        .filter(
            models.Invoice.tenant_id == tid,
            models.Invoice.number.ilike(like),
        )
        .limit(5).all()
    )
    for i in invs:
        results.append({
            "kind": "invoice",
            "id": i.id,
            "label": i.number,
            "sub": f"{i.status} · ${i.total:.2f}",
            "url": f"/billing/invoices/{i.id}",
            "icon": "receipt_long",
        })

    return {"q": needle, "count": len(results), "results": results}
