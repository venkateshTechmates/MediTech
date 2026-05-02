from datetime import datetime, date
from typing import Optional, List, Literal
from pydantic import BaseModel, ConfigDict, EmailStr, Field


# --- Auth / Users / Tenants ---
# Expanded catalog per v2 §4.2. Existing demo accounts use the v1 short list.
ROLES = (
    "admin", "doctor", "nurse", "receptionist", "pharmacist", "lab_tech", "billing",
    "compliance_officer", "charge_nurse", "ed_physician", "surgeon", "radiologist",
    "pharmacy_tech", "respiratory_therapist", "social_worker", "case_manager",
    "transport_porter", "evs_staff", "security_officer", "bio_med_engineer",
    "infection_preventionist", "coder", "hr_credentialing", "ai_engineer",
    "patient", "family_proxy", "vendor", "super_user",
)
ROLE_LITERAL = Literal[
    "admin", "doctor", "nurse", "receptionist", "pharmacist", "lab_tech", "billing",
    "compliance_officer", "charge_nurse", "ed_physician", "surgeon", "radiologist",
    "pharmacy_tech", "respiratory_therapist", "social_worker", "case_manager",
    "transport_porter", "evs_staff", "security_officer", "bio_med_engineer",
    "infection_preventionist", "coder", "hr_credentialing", "ai_engineer",
    "patient", "family_proxy", "vendor", "super_user",
]


class TenantOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    slug: str
    name: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    email: str
    full_name: str
    role: str
    tenant: TenantOut


class UserRegister(BaseModel):
    email: str
    password: str = Field(min_length=6)
    full_name: str
    role: ROLE_LITERAL
    tenant_slug: str


class UserLogin(BaseModel):
    email: str
    password: str


class LoginResponse(BaseModel):
    token: str
    user: UserOut


class PasswordChange(BaseModel):
    current_password: str
    new_password: str = Field(min_length=6)


class UserRoleUpdate(BaseModel):
    role: ROLE_LITERAL


class BreakGlassRequest(BaseModel):
    patient_id: int
    category: Literal["code", "consult", "coverage", "emergency_other"]
    reason: str = Field(min_length=20, max_length=1000)


# --- Audit / Notifications / Allergies / CPOE ---

class AuditLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    ts: datetime
    actor_user_id: Optional[int]
    actor_role: Optional[str]
    action: str
    resource_type: str
    resource_id: Optional[str]
    patient_id: Optional[int]
    reason: Optional[str]
    detail: Optional[dict]
    request_id: Optional[str]
    break_glass: bool


class NotificationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    ts: datetime
    severity: str
    kind: str
    title: str
    body: Optional[str]
    link: Optional[str]
    patient_id: Optional[int]
    read_at: Optional[datetime]
    acked_at: Optional[datetime]


class AllergyCreate(BaseModel):
    substance: str = Field(min_length=1, max_length=120)
    display: Optional[str] = None
    reaction: Optional[str] = None
    severity: Literal["mild", "moderate", "severe", "anaphylaxis"] = "moderate"


class AllergyOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    patient_id: int
    substance: str
    display: str
    reaction: Optional[str]
    severity: str
    recorded_at: datetime
    active: bool


class OrderCheckRequest(BaseModel):
    patient_id: int
    kind: Literal["medication", "lab", "imaging", "nursing", "diet", "consult"]
    name: str
    code: Optional[str] = None


class OrderSafetyAlert(BaseModel):
    severity: Literal["info", "warn", "block"]
    code: str
    message: str
    matched_allergy: Optional[AllergyOut] = None


class OrderCheckResponse(BaseModel):
    alerts: List[OrderSafetyAlert]


class OrderCreate(BaseModel):
    patient_id: int
    kind: Literal["medication", "lab", "imaging", "nursing", "diet", "consult"]
    name: str = Field(min_length=1, max_length=200)
    code: Optional[str] = None
    details: Optional[str] = None
    priority: Literal["routine", "urgent", "stat"] = "routine"
    override_reason: Optional[str] = None  # required if any blocking alert was overridden


class OrderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    patient_id: int
    kind: str
    code: Optional[str]
    name: str
    details: Optional[str]
    priority: str
    status: str
    created_at: datetime
    signed_at: Optional[datetime]
    allergy_overridden: bool
    override_reason: Optional[str]
    ordered_by_id: int


class TenantUpdate(BaseModel):
    name: str = Field(min_length=2, max_length=120)


# --- Doctor ---
class DoctorOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    full_name: str
    specialty: str
    email: str


# --- Patient ---
class PatientBase(BaseModel):
    first_name: str
    last_name: str
    dob: date
    gender: str
    ward: Optional[str] = None
    room: Optional[str] = None
    attending_id: Optional[int] = None
    notes: Optional[str] = None


