from datetime import datetime, date
from sqlalchemy import (
    Integer, String, Date, DateTime, ForeignKey, Float, Text, JSON, Boolean, func
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from .database import Base


class Tenant(Base):
    __tablename__ = "tenants"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    slug: Mapped[str] = mapped_column(String(40), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(120))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    tenant_id: Mapped[int] = mapped_column(ForeignKey("tenants.id"), index=True)
    email: Mapped[str] = mapped_column(String(120), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    full_name: Mapped[str] = mapped_column(String(120))
    role: Mapped[str] = mapped_column(String(40), index=True)  # admin | doctor | nurse | receptionist | pharmacist | lab_tech | billing
    created_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())

    tenant: Mapped[Tenant] = relationship(Tenant)


class Doctor(Base):
    __tablename__ = "doctors"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    tenant_id: Mapped[int] = mapped_column(ForeignKey("tenants.id"), index=True, default=1)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    specialty: Mapped[str] = mapped_column(String(80), nullable=False)
    email: Mapped[str] = mapped_column(String(120), nullable=False)


class Patient(Base):
    __tablename__ = "patients"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    tenant_id: Mapped[int] = mapped_column(ForeignKey("tenants.id"), index=True, default=1)
    mrn: Mapped[str] = mapped_column(String(16), unique=True, index=True)
    first_name: Mapped[str] = mapped_column(String(60))
    last_name: Mapped[str] = mapped_column(String(60))
    dob: Mapped[date] = mapped_column(Date)
    gender: Mapped[str] = mapped_column(String(16))
    status: Mapped[str] = mapped_column(String(20), default="active")  # active | discharged | outpatient
    # v3 §3.1 — workflow phase. ARRIVED → TRIAGED → ROOMED → IN_TREATMENT → DISPOSITION_PENDING
    #         → ADMIT_PENDING → ADMITTED → DISCHARGE_PENDING → DISCHARGED. OUTPATIENT for ambulatory.
    workflow_phase: Mapped[str] = mapped_column(String(30), default="ADMITTED", index=True)
    phase_changed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    ward: Mapped[str | None] = mapped_column(String(40), nullable=True)
    room: Mapped[str | None] = mapped_column(String(40), nullable=True)
    attending_id: Mapped[int | None] = mapped_column(ForeignKey("doctors.id"), nullable=True)
    admitted_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    discharged_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    attending: Mapped[Doctor | None] = relationship(Doctor)


class OperatingTheatre(Base):
    __tablename__ = "operating_theatres"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    code: Mapped[str] = mapped_column(String(8), unique=True)
    status: Mapped[str] = mapped_column(String(20))  # available | occupied | maintenance
    current_doctor_id: Mapped[int | None] = mapped_column(ForeignKey("doctors.id"), nullable=True)
    current_procedure: Mapped[str | None] = mapped_column(String(120), nullable=True)
    est_minutes_remaining: Mapped[int | None] = mapped_column(Integer, nullable=True)
    last_service_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    current_doctor: Mapped[Doctor | None] = relationship(Doctor)


class Appointment(Base):
    __tablename__ = "appointments"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    tenant_id: Mapped[int] = mapped_column(ForeignKey("tenants.id"), index=True, default=1)
    patient_id: Mapped[int] = mapped_column(ForeignKey("patients.id"))
    doctor_id: Mapped[int] = mapped_column(ForeignKey("doctors.id"))
    scheduled_at: Mapped[datetime] = mapped_column(DateTime)
    status: Mapped[str] = mapped_column(String(20), default="scheduled")  # scheduled | checked_in | completed | cancelled
    reason: Mapped[str] = mapped_column(String(160))
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    patient: Mapped[Patient] = relationship(Patient)
    doctor: Mapped[Doctor] = relationship(Doctor)


class Invoice(Base):
    __tablename__ = "invoices"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    tenant_id: Mapped[int] = mapped_column(ForeignKey("tenants.id"), index=True, default=1)
    number: Mapped[str] = mapped_column(String(20), unique=True, index=True)
    patient_id: Mapped[int] = mapped_column(ForeignKey("patients.id"))
    issued_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())
    status: Mapped[str] = mapped_column(String(20), default="issued")  # draft | issued | paid | void
    payment_method: Mapped[str | None] = mapped_column(String(20), nullable=True)  # cash | card | insurance | transfer
    subtotal: Mapped[float] = mapped_column(Float, default=0.0)
    tax: Mapped[float] = mapped_column(Float, default=0.0)
    total: Mapped[float] = mapped_column(Float, default=0.0)
    paid_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    patient: Mapped[Patient] = relationship(Patient)
    items: Mapped[list["InvoiceItem"]] = relationship(
        "InvoiceItem", back_populates="invoice", cascade="all, delete-orphan"
    )


