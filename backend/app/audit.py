"""Append-only audit logger with hash chain (v2 §5)."""
import hashlib
import json
from datetime import datetime
from typing import Any, Optional

from sqlalchemy.orm import Session

from . import models


def _row_hash(prev_hash: str, row: dict) -> str:
    payload = (prev_hash or "") + json.dumps(row, sort_keys=True, default=str)
    return hashlib.sha256(payload.encode()).hexdigest()


def log_audit(
    db: Session,
    *,
    action: str,
    resource_type: str,
    resource_id: Any = None,
    actor: Optional[models.User] = None,
    tenant_id: Optional[int] = None,
    patient_id: Optional[int] = None,
    reason: Optional[str] = None,
    detail: Optional[dict] = None,
    request_id: Optional[str] = None,
    actor_ip: Optional[str] = None,
    break_glass: bool = False,
) -> models.AuditLog:
    """Insert an audit row. Caller is responsible for db.commit() (or the surrounding tx)."""
    last = db.query(models.AuditLog).order_by(models.AuditLog.id.desc()).first()
    prev_hash = last.hash if last else ""

    ts = datetime.utcnow()
    eff_tenant_id = tenant_id or (actor.tenant_id if actor else None)
    eff_resource_id = str(resource_id) if resource_id is not None else None

    row_for_hash = {
        "ts": ts.isoformat(),
        "tenant_id": eff_tenant_id,
        "actor_user_id": actor.id if actor else None,
        "actor_role": actor.role if actor else None,
        "action": action,
        "resource_type": resource_type,
        "resource_id": eff_resource_id,
        "patient_id": patient_id,
        "reason": reason,
        "detail": detail,
        "break_glass": break_glass,
    }
    row = models.AuditLog(
        ts=ts,
        tenant_id=eff_tenant_id,
        actor_user_id=actor.id if actor else None,
        actor_role=actor.role if actor else None,
        actor_ip=actor_ip,
        action=action,
        resource_type=resource_type,
        resource_id=eff_resource_id,
        patient_id=patient_id,
        reason=reason,
        detail=detail,
        request_id=request_id,
        break_glass=break_glass,
        prev_hash=prev_hash,
        hash=_row_hash(prev_hash, row_for_hash),
    )
    db.add(row)
    db.flush()
    return row


def verify_chain(db: Session, limit: int = 1000) -> tuple[bool, Optional[int]]:
    """Walk the chain from oldest forward; return (ok, broken_id_or_none)."""
    rows = db.query(models.AuditLog).order_by(models.AuditLog.id.asc()).limit(limit).all()
    prev_hash = ""
    for r in rows:
        expected = _row_hash(prev_hash, {
            "ts": r.ts.isoformat() if r.ts else "",
            "tenant_id": r.tenant_id,
            "actor_user_id": r.actor_user_id,
            "actor_role": r.actor_role,
            "action": r.action,
            "resource_type": r.resource_type,
            "resource_id": r.resource_id,
            "patient_id": r.patient_id,
            "reason": r.reason,
            "detail": r.detail,
            "break_glass": r.break_glass,
        })
        if r.hash != expected or (r.prev_hash or "") != prev_hash:
            return False, r.id
        prev_hash = r.hash
    return True, None
