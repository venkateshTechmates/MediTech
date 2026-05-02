from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from .. import models, schemas
from ..audit import log_audit
from ..auth import get_current_user, hash_password, require_roles, verify_password
from ..database import get_db

router = APIRouter(prefix="/api", tags=["settings"])


# --- Profile / password ---

@router.post("/auth/change-password", status_code=204)
def change_password(
    body: schemas.PasswordChange,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    if not verify_password(body.current_password, user.password_hash):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Current password is incorrect")
    user.password_hash = hash_password(body.new_password)
    log_audit(db, action="update", resource_type="user", resource_id=user.id,
              actor=user, detail={"field": "password"})
    db.commit()


# --- Tenant management ---

@router.get("/tenants/me", response_model=schemas.TenantOut)
def my_tenant(
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    return db.get(models.Tenant, user.tenant_id)


@router.patch("/tenants/me", response_model=schemas.TenantOut)
def update_my_tenant(
    body: schemas.TenantUpdate,
    db: Session = Depends(get_db),
    user: models.User = Depends(require_roles("admin")),
):
    t = db.get(models.Tenant, user.tenant_id)
    before = t.name
    t.name = body.name.strip()
    log_audit(db, action="update", resource_type="tenant", resource_id=t.id,
              actor=user, detail={"name": {"before": before, "after": t.name}})
    db.commit()
    db.refresh(t)
    return t


# --- User management (admin-only, scoped to current tenant) ---

@router.get("/users", response_model=list[schemas.UserOut])
def list_users(
    db: Session = Depends(get_db),
    user: models.User = Depends(require_roles("admin")),
):
    return (
        db.query(models.User)
        .filter(models.User.tenant_id == user.tenant_id)
        .order_by(models.User.id)
        .all()
    )


@router.patch("/users/{user_id}", response_model=schemas.UserOut)
def update_user_role(
    user_id: int,
    body: schemas.UserRoleUpdate,
    db: Session = Depends(get_db),
    user: models.User = Depends(require_roles("admin")),
):
    target = db.get(models.User, user_id)
    if not target or target.tenant_id != user.tenant_id:
        raise HTTPException(404, "User not found")
    before = target.role
    target.role = body.role
    log_audit(db, action="update", resource_type="user", resource_id=target.id,
              actor=user, detail={"role": {"before": before, "after": body.role}})
    db.commit()
    db.refresh(target)
    return target


@router.delete("/users/{user_id}", status_code=204)
def delete_user(
    user_id: int,
    db: Session = Depends(get_db),
    user: models.User = Depends(require_roles("admin")),
):
    target = db.get(models.User, user_id)
    if not target or target.tenant_id != user.tenant_id:
        raise HTTPException(404, "User not found")
    if target.id == user.id:
        raise HTTPException(400, "Cannot delete your own account")
    log_audit(db, action="delete", resource_type="user", resource_id=target.id,
              actor=user, detail={"email": target.email, "role": target.role})
    db.delete(target)
    db.commit()