class InvoiceItem(Base):
    __tablename__ = "invoice_items"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    invoice_id: Mapped[int] = mapped_column(ForeignKey("invoices.id"))
    description: Mapped[str] = mapped_column(String(160))
    quantity: Mapped[float] = mapped_column(Float, default=1.0)
    unit_price: Mapped[float] = mapped_column(Float, default=0.0)
    line_total: Mapped[float] = mapped_column(Float, default=0.0)

    invoice: Mapped[Invoice] = relationship(Invoice, back_populates="items")


class Event(Base):
    __tablename__ = "events"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    ts: Mapped[datetime] = mapped_column(DateTime, default=func.now(), index=True)
    category: Mapped[str] = mapped_column(String(20))  # clinical | diagnostics | finance | operations
    title: Mapped[str] = mapped_column(String(120))
    body: Mapped[str] = mapped_column(String(240))


class Ward(Base):
    __tablename__ = "wards"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(60), unique=True)
    kind: Mapped[str] = mapped_column(String(40))  # general | icu | nicu | maternity | pediatric | psych | rehab
    floor: Mapped[str] = mapped_column(String(10))
    capacity: Mapped[int] = mapped_column(Integer, default=0)


class Bed(Base):
    __tablename__ = "beds"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    ward_id: Mapped[int] = mapped_column(ForeignKey("wards.id"))
    code: Mapped[str] = mapped_column(String(20), unique=True)
    status: Mapped[str] = mapped_column(String(20), default="available")  # available | occupied | cleaning | maintenance
    patient_id: Mapped[int | None] = mapped_column(ForeignKey("patients.id"), nullable=True)
    notes: Mapped[str | None] = mapped_column(String(160), nullable=True)

    ward: Mapped[Ward] = relationship(Ward)
    patient: Mapped["Patient | None"] = relationship("Patient")


class ERVisit(Base):
    __tablename__ = "er_visits"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    patient_id: Mapped[int | None] = mapped_column(ForeignKey("patients.id"), nullable=True)
    arrival_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())
    triage_level: Mapped[int] = mapped_column(Integer, default=3)  # 1=resuscitation .. 5=non-urgent
    chief_complaint: Mapped[str] = mapped_column(String(160))
    status: Mapped[str] = mapped_column(String(20), default="waiting")  # waiting | in_treatment | admitted | discharged
    assigned_doctor_id: Mapped[int | None] = mapped_column(ForeignKey("doctors.id"), nullable=True)

    patient: Mapped["Patient | None"] = relationship("Patient")
    assigned_doctor: Mapped["Doctor | None"] = relationship("Doctor")


class PharmacyItem(Base):
    __tablename__ = "pharmacy_items"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    sku: Mapped[str] = mapped_column(String(20), unique=True)
    name: Mapped[str] = mapped_column(String(120))
    form: Mapped[str] = mapped_column(String(40))  # tablet | capsule | injection | syrup
    strength: Mapped[str] = mapped_column(String(40))
    on_hand: Mapped[int] = mapped_column(Integer, default=0)
    reorder_level: Mapped[int] = mapped_column(Integer, default=0)
    unit_price: Mapped[float] = mapped_column(Float, default=0.0)


class Prescription(Base):
    __tablename__ = "prescriptions"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    patient_id: Mapped[int] = mapped_column(ForeignKey("patients.id"))
    doctor_id: Mapped[int] = mapped_column(ForeignKey("doctors.id"))
    issued_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())
    status: Mapped[str] = mapped_column(String(20), default="active")  # active | dispensed | cancelled
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    patient: Mapped["Patient"] = relationship("Patient")
    doctor: Mapped["Doctor"] = relationship("Doctor")
    items: Mapped[list["PrescriptionItem"]] = relationship(
        "PrescriptionItem", back_populates="prescription", cascade="all, delete-orphan"
    )