class PatientCreate(PatientBase):
    mrn: Optional[str] = None
    admission_reason: Optional[str] = None


class PatientOut(PatientBase):
    model_config = ConfigDict(from_attributes=True)
    id: int
    mrn: str
    status: str
    workflow_phase: str = "ADMITTED"
    phase_changed_at: Optional[datetime] = None
    admitted_at: Optional[datetime]
    discharged_at: Optional[datetime]
    attending: Optional[DoctorOut] = None


class PatientDetail(PatientOut):
    recent_appointments: List["AppointmentOut"] = []
    recent_invoices: List["InvoiceListOut"] = []


# --- Appointments ---
class AppointmentCreate(BaseModel):
    patient_id: int
    doctor_id: int
    scheduled_at: datetime
    reason: str
    notes: Optional[str] = None


class AppointmentStatusPatch(BaseModel):
    status: str = Field(pattern=r"^(scheduled|checked_in|completed|cancelled)$")


class AppointmentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    patient_id: int
    doctor_id: int
    scheduled_at: datetime
    status: str
    reason: str
    notes: Optional[str]
    patient: Optional["PatientLite"] = None
    doctor: Optional[DoctorOut] = None


class PatientLite(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    mrn: str
    first_name: str
    last_name: str


# --- Invoices ---
class InvoiceItemIn(BaseModel):
    description: str
    quantity: float = 1.0
    unit_price: float


class InvoiceItemOut(InvoiceItemIn):
    model_config = ConfigDict(from_attributes=True)
    id: int
    line_total: float


class InvoiceCreate(BaseModel):
    patient_id: int
    items: List[InvoiceItemIn]
    tax_rate: float = 0.0  # e.g. 0.07


class InvoicePay(BaseModel):
    payment_method: str = Field(pattern=r"^(cash|card|insurance|transfer)$")


class InvoiceListOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    number: str
    patient_id: int
    issued_at: datetime
    status: str
    payment_method: Optional[str]
    total: float
    patient: Optional[PatientLite] = None


class InvoiceDetailOut(InvoiceListOut):
    subtotal: float
    tax: float
    paid_at: Optional[datetime]
    items: List[InvoiceItemOut] = []


# --- Dashboard ---
class KpiTile(BaseModel):
    label: str
    value: str
    delta: Optional[str] = None
    progress: Optional[float] = None  # 0..1


class OtCard(BaseModel):
    code: str
    status: str
    doctor: Optional[str] = None
    procedure: Optional[str] = None
    est_minutes_remaining: Optional[int] = None
    last_service_at: Optional[datetime] = None


class EventOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    ts: datetime
    category: str
    title: str
    body: str


class DashboardSummary(BaseModel):
    kpis: List[KpiTile]
    operating_theatres: List[OtCard]
    activity: List[EventOut]
    insights: dict


# --- Billing summary ---
class BillingSummary(BaseModel):
    revenue_today: float
    pending_payments: float
    total_collected: float
    open_claims: int
    revenue_by_month: list[dict]  # [{month, revenue, expenses}]
    payment_methods: list[dict]   # [{method, percent}]


# --- Wards / Beds ---
class WardOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    kind: str
    floor: str
    capacity: int
    occupied: int = 0


class BedOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    code: str
    status: str
    notes: Optional[str] = None
    ward: Optional[WardOut] = None
    patient: Optional[PatientLite] = None


class BedAssign(BaseModel):
    patient_id: int


# --- ER Triage ---
class ERVisitCreate(BaseModel):
    patient_id: Optional[int] = None
    chief_complaint: str
    triage_level: int = Field(ge=1, le=5)
    assigned_doctor_id: Optional[int] = None


class ERVisitOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    patient_id: Optional[int]
    arrival_at: datetime
    triage_level: int
    chief_complaint: str
    status: str
    assigned_doctor_id: Optional[int]
    patient: Optional[PatientLite] = None
    assigned_doctor: Optional[DoctorOut] = None


class ERVisitStatusPatch(BaseModel):
    status: str = Field(pattern=r"^(waiting|in_treatment|admitted|discharged)$")


# --- Pharmacy ---
class PharmacyItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    sku: str
    name: str
    form: str
    strength: str
    on_hand: int
    reorder_level: int
    unit_price: float


class PharmacyAdjust(BaseModel):
    delta: int  # +/- on_hand


# --- Prescriptions ---
class PrescriptionItemIn(BaseModel):
    pharmacy_item_id: int
    dose: str
    frequency: str
    duration_days: int = 7


class PrescriptionItemOut(PrescriptionItemIn):
    model_config = ConfigDict(from_attributes=True)
    id: int
    pharmacy_item: Optional[PharmacyItemOut] = None


class PrescriptionCreate(BaseModel):
    patient_id: int
    doctor_id: int
    notes: Optional[str] = None
    items: List[PrescriptionItemIn]


class PrescriptionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    patient_id: int
    doctor_id: int
    issued_at: datetime
    status: str
    notes: Optional[str]
    items: List[PrescriptionItemOut] = []
    patient: Optional[PatientLite] = None
    doctor: Optional[DoctorOut] = None


# --- Lab Orders ---
class LabOrderCreate(BaseModel):
    patient_id: int
    doctor_id: int
    test_name: str
    panel: str
    priority: str = "routine"


class LabOrderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    patient_id: int
    doctor_id: int
    test_name: str
    panel: str
    priority: str
    status: str
    ordered_at: datetime
    resulted_at: Optional[datetime]
    result_summary: Optional[str]
    flagged: bool
    patient: Optional[PatientLite] = None
    doctor: Optional[DoctorOut] = None


class LabOrderResult(BaseModel):
    result_summary: str
    flagged: bool = False


# --- Clinical Notes / Vitals ---
class ClinicalNoteCreate(BaseModel):
    patient_id: int
    author_id: int
    kind: str
    body: str


class ClinicalNoteOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    patient_id: int
    author_id: int
    ts: datetime
    kind: str
    body: str
    author: Optional[DoctorOut] = None


class VitalIn(BaseModel):
    patient_id: int
    heart_rate: Optional[int] = None
    systolic: Optional[int] = None
    diastolic: Optional[int] = None
    temp_c: Optional[float] = None
    spo2: Optional[int] = None
    resp_rate: Optional[int] = None


class VitalOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    patient_id: int
    ts: datetime
    heart_rate: Optional[int]
    systolic: Optional[int]
    diastolic: Optional[int]
    temp_c: Optional[float]
    spo2: Optional[int]
    resp_rate: Optional[int]


# --- Messaging ---
class MessageCreate(BaseModel):
    sender_id: int
    recipient_id: int
    body: str


class MessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    sender_id: int
    recipient_id: int
    ts: datetime
    body: str
    read: bool
    sender: Optional[DoctorOut] = None
    recipient: Optional[DoctorOut] = None


# --- Blood Bank ---
class BloodUnitOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    unit_code: str
    blood_type: str
    component: str
    expires_at: datetime
    status: str


# --- Transport ---
class TransportCreate(BaseModel):
    patient_id: int
    from_location: str
    to_location: str
    priority: str = "routine"


class TransportOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    patient_id: int
    from_location: str
    to_location: str
    requested_at: datetime
    priority: str
    status: str
    crew: Optional[str]
    patient: Optional[PatientLite] = None


class TransportPatch(BaseModel):
    status: str = Field(pattern=r"^(pending|dispatched|completed|cancelled)$")
    crew: Optional[str] = None


# --- Staff ---
class StaffOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    full_name: str
    role: str
    department: str
    shift: str
    on_duty: bool
    email: Optional[str]


# --- Insurance Claims ---
class ClaimCreate(BaseModel):
    invoice_id: int
    payer: str
    amount: float


class ClaimOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    invoice_id: int
    payer: str
    submitted_at: datetime
    status: str
    amount: float
    notes: Optional[str]


class ClaimStatusPatch(BaseModel):
    status: str = Field(pattern=r"^(submitted|approved|denied|paid)$")
    notes: Optional[str] = None


# --- Assets ---
class AssetOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    tag: str
    name: str
    category: str
    location: str
    status: str
    last_service_at: Optional[datetime]
    next_service_at: Optional[datetime]


# --- Surgeries ---
class SurgeryCreate(BaseModel):
    patient_id: int
    surgeon_id: int
    ot_id: int
    procedure: str
    scheduled_at: datetime
    duration_minutes: int = 60


class SurgeryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    patient_id: int
    surgeon_id: int
    ot_id: int
    procedure: str
    scheduled_at: datetime
    duration_minutes: int
    status: str
    patient: Optional[PatientLite] = None
    surgeon: Optional[DoctorOut] = None


# --- Training ---
class TrainingCourseOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    code: str
    title: str
    category: str
    duration_minutes: int


class CourseCompletionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    course_id: int
    learner: str
    completed_at: datetime
    score: int


# --- Referrals ---
class ReferralCreate(BaseModel):
    patient_id: int
    from_provider: str
    to_specialty: str
    reason: str


class ReferralOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    patient_id: int
    from_provider: str
    to_specialty: str
    reason: str
    created_at: datetime
    status: str
    patient: Optional[PatientLite] = None


PatientDetail.model_rebuild()
AppointmentOut.model_rebuild()
