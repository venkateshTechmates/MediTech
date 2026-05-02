"""Routers for blood bank, transport, staff, claims, assets, surgeries, training, referrals."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from .. import models, schemas
from ..database import get_db

router = APIRouter(prefix="/api", tags=["misc"])


# ---- Blood bank ----
@router.get("/blood-units", response_model=list[schemas.BloodUnitOut])
def list_blood(blood_type: str | None = None, status: str | None = None, db: Session = Depends(get_db)):
    q = db.query(models.BloodUnit)
    if blood_type: q = q.filter(models.BloodUnit.blood_type == blood_type)
    if status: q = q.filter(models.BloodUnit.status == status)
    return q.order_by(models.BloodUnit.expires_at).all()


# ---- Transport ----
@router.get("/transport", response_model=list[schemas.TransportOut])
def list_transport(status: str | None = None, db: Session = Depends(get_db)):
    q = db.query(models.TransportRequest)
    if status: q = q.filter(models.TransportRequest.status == status)
    return q.order_by(models.TransportRequest.requested_at.desc()).all()


@router.post("/transport", response_model=schemas.TransportOut, status_code=201)
def create_transport(payload: schemas.TransportCreate, db: Session = Depends(get_db)):
    t = models.TransportRequest(**payload.model_dump())
    db.add(t); db.commit(); db.refresh(t); return t


@router.patch("/transport/{tid}", response_model=schemas.TransportOut)
def update_transport(tid: int, payload: schemas.TransportPatch, db: Session = Depends(get_db)):
    t = db.get(models.TransportRequest, tid)
    if not t: raise HTTPException(404, "Not found")
    t.status = payload.status
    if payload.crew is not None: t.crew = payload.crew
    db.commit(); db.refresh(t); return t


# ---- Staff ----
@router.get("/staff", response_model=list[schemas.StaffOut])
def list_staff(department: str | None = None, on_duty: bool | None = None, db: Session = Depends(get_db)):
    q = db.query(models.StaffMember)
    if department: q = q.filter(models.StaffMember.department == department)
    if on_duty is not None: q = q.filter(models.StaffMember.on_duty == on_duty)
    return q.order_by(models.StaffMember.full_name).all()


# ---- Insurance Claims ----
@router.get("/claims", response_model=list[schemas.ClaimOut])
def list_claims(status: str | None = None, db: Session = Depends(get_db)):
    q = db.query(models.InsuranceClaim)
    if status: q = q.filter(models.InsuranceClaim.status == status)
    return q.order_by(models.InsuranceClaim.submitted_at.desc()).all()


@router.post("/claims", response_model=schemas.ClaimOut, status_code=201)
def create_claim(payload: schemas.ClaimCreate, db: Session = Depends(get_db)):
    c = models.InsuranceClaim(**payload.model_dump())
    db.add(c); db.commit(); db.refresh(c); return c


@router.patch("/claims/{cid}", response_model=schemas.ClaimOut)
def update_claim(cid: int, payload: schemas.ClaimStatusPatch, db: Session = Depends(get_db)):
    c = db.get(models.InsuranceClaim, cid)
    if not c: raise HTTPException(404, "Not found")
    c.status = payload.status
    if payload.notes is not None: c.notes = payload.notes
    db.commit(); db.refresh(c); return c


# ---- Assets ----
@router.get("/assets", response_model=list[schemas.AssetOut])
def list_assets(category: str | None = None, db: Session = Depends(get_db)):
    q = db.query(models.Asset)
    if category: q = q.filter(models.Asset.category == category)
    return q.order_by(models.Asset.tag).all()


# ---- Surgeries ----
@router.get("/surgeries", response_model=list[schemas.SurgeryOut])
def list_surgeries(status: str | None = None, db: Session = Depends(get_db)):
    q = db.query(models.Surgery)
    if status: q = q.filter(models.Surgery.status == status)
    return q.order_by(models.Surgery.scheduled_at.asc()).all()


@router.post("/surgeries", response_model=schemas.SurgeryOut, status_code=201)
def create_surgery(payload: schemas.SurgeryCreate, db: Session = Depends(get_db)):
    s = models.Surgery(**payload.model_dump())
    db.add(s); db.commit(); db.refresh(s); return s


# ---- Training ----
@router.get("/training/courses", response_model=list[schemas.TrainingCourseOut])
def list_courses(db: Session = Depends(get_db)):
    return db.query(models.TrainingCourse).order_by(models.TrainingCourse.title).all()


@router.get("/training/completions", response_model=list[schemas.CourseCompletionOut])
def list_completions(course_id: int | None = None, db: Session = Depends(get_db)):
    q = db.query(models.CourseCompletion)
    if course_id: q = q.filter(models.CourseCompletion.course_id == course_id)
    return q.order_by(models.CourseCompletion.completed_at.desc()).all()


# ---- Referrals ----
@router.get("/referrals", response_model=list[schemas.ReferralOut])
def list_referrals(status: str | None = None, db: Session = Depends(get_db)):
    q = db.query(models.Referral)
    if status: q = q.filter(models.Referral.status == status)
    return q.order_by(models.Referral.created_at.desc()).all()


@router.post("/referrals", response_model=schemas.ReferralOut, status_code=201)
def create_referral(payload: schemas.ReferralCreate, db: Session = Depends(get_db)):
    r = models.Referral(**payload.model_dump())
    db.add(r); db.commit(); db.refresh(r); return r