class PrescriptionItem(Base):
    __tablename__ = "prescription_items"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    prescription_id: Mapped[int] = mapped_column(ForeignKey("prescriptions.id"))
    pharmacy_item_id: Mapped[int] = mapped_column(ForeignKey("pharmacy_items.id"))
    dose: Mapped[str] = mapped_column(String(60))
    frequency: Mapped[str] = mapped_column(String(60))
    duration_days: Mapped[int] = mapped_column(Integer, default=7)

    prescription: Mapped[Prescription] = relationship(Prescription, back_populates="items")
    pharmacy_item: Mapped[PharmacyItem] = relationship(PharmacyItem)


class LabOrder(Base):
    __tablename__ = "lab_orders"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    patient_id: Mapped[int] = mapped_column(ForeignKey("patients.id"))
    doctor_id: Mapped[int] = mapped_column(ForeignKey("doctors.id"))
    test_name: Mapped[str] = mapped_column(String(120))
    panel: Mapped[str] = mapped_column(String(40))  # hematology | chemistry | imaging | microbiology
    priority: Mapped[str] = mapped_column(String(20), default="routine")  # stat | urgent | routine
    status: Mapped[str] = mapped_column(String(20), default="ordered")  # ordered | collected | in_progress | resulted | cancelled
    ordered_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())
    resulted_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    result_summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    flagged: Mapped[bool] = mapped_column(default=False)

    patient: Mapped["Patient"] = relationship("Patient")
    doctor: Mapped["Doctor"] = relationship("Doctor")


class ClinicalNote(Base):
    __tablename__ = "clinical_notes"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    patient_id: Mapped[int] = mapped_column(ForeignKey("patients.id"))
    author_id: Mapped[int] = mapped_column(ForeignKey("doctors.id"))
    ts: Mapped[datetime] = mapped_column(DateTime, default=func.now())
    kind: Mapped[str] = mapped_column(String(30))  # progress | consult | discharge | nursing
    body: Mapped[str] = mapped_column(Text)

    author: Mapped["Doctor"] = relationship("Doctor")


class Vital(Base):
    __tablename__ = "vitals"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    patient_id: Mapped[int] = mapped_column(ForeignKey("patients.id"), index=True)
    ts: Mapped[datetime] = mapped_column(DateTime, default=func.now(), index=True)
    heart_rate: Mapped[int | None] = mapped_column(Integer, nullable=True)
    systolic: Mapped[int | None] = mapped_column(Integer, nullable=True)
    diastolic: Mapped[int | None] = mapped_column(Integer, nullable=True)
    temp_c: Mapped[float | None] = mapped_column(Float, nullable=True)
    spo2: Mapped[int | None] = mapped_column(Integer, nullable=True)
    resp_rate: Mapped[int | None] = mapped_column(Integer, nullable=True)


class Message(Base):
    __tablename__ = "messages"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    sender_id: Mapped[int] = mapped_column(ForeignKey("doctors.id"))
    recipient_id: Mapped[int] = mapped_column(ForeignKey("doctors.id"))
    ts: Mapped[datetime] = mapped_column(DateTime, default=func.now(), index=True)
    body: Mapped[str] = mapped_column(Text)
    read: Mapped[bool] = mapped_column(default=False)

    sender: Mapped["Doctor"] = relationship("Doctor", foreign_keys=[sender_id])
    recipient: Mapped["Doctor"] = relationship("Doctor", foreign_keys=[recipient_id])


class BloodUnit(Base):
    __tablename__ = "blood_units"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    unit_code: Mapped[str] = mapped_column(String(20), unique=True)
    blood_type: Mapped[str] = mapped_column(String(4))  # A+, A-, B+, B-, AB+, AB-, O+, O-
    component: Mapped[str] = mapped_column(String(20))  # whole | rbc | plasma | platelets
    expires_at: Mapped[datetime] = mapped_column(DateTime)
    status: Mapped[str] = mapped_column(String(20), default="available")  # available | reserved | issued | expired


