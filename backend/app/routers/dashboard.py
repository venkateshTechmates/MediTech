from datetime import datetime, timedelta
from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from .. import models, schemas
from ..auth import get_current_user
from ..database import get_db

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


@router.get("/summary", response_model=schemas.DashboardSummary)
def summary(
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    tid = user.tenant_id
    # Beds
    total_beds = 200
    active_inpatients = (
        db.query(models.Patient)
        .filter(models.Patient.tenant_id == tid, models.Patient.status == "active")
        .count()
    )
    occupancy_pct = round(active_inpatients / total_beds * 100)

    # OT utilization
    ots = db.query(models.OperatingTheatre).all()
    occupied = sum(1 for o in ots if o.status == "occupied")
    total_ot = max(len(ots), 1)
    ot_util = round(occupied / total_ot * 100)

    # Revenue today
    today = datetime.utcnow().date()
    revenue_today = (
        db.query(func.coalesce(func.sum(models.Invoice.total), 0.0))
        .filter(models.Invoice.tenant_id == tid, func.date(models.Invoice.issued_at) == today)
        .scalar()
    )

    kpis = [
        schemas.KpiTile(
            label="OT Utilization", value=f"{ot_util}%",
            delta="4% from yesterday", progress=ot_util / 100,
        ),
        schemas.KpiTile(
            label="Bed Occupancy", value=f"{occupancy_pct}%",
            delta=f"{active_inpatients} of {total_beds} units occupied",
            progress=occupancy_pct / 100,
        ),
        schemas.KpiTile(
            label="Revenue Today", value=f"${revenue_today:,.0f}",
            delta="Daily projection on track",
        ),
    ]

    ot_cards = [
        schemas.OtCard(
            code=o.code,
            status=o.status,
            doctor=o.current_doctor.full_name if o.current_doctor else None,
            procedure=o.current_procedure,
            est_minutes_remaining=o.est_minutes_remaining,
            last_service_at=o.last_service_at,
        )
        for o in ots
    ]

    activity = (
        db.query(models.Event)
        .order_by(models.Event.ts.desc())
        .limit(10)
        .all()
    )

    # Insights — last 12 days revenue trend
    trend = []
    for d_back in range(11, -1, -1):
        day = today - timedelta(days=d_back)
        v = (
            db.query(func.coalesce(func.sum(models.Invoice.total), 0.0))
            .filter(models.Invoice.tenant_id == tid, func.date(models.Invoice.issued_at) == day)
            .scalar()
        )
        trend.append({"day": day.isoformat(), "revenue": float(v)})

    return schemas.DashboardSummary(
        kpis=kpis,
        operating_theatres=ot_cards,
        activity=activity,
        insights={
            "avg_er_wait_minutes": 14,
            "active_staff": 42,
            "revenue_trend": trend,
        },
    )
