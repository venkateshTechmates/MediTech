from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from .. import models, schemas
from ..database import get_db

router = APIRouter(prefix="/api/ehr", tags=["ehr"])


@router.get("/patients/{pid}/notes", response_model=list[schemas.ClinicalNoteOut])
def list_notes(pid: int, db: Session = Depends(get_db)):
    return (
        db.query(models.ClinicalNote)
        .filter(models.ClinicalNote.patient_id == pid)
        .order_by(models.ClinicalNote.ts.desc())
        .all()
    )


@router.post("/notes", response_model=schemas.ClinicalNoteOut, status_code=201)
def add_note(payload: schemas.ClinicalNoteCreate, db: Session = Depends(get_db)):
    n = models.ClinicalNote(**payload.model_dump())
    db.add(n); db.commit(); db.refresh(n)
    return n


@router.get("/patients/{pid}/vitals", response_model=list[schemas.VitalOut])
def list_vitals(pid: int, db: Session = Depends(get_db)):
    return (
        db.query(models.Vital)
        .filter(models.Vital.patient_id == pid)
        .order_by(models.Vital.ts.desc())
        .limit(48).all()
    )


@router.post("/vitals", response_model=schemas.VitalOut, status_code=201)
def add_vital(payload: schemas.VitalIn, db: Session = Depends(get_db)):
    v = models.Vital(**payload.model_dump())
    db.add(v); db.commit(); db.refresh(v)
    return v
