"""Workflow state machine for patient encounters (v3 PRD §3.1, §14.2 #1).

Single canonical phase per patient. Transitions:
  - write an audit_logs row (so the timeline picks it up automatically),
  - publish a realtime event to the tenant channel,
  - fire a notification routed to the right role.
"""
from datetime import datetime
from typing import Optional

from sqlalchemy.orm import Session

from . import models
from .audit import log_audit
from .notify import notify
from .realtime import hub

# Allowed transitions — any → any is allowed for the demo so admins can rewind,
# but the canonical happy paths are documented here for the workflow tab.
PHASES = (
    "OUTPATIENT",
    "ARRIVED",
    "TRIAGED",
    "ROOMED",
    "IN_TREATMENT",
    "DISPOSITION_PENDING",
    "ADMIT_PENDING",
    "ADMITTED",
    "DISCHARGE_PENDING",
    "DISCHARGED",
    "TRANSFERRED_OUT",
    "LWOT",
)

PHASE_TONE = {
    "OUTPATIENT":         "slate",
    "ARRIVED":            "blue",
    "TRIAGED":            "amber",
    "ROOMED":             "teal",
    "IN_TREATMENT":       "teal",
    "DISPOSITION_PENDING": "amber",
    "ADMIT_PENDING":      "amber",
    "ADMITTED":           "emerald",
    "DISCHARGE_PENDING":  "amber",
    "DISCHARGED":         "slate",
    "TRANSFERRED_OUT":    "slate",
    "LWOT":               "rose",
}


def _route_role(phase: str) -> Optional[str]:
    return {
        "TRIAGED":            "ed_physician",
        "ROOMED":             "ed_physician",
        "IN_TREATMENT":       "nurse",
        "DISPOSITION_PENDING": "charge_nurse",
        "ADMIT_PENDING":      "charge_nurse",
        "ADMITTED":           "nurse",
        "DISCHARGE_PENDING":  "evs_staff",
        "DISCHARGED":         "billing",
        "LWOT":               "charge_nurse",
    }.get(phase)


def transition(
    db: Session,
    patient: models.Patient,
    new_phase: str,
    *,
    actor: Optional[models.User] = None,
    reason: Optional[str] = None,
) -> models.Patient:
    if new_phase not in PHASES:
        raise ValueError(f"Unknown workflow phase: {new_phase}")
    old_phase = patient.workflow_phase
    if old_phase == new_phase:
        return patient
    patient.workflow_phase = new_phase
    patient.phase_changed_at = datetime.utcnow()

    log_audit(
        db, action="update", resource_type="patient_workflow",
        resource_id=patient.id, actor=actor, patient_id=patient.id,
        reason=reason,
        detail={"from": old_phase, "to": new_phase, "ward": patient.ward, "room": patient.room},
    )

    # Routed notification — role-dependent on the new phase.
    role = _route_role(new_phase)
    if role:
        notify(
            db, tenant_id=patient.tenant_id,
            severity="medium" if new_phase in ("ADMIT_PENDING", "DISPOSITION_PENDING", "DISCHARGE_PENDING") else "low",
            kind="workflow",
            title=f"Patient now {new_phase.replace('_', ' ').title()}",
            body=f"{patient.first_name} {patient.last_name} ({patient.mrn})",
            link=f"/patients/{patient.id}",
            patient_id=patient.id,
            recipient_role=role,
        )

    hub.publish(patient.tenant_id, "meditech.patient.workflow.changed.v1", {
        "patient_id": patient.id,
        "mrn": patient.mrn,
        "from": old_phase,
        "to": new_phase,
        "ward": patient.ward,
        "room": patient.room,
    })
    return patient
