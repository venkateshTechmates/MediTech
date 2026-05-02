from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import or_, and_
from sqlalchemy.orm import Session

from .. import models, schemas
from ..database import get_db

router = APIRouter(prefix="/api/messages", tags=["messages"])


@router.get("", response_model=list[schemas.MessageOut])
def list_messages(user_id: int | None = None, peer_id: int | None = None, db: Session = Depends(get_db)):
    q = db.query(models.Message)
    if user_id and peer_id:
        q = q.filter(or_(
            and_(models.Message.sender_id == user_id, models.Message.recipient_id == peer_id),
            and_(models.Message.sender_id == peer_id, models.Message.recipient_id == user_id),
        ))
    elif user_id:
        q = q.filter(or_(
            models.Message.sender_id == user_id,
            models.Message.recipient_id == user_id,
        ))
    return q.order_by(models.Message.ts.asc()).all()


@router.post("", response_model=schemas.MessageOut, status_code=201)
def send_message(payload: schemas.MessageCreate, db: Session = Depends(get_db)):
    m = models.Message(**payload.model_dump())
    db.add(m); db.commit(); db.refresh(m)
    return m


@router.post("/{mid}/read", response_model=schemas.MessageOut)
def mark_read(mid: int, db: Session = Depends(get_db)):
    m = db.get(models.Message, mid)
    if not m:
        raise HTTPException(404, "Message not found")
    m.read = True
    db.commit(); db.refresh(m)
    return m
