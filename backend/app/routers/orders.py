"""CPOE-lite (v2 §15.2). Allergy pre-sign safety check + override-with-reason."""
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from .. import models, schemas
from ..audit import log_audit
from ..auth import get_current_user
from ..database import get_db
from ..notify import notify

router = APIRouter(prefix="/api/orders", tags=["orders"])


# Tiny demo cross-reference of common allergy ingredient → drugs that contain it.
# In production this comes from RxNorm + DrugBank / First Databank / Lexicomp.
DRUG_INGREDIENTS = {
    "penicillin":   ["amoxicillin", "ampicillin", "augmentin", "penicillin", "piperacillin"],
    "amoxicillin":  ["amoxicillin", "augmentin"],
    "sulfa":        ["sulfamethoxazole", "trimethoprim/sulfamethoxazole", "bactrim"],
    "aspirin":      ["aspirin", "asa"],
    "nsaid":        ["ibuprofen", "naproxen", "ketorolac", "aspirin"],
    "ibuprofen":    ["ibuprofen"],
    "iodine":       ["iodine", "contrast"],
    "latex":        ["latex"],
    "morphine":     ["morphine", "codeine", "hydrocodone", "oxycodone"],
    "codeine":      ["codeine", "tylenol #3"],
}


def _check_allergies(db: Session, patient_id: int, kind: str, name: str) -> list[schemas.OrderSafetyAlert]:
    alerts: list[schemas.OrderSafetyAlert] = []
    if kind != "medication":
        return alerts
    name_low = name.lower()
    allergies = (
        db.query(models.Allergy)
        .filter(models.Allergy.patient_id == patient_id, models.Allergy.active.is_(True))
        .all()
    )
    for a in allergies:
        triggers = DRUG_INGREDIENTS.get(a.substance, [a.substance])
        if any(t in name_low for t in triggers):
            sev = "block" if a.severity in ("severe", "anaphylaxis") else "warn"
            alerts.append(schemas.OrderSafetyAlert(
                severity=sev,
                code="ALLERGY_MATCH",
                message=f"Patient has documented {a.severity} allergy to {a.display} — {name} contains a matching ingredient.",
                matched_allergy=schemas.AllergyOut.model_validate(a),
            ))
    return alerts


@router.post("/check", response_model=schemas.OrderCheckResponse)
def check_order(
    body: schemas.OrderCheckRequest,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    p = db.get(models.Patient, body.patient_id)
    if not p or p.tenant_id != user.tenant_id:
        raise HTTPException(404, "Patient not found")
    return schemas.OrderCheckResponse(alerts=_check_allergies(db, body.patient_id, body.kind, body.name))


@router.get("", response_model=list[schemas.OrderOut])
def list_orders(
    patient_id: int | None = None,
    status: str | None = None,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    q = db.query(models.ClinicalOrder).filter(models.ClinicalOrder.tenant_id == user.tenant_id)
    if patient_id:
        q = q.filter(models.ClinicalOrder.patient_id == patient_id)
    if status:
        q = q.filter(models.ClinicalOrder.status == status)
    return q.order_by(models.ClinicalOrder.id.desc()).limit(500).all()


@router.post("", response_model=schemas.OrderOut, status_code=201)
def create_order(
    body: schemas.OrderCreate,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    p = db.get(models.Patient, body.patient_id)
    if not p or p.tenant_id != user.tenant_id:
        raise HTTPException(404, "Patient not found")

    alerts = _check_allergies(db, body.patient_id, body.kind, body.name)
    blocking = [a for a in alerts if a.severity == "block"]
    if blocking and not body.override_reason:
        raise HTTPException(409, {
            "code": "ORDER_SAFETY_BLOCK",
            "message": "Order has blocking safety alerts. Override requires a reason.",
            "alerts": [a.model_dump(mode="json") for a in alerts],
        })

    o = models.ClinicalOrder(
        tenant_id=user.tenant_id,
        patient_id=body.patient_id,
        ordered_by_id=user.id,
        kind=body.kind,
        code=body.code,
        name=body.name,
        details=body.details,
        priority=body.priority,
        status="signed",
        signed_at=datetime.utcnow(),
        allergy_overridden=bool(blocking),
        override_reason=(body.override_reason if blocking or any(a.severity == "warn" for a in alerts) else None),
    )
    db.add(o)
    db.flush()
    log_audit(db, action="create", resource_type="order", resource_id=o.id,
              actor=user, patient_id=body.patient_id,
              reason=("OVERRIDE: " + body.override_reason) if body.override_reason else None,
              detail={
                  "kind": body.kind, "name": body.name, "priority": body.priority,
                  "alerts": [a.model_dump(mode="json") for a in alerts],
              })
    if blocking:
        # Override events also notify the charge nurse so they're visible per v2 §6 routing.
        notify(db, tenant_id=user.tenant_id, severity="high", kind="alert",
               title="Allergy override on signed order",
               body=f"{user.full_name} signed {body.name} for patient #{body.patient_id} despite {len(blocking)} blocking alert(s).",
               link=f"/patients/{body.patient_id}",
               patient_id=body.patient_id,
               recipient_role="charge_nurse")
    notify(db, tenant_id=user.tenant_id, severity="low", kind="order",
           title=f"New {body.kind} order signed",
           body=f"{body.name} for patient #{body.patient_id}",
           link=f"/orders?patient_id={body.patient_id}",
           patient_id=body.patient_id,
           recipient_role="pharmacist" if body.kind == "medication" else
                          "lab_tech" if body.kind == "lab" else
                          "radiologist" if body.kind == "imaging" else None)
    db.commit()
    db.refresh(o)
    return o


@router.post("/{order_id}/cancel", response_model=schemas.OrderOut)
def cancel_order(
    order_id: int,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    o = db.get(models.ClinicalOrder, order_id)
    if not o or o.tenant_id != user.tenant_id:
        raise HTTPException(404, "Order not found")
    if o.status in ("completed", "cancelled"):
        raise HTTPException(409, "Order already finalized")
    o.status = "cancelled"
    log_audit(db, action="update", resource_type="order", resource_id=order_id,
              actor=user, patient_id=o.patient_id, detail={"new_status": "cancelled"})
    db.commit()
    db.refresh(o)
    return o
