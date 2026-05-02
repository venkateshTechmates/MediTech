from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from .. import models, schemas
from ..auth import get_current_user
from ..database import get_db

router = APIRouter(prefix="/api", tags=["billing"])


def _next_invoice_number(db: Session) -> str:
    last = db.query(models.Invoice).order_by(models.Invoice.id.desc()).first()
    n = (last.id + 1) if last else 1
    return f"INV-{9000 + n}"


@router.get("/invoices", response_model=list[schemas.InvoiceListOut])
def list_invoices(
    status: str | None = None,
    patient_id: int | None = None,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    q = db.query(models.Invoice).filter(models.Invoice.tenant_id == user.tenant_id)
    if status:
        q = q.filter(models.Invoice.status == status)
    if patient_id:
        q = q.filter(models.Invoice.patient_id == patient_id)
    return q.order_by(models.Invoice.issued_at.desc()).limit(200).all()


@router.post("/invoices", response_model=schemas.InvoiceDetailOut, status_code=201)
def create_invoice(
    payload: schemas.InvoiceCreate,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    p = db.get(models.Patient, payload.patient_id)
    if not p or p.tenant_id != user.tenant_id:
        raise HTTPException(404, "Patient not found")
    if not payload.items:
        raise HTTPException(400, "At least one line item is required")

    subtotal = round(sum(i.quantity * i.unit_price for i in payload.items), 2)
    tax = round(subtotal * payload.tax_rate, 2)
    total = round(subtotal + tax, 2)

    inv = models.Invoice(
        tenant_id=user.tenant_id,
        number=_next_invoice_number(db),
        patient_id=payload.patient_id,
        status="issued",
        subtotal=subtotal,
        tax=tax,
        total=total,
    )
    inv.items = [
        models.InvoiceItem(
            description=i.description,
            quantity=i.quantity,
            unit_price=i.unit_price,
            line_total=round(i.quantity * i.unit_price, 2),
        )
        for i in payload.items
    ]
    db.add(inv)
    db.flush()
    db.add(models.Event(
        category="finance",
        title="Invoice Issued",
        body=f"Invoice {inv.number} issued (${inv.total:,.2f}).",
    ))
    db.commit()
    db.refresh(inv)
    return inv


@router.get("/invoices/{invoice_id}", response_model=schemas.InvoiceDetailOut)
def get_invoice(
    invoice_id: int,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    inv = db.get(models.Invoice, invoice_id)
    if not inv or inv.tenant_id != user.tenant_id:
        raise HTTPException(404, "Invoice not found")
    return inv


@router.post("/invoices/{invoice_id}/pay", response_model=schemas.InvoiceDetailOut)
def pay_invoice(
    invoice_id: int,
    payload: schemas.InvoicePay,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    inv = db.get(models.Invoice, invoice_id)
    if not inv or inv.tenant_id != user.tenant_id:
        raise HTTPException(404, "Invoice not found")
    if inv.status == "paid":
        raise HTTPException(409, "Invoice already paid")
    inv.status = "paid"
    inv.payment_method = payload.payment_method
    inv.paid_at = datetime.utcnow()
    db.add(models.Event(
        category="finance",
        title="Invoice Paid",
        body=f"Invoice {inv.number} paid via {payload.payment_method}.",
    ))
    db.commit()
    db.refresh(inv)
    return inv


@router.get("/billing/summary", response_model=schemas.BillingSummary)
def billing_summary(
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    tid = user.tenant_id
    today = datetime.utcnow().date()
    revenue_today = db.query(func.coalesce(func.sum(models.Invoice.total), 0.0)) \
        .filter(models.Invoice.tenant_id == tid, func.date(models.Invoice.issued_at) == today).scalar()
    pending = db.query(func.coalesce(func.sum(models.Invoice.total), 0.0)) \
        .filter(models.Invoice.tenant_id == tid, models.Invoice.status == "issued").scalar()
    total_collected = db.query(func.coalesce(func.sum(models.Invoice.total), 0.0)) \
        .filter(models.Invoice.tenant_id == tid, models.Invoice.status == "paid").scalar()
    open_claims = db.query(models.Invoice).filter(
        models.Invoice.tenant_id == tid,
        models.Invoice.status == "issued",
        models.Invoice.payment_method.is_(None),
    ).count()

    # last 6 months revenue
    revenue_by_month = []
    cur = datetime.utcnow().replace(day=1)
    months = []
    for _ in range(6):
        months.append(cur)
        # walk back one month
        if cur.month == 1:
            cur = cur.replace(year=cur.year - 1, month=12)
        else:
            cur = cur.replace(month=cur.month - 1)
    for m in reversed(months):
        next_m = m.replace(
            month=(m.month % 12) + 1,
            year=m.year + (1 if m.month == 12 else 0),
        )
        rev = db.query(func.coalesce(func.sum(models.Invoice.total), 0.0)) \
            .filter(models.Invoice.tenant_id == tid,
                    models.Invoice.issued_at >= m,
                    models.Invoice.issued_at < next_m).scalar()
        revenue_by_month.append({
            "month": m.strftime("%b"),
            "revenue": float(rev),
            "expenses": float(rev) * 0.62,  # placeholder until real expense feed
        })

    methods_rows = db.query(
        models.Invoice.payment_method,
        func.count(models.Invoice.id),
    ).filter(
        models.Invoice.tenant_id == tid, models.Invoice.status == "paid",
    ).group_by(models.Invoice.payment_method).all()
    total_paid = sum(c for _, c in methods_rows) or 1
    payment_methods = [
        {"method": (m or "other").title(), "percent": round(c / total_paid * 100)}
        for m, c in methods_rows
    ]

    return schemas.BillingSummary(
        revenue_today=float(revenue_today),
        pending_payments=float(pending),
        total_collected=float(total_collected),
        open_claims=open_claims,
        revenue_by_month=revenue_by_month,
        payment_methods=payment_methods,
    )
