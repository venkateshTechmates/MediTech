from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from .. import models, schemas
from ..database import get_db

router = APIRouter(prefix="/api/lab", tags=["lab"])


@router.get("/orders", response_model=list[schemas.LabOrderOut])
def list_orders(status: str | None = None, panel: str | None = None,
                patient_id: int | None = None, db: Session = Depends(get_db)):
    q = db.query(models.LabOrder)
    if status:
        q = q.filter(models.LabOrder.status == status)
    if panel:
        q = q.filter(models.LabOrder.panel == panel)
    if patient_id:
        q = q.filter(models.LabOrder.patient_id == patient_id)
    return q.order_by(models.LabOrder.ordered_at.desc()).limit(200).all()


@router.post("/orders", response_model=schemas.LabOrderOut, status_code=201)
def create_order(payload: schemas.LabOrderCreate, db: Session = Depends(get_db)):
    o = models.LabOrder(**payload.model_dump())
    db.add(o); db.flush()
    db.add(models.Event(category="diagnostics", title="Lab Order Created",
                        body=f"{o.test_name} ({o.priority}) ordered"))
    db.commit(); db.refresh(o)
    return o


@router.post("/orders/{order_id}/collect", response_model=schemas.LabOrderOut)
def collect(order_id: int, db: Session = Depends(get_db)):
    o = db.get(models.LabOrder, order_id)
    if not o:
        raise HTTPException(404, "Order not found")
    o.status = "collected"
    db.commit(); db.refresh(o)
    return o


@router.post("/orders/{order_id}/result", response_model=schemas.LabOrderOut)
def result(order_id: int, payload: schemas.LabOrderResult, db: Session = Depends(get_db)):
    o = db.get(models.LabOrder, order_id)
    if not o:
        raise HTTPException(404, "Order not found")
    o.status = "resulted"
    o.result_summary = payload.result_summary
    o.flagged = payload.flagged
    o.resulted_at = datetime.utcnow()
    db.add(models.Event(category="diagnostics", title="Lab Result Released",
                        body=f"{o.test_name} resulted"))
    db.commit(); db.refresh(o)
    return o
