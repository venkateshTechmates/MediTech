from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import or_
from sqlalchemy.orm import Session

from .. import models, schemas
from ..auth import get_current_user
from ..database import get_db

router = APIRouter(prefix="/api/notifications", tags=["notifications"])


def _mine(db: Session, user: models.User):
    return (
        db.query(models.Notification)
        .filter(
            models.Notification.tenant_id == user.tenant_id,
            or_(
                models.Notification.recipient_user_id == user.id,
                models.Notification.recipient_user_id.is_(None) & models.Notification.recipient_role.is_(None),
                models.Notification.recipient_role == user.role,
            ),
        )
    )


@router.get("", response_model=list[schemas.NotificationOut])
def list_mine(
    unread_only: bool = False,
    limit: int = 50,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    q = _mine(db, user)
    if unread_only:
        q = q.filter(models.Notification.read_at.is_(None))
    return q.order_by(models.Notification.id.desc()).limit(min(limit, 200)).all()


@router.get("/unread-count")
def unread_count(
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    n = _mine(db, user).filter(models.Notification.read_at.is_(None)).count()
    return {"count": n}


@router.post("/{nid}/read", response_model=schemas.NotificationOut)
def mark_read(
    nid: int,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    n = _mine(db, user).filter(models.Notification.id == nid).first()
    if not n:
        raise HTTPException(404, "Notification not found")
    if n.read_at is None:
        n.read_at = datetime.utcnow()
        db.commit()
        db.refresh(n)
    return n


@router.post("/{nid}/ack", response_model=schemas.NotificationOut)
def ack(
    nid: int,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    n = _mine(db, user).filter(models.Notification.id == nid).first()
    if not n:
        raise HTTPException(404, "Notification not found")
    n.acked_at = datetime.utcnow()
    if n.read_at is None:
        n.read_at = n.acked_at
    db.commit()
    db.refresh(n)
    return n


@router.post("/read-all")
def read_all(
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    ids = [n.id for n in _mine(db, user).filter(models.Notification.read_at.is_(None)).all()]
    if ids:
        db.query(models.Notification).filter(models.Notification.id.in_(ids)).update(
            {models.Notification.read_at: datetime.utcnow()}, synchronize_session=False,
        )
        db.commit()
    return {"marked": len(ids)}
