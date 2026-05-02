"""Notification helpers (v2 §6). Persists to DB + publishes via realtime hub."""
from typing import Optional

from sqlalchemy.orm import Session

from . import models
from .realtime import hub


def notify(
    db: Session,
    *,
    tenant_id: int,
    severity: str,
    kind: str,
    title: str,
    body: Optional[str] = None,
    link: Optional[str] = None,
    patient_id: Optional[int] = None,
    recipient_user_id: Optional[int] = None,
    recipient_role: Optional[str] = None,
) -> models.Notification:
    n = models.Notification(
        tenant_id=tenant_id,
        severity=severity,
        kind=kind,
        title=title,
        body=body,
        link=link,
        patient_id=patient_id,
        recipient_user_id=recipient_user_id,
        recipient_role=recipient_role,
    )
    db.add(n)
    db.flush()
    hub.publish(tenant_id, f"meditech.notification.{severity}.v1", {
        "id": n.id, "severity": severity, "kind": kind, "title": title,
        "body": body, "link": link, "patient_id": patient_id,
        "recipient_role": recipient_role,
    })
    return n
