from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from .. import models, schemas
from ..database import get_db

router = APIRouter(prefix="/api/pharmacy", tags=["pharmacy"])


@router.get("/items", response_model=list[schemas.PharmacyItemOut])
def list_items(q: str | None = None, low_stock: bool = False, db: Session = Depends(get_db)):
    query = db.query(models.PharmacyItem)
    if q:
        like = f"%{q}%"
        query = query.filter(models.PharmacyItem.name.ilike(like))
    if low_stock:
        query = query.filter(models.PharmacyItem.on_hand <= models.PharmacyItem.reorder_level)
    return query.order_by(models.PharmacyItem.name).all()


@router.post("/items/{item_id}/adjust", response_model=schemas.PharmacyItemOut)
def adjust(item_id: int, payload: schemas.PharmacyAdjust, db: Session = Depends(get_db)):
    it = db.get(models.PharmacyItem, item_id)
    if not it:
        raise HTTPException(404, "Item not found")
    new_qty = it.on_hand + payload.delta
    if new_qty < 0:
        raise HTTPException(400, "Insufficient stock")
    it.on_hand = new_qty
    db.commit(); db.refresh(it)
    return it
