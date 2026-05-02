from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from .. import models, schemas
from ..database import get_db

router = APIRouter(prefix="/api/prescriptions", tags=["prescriptions"])


@router.get("", response_model=list[schemas.PrescriptionOut])
def list_rx(patient_id: int | None = None, status: str | None = None, db: Session = Depends(get_db)):
    q = db.query(models.Prescription)
    if patient_id:
        q = q.filter(models.Prescription.patient_id == patient_id)
    if status:
        q = q.filter(models.Prescription.status == status)
    return q.order_by(models.Prescription.issued_at.desc()).all()


@router.post("", response_model=schemas.PrescriptionOut, status_code=201)
def create_rx(payload: schemas.PrescriptionCreate, db: Session = Depends(get_db)):
    rx = models.Prescription(
        patient_id=payload.patient_id,
        doctor_id=payload.doctor_id,
        notes=payload.notes,
    )
    rx.items = [
        models.PrescriptionItem(
            pharmacy_item_id=i.pharmacy_item_id,
            dose=i.dose,
            frequency=i.frequency,
            duration_days=i.duration_days,
        ) for i in payload.items
    ]
    db.add(rx); db.flush()
    db.add(models.Event(category="clinical", title="Prescription Issued",
                        body=f"Rx #{rx.id} for patient {rx.patient_id}"))
    db.commit(); db.refresh(rx)
    return rx


@router.post("/{rx_id}/dispense", response_model=schemas.PrescriptionOut)
def dispense(rx_id: int, db: Session = Depends(get_db)):
    rx = db.get(models.Prescription, rx_id)
    if not rx:
        raise HTTPException(404, "Prescription not found")
    if rx.status == "dispensed":
        raise HTTPException(409, "Already dispensed")
    for it in rx.items:
        med = db.get(models.PharmacyItem, it.pharmacy_item_id)
        if med and med.on_hand > 0:
            med.on_hand = max(0, med.on_hand - it.duration_days)
    rx.status = "dispensed"
    db.add(models.Event(category="clinical", title="Prescription Dispensed",
                        body=f"Rx #{rx.id} dispensed"))
    db.commit(); db.refresh(rx)
    return rx