class TransportRequest(Base):
    __tablename__ = "transport_requests"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    patient_id: Mapped[int] = mapped_column(ForeignKey("patients.id"))
    from_location: Mapped[str] = mapped_column(String(60))
    to_location: Mapped[str] = mapped_column(String(60))
    requested_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())
    priority: Mapped[str] = mapped_column(String(20), default="routine")
    status: Mapped[str] = mapped_column(String(20), default="pending")  # pending | dispatched | completed | cancelled
    crew: Mapped[str | None] = mapped_column(String(80), nullable=True)

    patient: Mapped["Patient"] = relationship("Patient")


class StaffMember(Base):
    __tablename__ = "staff_members"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    full_name: Mapped[str] = mapped_column(String(120))
    role: Mapped[str] = mapped_column(String(60))  # nurse | tech | admin | porter | pharmacist
    department: Mapped[str] = mapped_column(String(60))
    shift: Mapped[str] = mapped_column(String(20), default="day")  # day | evening | night
    on_duty: Mapped[bool] = mapped_column(default=True)
    email: Mapped[str | None] = mapped_column(String(120), nullable=True)


class InsuranceClaim(Base):
    __tablename__ = "insurance_claims"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    invoice_id: Mapped[int] = mapped_column(ForeignKey("invoices.id"))
    payer: Mapped[str] = mapped_column(String(80))
    submitted_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())
    status: Mapped[str] = mapped_column(String(20), default="submitted")  # submitted | approved | denied | paid
    amount: Mapped[float] = mapped_column(Float, default=0.0)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    invoice: Mapped[Invoice] = relationship(Invoice)


class Asset(Base):
    __tablename__ = "assets"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    tag: Mapped[str] = mapped_column(String(20), unique=True)
    name: Mapped[str] = mapped_column(String(120))
    category: Mapped[str] = mapped_column(String(60))  # medical_device | iot | facility
    location: Mapped[str] = mapped_column(String(60))
    status: Mapped[str] = mapped_column(String(20), default="operational")  # operational | maintenance | retired
    last_service_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    next_service_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)


class Surgery(Base):
    __tablename__ = "surgeries"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    patient_id: Mapped[int] = mapped_column(ForeignKey("patients.id"))
    surgeon_id: Mapped[int] = mapped_column(ForeignKey("doctors.id"))
    ot_id: Mapped[int] = mapped_column(ForeignKey("operating_theatres.id"))
    procedure: Mapped[str] = mapped_column(String(160))
    scheduled_at: Mapped[datetime] = mapped_column(DateTime)
    duration_minutes: Mapped[int] = mapped_column(Integer, default=60)
    status: Mapped[str] = mapped_column(String(20), default="scheduled")  # scheduled | in_progress | completed | cancelled

    patient: Mapped["Patient"] = relationship("Patient")
    surgeon: Mapped["Doctor"] = relationship("Doctor")
    ot: Mapped["OperatingTheatre"] = relationship("OperatingTheatre")


class TrainingCourse(Base):
    __tablename__ = "training_courses"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    code: Mapped[str] = mapped_column(String(20), unique=True)
    title: Mapped[str] = mapped_column(String(160))
    category: Mapped[str] = mapped_column(String(40))  # compliance | clinical | safety
    duration_minutes: Mapped[int] = mapped_column(Integer, default=30)


class CourseCompletion(Base):
    __tablename__ = "course_completions"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    course_id: Mapped[int] = mapped_column(ForeignKey("training_courses.id"))
    learner: Mapped[str] = mapped_column(String(120))
    completed_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())
    score: Mapped[int] = mapped_column(Integer, default=0)


class AuditLog(Base):
    """Append-only audit log (v2 §5). Tamper-evident hash chain."""
    __tablename__ = "audit_logs"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    ts: Mapped[datetime] = mapped_column(DateTime, default=func.now(), index=True)
    tenant_id: Mapped[int | None] = mapped_column(ForeignKey("tenants.id"), index=True, nullable=True)
    actor_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), index=True, nullable=True)
    actor_role: Mapped[str | None] = mapped_column(String(40), nullable=True)
    actor_ip: Mapped[str | None] = mapped_column(String(45), nullable=True)
    action: Mapped[str] = mapped_column(String(30), index=True)  # create | read | update | delete | login | logout | export | break_glass | override
    resource_type: Mapped[str] = mapped_column(String(40), index=True)
    resource_id: Mapped[str | None] = mapped_column(String(40), nullable=True)
    patient_id: Mapped[int | None] = mapped_column(ForeignKey("patients.id"), index=True, nullable=True)
    reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    detail: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    request_id: Mapped[str | None] = mapped_column(String(40), nullable=True)
    break_glass: Mapped[bool] = mapped_column(Boolean, default=False)
    hash: Mapped[str | None] = mapped_column(String(64), nullable=True)
    prev_hash: Mapped[str | None] = mapped_column(String(64), nullable=True)


