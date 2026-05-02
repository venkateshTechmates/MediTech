"""Per-role Action Queue (v3 §2.2). Tells a user what's next.

Items are scored:
  severity_rank * 1000 + minutes_waiting (older = higher).
The queue is computed per request from existing tables — no separate store.
"""
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from .. import models
from ..auth import get_current_user
from ..database import get_db

router = APIRouter(prefix="/api/action-queue", tags=["action-queue"])


SEVERITY_RANK = {"critical": 5, "high": 4, "medium": 3, "low": 2, "info": 1}


def _ago_minutes(dt) -> int:
    if not dt:
        return 0
    return max(0, int((datetime.utcnow() - dt).total_seconds() // 60))


@router.get("")
def my_queue(
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    items: list[dict] = []
    tid = user.tenant_id
    role = user.role

    # 1. Unread notifications routed to me by user/role.
    notifs = (
        db.query(models.Notification)
        .filter(
            models.Notification.tenant_id == tid,
            models.Notification.read_at.is_(None),
            (models.Notification.recipient_user_id == user.id)
            | (models.Notification.recipient_role == role)
            | (
                models.Notification.recipient_user_id.is_(None)
                & models.Notification.recipient_role.is_(None)
            ),
        )
        .order_by(models.Notification.id.desc())
        .limit(50)
        .all()
    )
    for n in notifs:
        items.append({
            "kind": "notification",
            "id": f"notif-{n.id}",
            "severity": n.severity,
            "title": n.title,
            "body": n.body,
            "link": n.link,
            "ts": n.ts,
            "age_minutes": _ago_minutes(n.ts),
            "patient_id": n.patient_id,
        })

    # 2. Patients in phases this role owns.
    phase_owner = {
        "ed_physician": ["TRIAGED", "ROOMED"],
        "nurse": ["IN_TREATMENT"],
        "charge_nurse": ["ADMIT_PENDING", "DISPOSITION_PENDING"],
        "evs_staff": ["DISCHARGE_PENDING"],
        "billing": ["DISCHARGED"],
    }
    if role in phase_owner:
        pts = (
            db.query(models.Patient)
            .filter(
                models.Patient.tenant_id == tid,
                models.Patient.workflow_phase.in_(phase_owner[role]),
            )
            .order_by(models.Patient.phase_changed_at.asc().nulls_last())
            .limit(50).all()
        )
        for p in pts:
            mins = _ago_minutes(p.phase_changed_at)
            items.append({
                "kind": "patient_phase",
                "id": f"patient-{p.id}",
                "severity": "medium" if mins > 30 else "low",
                "title": f"{p.workflow_phase.replace('_', ' ').title()} — {p.first_name} {p.last_name}",
                "body": f"MRN {p.mrn} · {p.ward or 'no ward'} · in phase {mins}m",
                "link": f"/patients/{p.id}",
                "ts": p.phase_changed_at,
                "age_minutes": mins,
                "patient_id": p.id,
            })

    # 3. Pending lab orders for lab_tech.
    if role in ("lab_tech", "admin"):
        labs = (
            db.query(models.LabOrder)
            .filter(models.LabOrder.status.in_(["ordered", "collected", "in_progress"]))
            .order_by(models.LabOrder.ordered_at.asc())
            .limit(20).all()
        )
        for o in labs:
            sev = "high" if o.priority == "stat" else "medium" if o.priority == "urgent" else "low"
            items.append({
                "kind": "lab_order",
                "id": f"lab-{o.id}",
                "severity": sev,
                "title": f"{o.priority.upper()} · {o.test_name}",
                "body": f"Patient #{o.patient_id} · status: {o.status}",
                "link": "/lab",
                "ts": o.ordered_at,
                "age_minutes": _ago_minutes(o.ordered_at),
                "patient_id": o.patient_id,
            })

    # 4. Active prescriptions for pharmacist verification.
    if role in ("pharmacist", "pharmacy_tech", "admin"):
        rxs = (
            db.query(models.Prescription)
            .filter(models.Prescription.status == "active")
            .order_by(models.Prescription.issued_at.desc())
            .limit(20).all()
        )
        for r in rxs:
            items.append({
                "kind": "prescription",
                "id": f"rx-{r.id}",
                "severity": "medium",
                "title": f"Verify Rx #{r.id}",
                "body": f"Patient #{r.patient_id} · {len(r.items)} item(s)",
                "link": "/prescriptions",
                "ts": r.issued_at,
                "age_minutes": _ago_minutes(r.issued_at),
                "patient_id": r.patient_id,
            })

    # 5. Allergy override orders for compliance review.
    if role in ("compliance_officer", "admin"):
        ovs = (
            db.query(models.ClinicalOrder)
            .filter(
                models.ClinicalOrder.tenant_id == tid,
                models.ClinicalOrder.allergy_overridden.is_(True),
            )
            .order_by(models.ClinicalOrder.id.desc())
            .limit(20).all()
        )
        for o in ovs:
            items.append({
                "kind": "override_review",
                "id": f"override-{o.id}",
                "severity": "high",
                "title": f"Allergy override — {o.name}",
                "body": f"Patient #{o.patient_id} · {(o.override_reason or '')[:80]}",
                "link": "/audit",
                "ts": o.signed_at,
                "age_minutes": _ago_minutes(o.signed_at),
                "patient_id": o.patient_id,
            })

    # 6. Active ER visits for charge_nurse + ed_physician.
    if role in ("charge_nurse", "ed_physician", "nurse", "admin"):
        ers = (
            db.query(models.ERVisit)
            .filter(models.ERVisit.status.in_(["waiting", "in_treatment"]))
            .order_by(models.ERVisit.arrival_at.asc())
            .limit(15).all()
        )
        for v in ers:
            sev = ("critical", "high", "medium", "low", "low")[max(0, v.triage_level - 1)]
            items.append({
                "kind": "er_visit",
                "id": f"er-{v.id}",
                "severity": sev,
                "title": f"ESI L{v.triage_level} · {v.chief_complaint[:60]}",
                "body": f"{v.status} · arrived {_ago_minutes(v.arrival_at)}m ago",
                "link": "/er",
                "ts": v.arrival_at,
                "age_minutes": _ago_minutes(v.arrival_at),
                "patient_id": v.patient_id,
            })

    # Sort by severity desc, then age desc.
    items.sort(key=lambda i: (
        -SEVERITY_RANK.get(i["severity"], 0),
        -(i["age_minutes"] or 0),
    ))
    return {"role": role, "count": len(items), "items": items[:80]}
