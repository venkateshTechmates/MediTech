from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from .. import models, schemas
from ..audit import log_audit
from ..auth import get_current_user, hash_password, make_token, verify_password
from ..database import get_db
from ..notify import notify

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.get("/tenants", response_model=list[schemas.TenantOut])
def list_tenants(db: Session = Depends(get_db)):
    """Public — used by Login/Register pages to render tenant choices."""
    return db.query(models.Tenant).order_by(models.Tenant.id).all()


@router.post("/register", response_model=schemas.LoginResponse, status_code=201)
def register(body: schemas.UserRegister, db: Session = Depends(get_db)):
    email = body.email.strip().lower()
    tenant = db.query(models.Tenant).filter(models.Tenant.slug == body.tenant_slug).first()
    if not tenant:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Unknown tenant")
    if db.query(models.User).filter(models.User.email == email).first():
        raise HTTPException(status.HTTP_409_CONFLICT, "Email already registered")
    user = models.User(
        tenant_id=tenant.id,
        email=email,
        password_hash=hash_password(body.password),
        full_name=body.full_name.strip(),
        role=body.role,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return {"token": make_token(user.id, user.role, user.tenant_id), "user": user}


@router.post("/login", response_model=schemas.LoginResponse)
def login(body: schemas.UserLogin, db: Session = Depends(get_db)):
    email = body.email.strip().lower()
    user = db.query(models.User).filter(models.User.email == email).first()
    if not user or not verify_password(body.password, user.password_hash):
        # Audit failed attempt (no actor — log with email in detail)
        log_audit(db, action="login", resource_type="user",
                  detail={"email": email, "result": "failed"})
        db.commit()
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid email or password")
    log_audit(db, action="login", resource_type="user", resource_id=user.id, actor=user,
              detail={"result": "success"})
    db.commit()
    return {"token": make_token(user.id, user.role, user.tenant_id), "user": user}


@router.get("/me", response_model=schemas.UserOut)
def me(user: models.User = Depends(get_current_user)):
    return user


@router.post("/break-glass", status_code=201)
def break_glass(
    body: schemas.BreakGlassRequest,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    """Emergency PHI access outside normal scope (v2 §4.2)."""
    p = db.get(models.Patient, body.patient_id)
    if not p or p.tenant_id != user.tenant_id:
        raise HTTPException(404, "Patient not found")
    log_audit(db, action="break_glass", resource_type="patient", resource_id=body.patient_id,
              actor=user, patient_id=body.patient_id, reason=body.reason,
              detail={"category": body.category}, break_glass=True)
    notify(db, tenant_id=user.tenant_id, severity="high", kind="alert",
           title="Break-glass access invoked",
           body=f"{user.full_name} ({user.role}) accessed patient #{body.patient_id}: {body.category} — {body.reason[:80]}",
           link=f"/patients/{body.patient_id}",
           patient_id=body.patient_id,
           recipient_role="compliance_officer")
    db.commit()
    return {"granted": True, "ttl_minutes": 60, "patient_id": body.patient_id}


# --- EMPI / patient match (v2 §15.1) ---

class _EmpiMatchBody(BaseModel):
    last_name: str
    first_name: str | None = None
    dob: str | None = None  # ISO date


@router.post("/empi/match", deprecated=False, tags=["empi"])
def empi_match(
    body: _EmpiMatchBody,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    """Deterministic exact + fuzzy substring patient match within tenant.

    Production would add Fellegi-Sunter probabilistic scoring on the full
    identifier vector; this is a lightweight stand-in suitable for the demo.
    """
    last = body.last_name.strip().lower()
    first = (body.first_name or "").strip().lower()
    q = db.query(models.Patient).filter(models.Patient.tenant_id == user.tenant_id)
    candidates = q.all()
    out = []
    for p in candidates:
        score = 0.0
        if p.last_name.lower() == last: score += 0.5
        elif last in p.last_name.lower(): score += 0.25
        if first:
            if p.first_name.lower() == first: score += 0.3
            elif first and (first in p.first_name.lower() or p.first_name.lower().startswith(first)):
                score += 0.15
        if body.dob and p.dob and str(p.dob) == body.dob: score += 0.2
        if score >= 0.3:
            out.append({
                "id": p.id, "mrn": p.mrn, "name": f"{p.first_name} {p.last_name}",
                "dob": str(p.dob) if p.dob else None, "score": round(score, 2),
            })
    out.sort(key=lambda r: r["score"], reverse=True)
    return {"matches": out[:10]}