class Notification(Base):
    """In-app notification inbox (v2 §6)."""
    __tablename__ = "notifications"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    ts: Mapped[datetime] = mapped_column(DateTime, default=func.now(), index=True)
    tenant_id: Mapped[int] = mapped_column(ForeignKey("tenants.id"), index=True)
    recipient_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), index=True, nullable=True)
    recipient_role: Mapped[str | None] = mapped_column(String(40), index=True, nullable=True)  # broadcast to all of role
    severity: Mapped[str] = mapped_column(String(20), default="info")  # info | low | medium | high | critical
    kind: Mapped[str] = mapped_column(String(40))  # admit | discharge | alert | order | code_blue | system | message
    title: Mapped[str] = mapped_column(String(200))
    body: Mapped[str | None] = mapped_column(Text, nullable=True)
    link: Mapped[str | None] = mapped_column(String(300), nullable=True)
    patient_id: Mapped[int | None] = mapped_column(ForeignKey("patients.id"), nullable=True)
    read_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    acked_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)


class Allergy(Base):
    """Patient allergy (v2 §15.3)."""
    __tablename__ = "allergies"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    tenant_id: Mapped[int] = mapped_column(ForeignKey("tenants.id"), index=True, default=1)
    patient_id: Mapped[int] = mapped_column(ForeignKey("patients.id"), index=True)
    substance: Mapped[str] = mapped_column(String(120), index=True)  # normalized lower-case ingredient
    display: Mapped[str] = mapped_column(String(120))  # human label
    reaction: Mapped[str | None] = mapped_column(String(240), nullable=True)
    severity: Mapped[str] = mapped_column(String(20), default="moderate")  # mild | moderate | severe | anaphylaxis
    recorded_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())
    recorded_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    active: Mapped[bool] = mapped_column(Boolean, default=True)

    patient: Mapped["Patient"] = relationship("Patient")


class ClinicalOrder(Base):
    """CPOE order (v2 §15.2). Unified across med/lab/imaging/nursing/diet/consult."""
    __tablename__ = "clinical_orders"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    tenant_id: Mapped[int] = mapped_column(ForeignKey("tenants.id"), index=True, default=1)
    patient_id: Mapped[int] = mapped_column(ForeignKey("patients.id"), index=True)
    ordered_by_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    kind: Mapped[str] = mapped_column(String(20), index=True)  # medication | lab | imaging | nursing | diet | consult
    code: Mapped[str | None] = mapped_column(String(40), nullable=True)
    name: Mapped[str] = mapped_column(String(200))
    details: Mapped[str | None] = mapped_column(Text, nullable=True)  # dose / route / frequency / instructions
    priority: Mapped[str] = mapped_column(String(20), default="routine")  # routine | urgent | stat
    status: Mapped[str] = mapped_column(String(20), default="draft", index=True)  # draft | signed | acknowledged | completed | cancelled
    created_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())
    signed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    allergy_overridden: Mapped[bool] = mapped_column(Boolean, default=False)
    override_reason: Mapped[str | None] = mapped_column(Text, nullable=True)

    patient: Mapped["Patient"] = relationship("Patient")
    ordered_by: Mapped["User"] = relationship("User")


class Referral(Base):
    __tablename__ = "referrals"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    patient_id: Mapped[int] = mapped_column(ForeignKey("patients.id"))
    from_provider: Mapped[str] = mapped_column(String(120))
    to_specialty: Mapped[str] = mapped_column(String(80))
    reason: Mapped[str] = mapped_column(String(200))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())
    status: Mapped[str] = mapped_column(String(20), default="open")  # open | scheduled | completed | declined

    patient: Mapped["Patient"] = relationship("Patient")

