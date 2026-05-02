"""Idempotent seed data — runs once when DB is empty."""
from datetime import datetime, date, timedelta
import random
from sqlalchemy.orm import Session
from . import models
from .auth import hash_password


def _maybe_mrn(i: int) -> str:
    return f"MRN-{100000 + i}"


# Two demo tenants — login page lets users pick which one.
TENANTS = [
    ("central", "Meditech Central"),
    ("north",   "Meditech North"),
]

# Demo accounts shown on the login page (tenant_slug, email, password, name, role)
TEST_USERS = [
    ("central", "admin@meditech.org",        "admin123",     "Alex Admin",        "admin"),
    ("central", "doctor@meditech.org",       "doctor123",    "Dr. Sarah Chen",    "doctor"),
    ("central", "nurse@meditech.org",        "nurse123",     "Nurse Anita Park",  "nurse"),
    ("central", "receptionist@meditech.org", "reception123", "Riya Receptionist", "receptionist"),
    ("central", "pharmacist@meditech.org",   "pharmacy123",  "Olivia Brown",      "pharmacist"),
    ("central", "labtech@meditech.org",      "lab123",       "Jacob Patel",       "lab_tech"),
    ("central", "billing@meditech.org",      "billing123",   "Henry Cole",        "billing"),
    ("central", "compliance@meditech.org",   "compliance123","Casey Compliance",  "compliance_officer"),
    ("central", "charge@meditech.org",       "charge123",    "Charge Nurse Lin",  "charge_nurse"),
    ("north",   "admin.north@meditech.org",  "admin123",     "Nina North",        "admin"),
    ("north",   "doctor.north@meditech.org", "doctor123",    "Dr. Owen North",    "doctor"),
]


def _seed_tenants(db: Session) -> dict[str, int]:
    existing = {t.slug: t.id for t in db.query(models.Tenant).all()}
    for slug, name in TENANTS:
        if slug not in existing:
            t = models.Tenant(slug=slug, name=name)
            db.add(t)
            db.flush()
            existing[slug] = t.id
    db.commit()
    return existing


def _seed_users(db: Session, tenants: dict[str, int]) -> None:
    if db.query(models.User).count() > 0:
        return
    for slug, email, pw, name, role in TEST_USERS:
        db.add(models.User(
            tenant_id=tenants[slug],
            email=email, password_hash=hash_password(pw),
            full_name=name, role=role,
        ))
    db.commit()


def _seed_north_tenant(db: Session, tenant_id: int) -> None:
    """Smaller, distinct dataset for the North tenant so isolation is visible."""
    if db.query(models.Doctor).filter(models.Doctor.tenant_id == tenant_id).count() > 0:
        return
    now = datetime.utcnow()
    docs = [
        models.Doctor(tenant_id=tenant_id, full_name="Dr. Owen North", specialty="Cardiology", email="onorth@meditech.org"),
        models.Doctor(tenant_id=tenant_id, full_name="Dr. Iris Vega", specialty="Pediatrics", email="ivega@meditech.org"),
        models.Doctor(tenant_id=tenant_id, full_name="Dr. Kai Tanaka", specialty="Orthopedics", email="ktanaka@meditech.org"),
    ]
    db.add_all(docs)
    db.flush()

    pats = []
    for i, (fn, ln, dob, status, ward, room) in enumerate([
        ("Avery", "Stone",  "1980-04-15", "active",     "N1", "03"),
        ("Mason", "Reyes",  "1965-09-22", "active",     "N1", "07"),
        ("Lila",  "Hassan", "1992-12-04", "outpatient", None, None),
        ("Theo",  "Kim",    "1958-07-19", "active",     "N2", "11"),
    ]):
        pats.append(models.Patient(
            tenant_id=tenant_id,
            mrn=f"MRN-N{200000 + i}",
            first_name=fn, last_name=ln,
            dob=date.fromisoformat(dob),
            gender=random.choice(["male", "female"]), status=status,
            ward=ward, room=room,
            attending_id=random.choice(docs).id,
            admitted_at=now - timedelta(days=random.randint(0, 4)) if status == "active" else None,
        ))
    db.add_all(pats)
    db.flush()

    for p in pats[:3]:
        db.add(models.Appointment(
            tenant_id=tenant_id,
            patient_id=p.id,
            doctor_id=random.choice(docs).id,
            scheduled_at=now + timedelta(hours=random.randint(2, 48)),
            reason="Specialist consult",
            status="scheduled",
        ))

    for i, p in enumerate(pats):
        sub = round(random.uniform(220, 1800), 2)
        tax = round(sub * 0.07, 2)
        inv = models.Invoice(
            tenant_id=tenant_id,
            number=f"INV-N{500 + i}",
            patient_id=p.id,
            issued_at=now - timedelta(days=random.randint(0, 14)),
            status=random.choice(["issued", "paid"]),
            subtotal=sub, tax=tax, total=round(sub + tax, 2),
        )
        inv.items = [models.InvoiceItem(description="Consultation", quantity=1, unit_price=sub, line_total=sub)]
        db.add(inv)

    db.commit()


def _seed_v2_extras(db: Session) -> None:
    """Allergies and a sample notification to make v2 features visible on first boot."""
    # Allergies — pin a few well-known ones to the first patients of each tenant.
    if db.query(models.Allergy).count() == 0:
        recs = []
        first = (
            db.query(models.Patient)
            .order_by(models.Patient.id.asc())
            .limit(5).all()
        )
        sample = [
            ("penicillin", "Penicillin", "Anaphylaxis", "anaphylaxis"),
            ("sulfa",      "Sulfa drugs", "Rash, hives", "moderate"),
            ("nsaid",      "NSAIDs",      "GI bleed",   "severe"),
            ("latex",      "Latex",       "Contact dermatitis", "mild"),
            ("morphine",   "Morphine",    "Severe nausea, hypotension", "severe"),
        ]
        for p, (sub, disp, rxn, sev) in zip(first, sample):
            recs.append(models.Allergy(
                tenant_id=p.tenant_id, patient_id=p.id,
                substance=sub, display=disp, reaction=rxn, severity=sev,
            ))
        db.add_all(recs)
        db.commit()

    # One welcome notification per tenant
    if db.query(models.Notification).count() == 0:
        for t in db.query(models.Tenant).all():
            db.add(models.Notification(
                tenant_id=t.id, severity="info", kind="system",
                title="Welcome to Meditech v2",
                body="Real-time updates, audit log, and allergy safety checks are live in this build.",
                link="/settings",
            ))
        db.commit()


def seed(db: Session) -> None:
    tenants = _seed_tenants(db)
    _seed_users(db, tenants)
    if db.query(models.Doctor).count() > 0:
        _seed_north_tenant(db, tenants["north"])
        _seed_v2_extras(db)
        return

    doctors = [
        models.Doctor(full_name="Dr. Sarah Chen", specialty="General Surgery", email="schen@meditech.org"),
        models.Doctor(full_name="Dr. Aris Thorne", specialty="Cardiology", email="athorne@meditech.org"),
        models.Doctor(full_name="Dr. Maria Lopez", specialty="Pediatrics", email="mlopez@meditech.org"),
        models.Doctor(full_name="Dr. Ethan Park", specialty="Internal Medicine", email="epark@meditech.org"),
        models.Doctor(full_name="Dr. Priya Shah", specialty="Neurology", email="pshah@meditech.org"),
    ]
    db.add_all(doctors)
    db.flush()

    now = datetime.utcnow()

    ots = [
        models.OperatingTheatre(code="OT-1", status="available",
                                last_service_at=now - timedelta(hours=2)),
        models.OperatingTheatre(code="OT-2", status="occupied",
                                current_doctor_id=doctors[1].id,
                                current_procedure="Coronary Bypass",
                                est_minutes_remaining=45),
        models.OperatingTheatre(code="OT-3", status="occupied",
                                current_doctor_id=doctors[0].id,
                                current_procedure="Appendectomy",
                                est_minutes_remaining=20),
        models.OperatingTheatre(code="OT-4", status="available",
                                last_service_at=now - timedelta(minutes=30)),
        models.OperatingTheatre(code="OT-5", status="maintenance",
                                current_procedure="HVAC Repair"),
        models.OperatingTheatre(code="OT-6", status="available",
                                last_service_at=now - timedelta(hours=1)),
    ]
    db.add_all(ots)

    patient_seed = [
        ("Robert", "Fox", "1972-03-14", "male", "active", "4B", "12"),
        ("Jane", "Cooper", "1985-09-02", "female", "active", "3A", "07"),
        ("Wade", "Warren", "1968-11-21", "male", "active", "5C", "21"),
        ("Esther", "Howard", "1990-06-30", "female", "outpatient", None, None),
        ("Cody", "Fisher", "1955-01-12", "male", "discharged", None, None),
        ("Brooklyn", "Simmons", "2001-04-19", "female", "active", "2B", "04"),
        ("Leslie", "Alexander", "1978-12-08", "female", "outpatient", None, None),
        ("Guy", "Hawkins", "1962-07-25", "male", "active", "4B", "15"),
        ("Marvin", "McKinney", "1988-02-17", "male", "discharged", None, None),
        ("Jenny", "Wilson", "1995-10-05", "female", "active", "3A", "11"),
    ]
    patients = []
    for i, (fn, ln, dob, gender, status, ward, room) in enumerate(patient_seed):
        admitted = now - timedelta(days=random.randint(0, 6)) if status != "outpatient" else None
        discharged = now - timedelta(days=random.randint(0, 2)) if status == "discharged" else None
        phase = (
            "DISCHARGED" if status == "discharged"
            else "OUTPATIENT" if status == "outpatient"
            else random.choice(["ADMITTED", "ADMITTED", "IN_TREATMENT", "DISPOSITION_PENDING"])
        )
        patients.append(models.Patient(
            mrn=_maybe_mrn(i),
            first_name=fn, last_name=ln,
            dob=date.fromisoformat(dob),
            gender=gender, status=status,
            ward=ward, room=room,
            attending_id=random.choice(doctors).id,
            admitted_at=admitted, discharged_at=discharged,
            workflow_phase=phase,
            phase_changed_at=now - timedelta(minutes=random.randint(5, 240)),
        ))
    db.add_all(patients)
    db.flush()

    # Appointments — spread across today and next 2 days
    appts = []
    for p in patients[:8]:
        for offset_h in (1, 6, 28):
            appts.append(models.Appointment(
                patient_id=p.id,
                doctor_id=random.choice(doctors).id,
                scheduled_at=now + timedelta(hours=offset_h, minutes=random.choice([0, 15, 30, 45])),
                reason=random.choice([
                    "Follow-up consult", "Pre-op assessment", "Lab review",
                    "Routine check-up", "Specialist consult",
                ]),
                status=random.choice(["scheduled", "scheduled", "scheduled", "checked_in"]),
            ))
    db.add_all(appts)

    # Invoices — a mix of paid / issued for charts
    inv_count = 0
    for months_ago in range(6, -1, -1):
        for _ in range(random.randint(3, 6)):
            inv_count += 1
            issued = now - timedelta(days=months_ago * 30 + random.randint(0, 28))
            sub = round(random.uniform(180, 4200), 2)
            tax = round(sub * 0.07, 2)
            total = round(sub + tax, 2)
            paid = months_ago > 0 and random.random() < 0.7
            inv = models.Invoice(
                number=f"INV-{9000 + inv_count}",
                patient_id=random.choice(patients).id,
                issued_at=issued,
                status="paid" if paid else "issued",
                payment_method=random.choice(["card", "insurance", "cash", "transfer"]) if paid else None,
                subtotal=sub, tax=tax, total=total,
                paid_at=issued + timedelta(days=random.randint(1, 10)) if paid else None,
            )
            inv.items = [
                models.InvoiceItem(
                    description=desc,
                    quantity=qty,
                    unit_price=price,
                    line_total=round(qty * price, 2),
                )
                for desc, qty, price in [
                    ("Consultation", 1, round(sub * 0.4, 2)),
                    ("Lab Panel", 1, round(sub * 0.35, 2)),
                    ("Pharmacy", 1, round(sub * 0.25, 2)),
                ]
            ]
            db.add(inv)

    # Events
    events = [
        models.Event(category="clinical", title="New Patient Admission",
                     body=f"{patients[0].first_name} {patients[0].last_name} admitted to Ward 4B, Room 12.",
                     ts=now - timedelta(minutes=12)),
        models.Event(category="diagnostics", title="Lab Results Released",
                     body=f"Blood panel results for {patients[1].first_name} {patients[1].last_name} uploaded.",
                     ts=now - timedelta(minutes=24)),
        models.Event(category="finance", title="Billing Finalized",
                     body="Invoice #INV-9280 processed for discharged patient.",
                     ts=now - timedelta(minutes=45)),
        models.Event(category="operations", title="Emergency Protocol",
                     body="Code Blue Drill completed in NICU successfully.",
                     ts=now - timedelta(hours=1)),
        models.Event(category="clinical", title="Surgery Started",
                     body="OT-2: Coronary Bypass — Dr. Aris Thorne attending.",
                     ts=now - timedelta(hours=2)),
    ]
    db.add_all(events)
    db.flush()

    # ---------- Phase 2 seed ----------

    wards = [
        models.Ward(name="General Ward A", kind="general", floor="2", capacity=18),
        models.Ward(name="General Ward B", kind="general", floor="3", capacity=18),
        models.Ward(name="ICU", kind="icu", floor="4", capacity=10),
        models.Ward(name="Pediatric Ward", kind="pediatric", floor="3", capacity=14),
        models.Ward(name="NICU", kind="nicu", floor="4", capacity=8),
        models.Ward(name="Maternity / L&D", kind="maternity", floor="5", capacity=12),
        models.Ward(name="Behavioral Health", kind="psych", floor="6", capacity=10),
        models.Ward(name="Rehabilitation", kind="rehab", floor="2", capacity=12),
    ]
    db.add_all(wards)
    db.flush()

    beds = []
    for w in wards:
        for n in range(1, w.capacity + 1):
            status = random.choices(
                ["available", "occupied", "cleaning", "maintenance"],
                weights=[20, 60, 12, 8], k=1,
            )[0]
            beds.append(models.Bed(
                ward_id=w.id,
                code=f"W{w.id}-{n:02d}",
                status=status,
            ))
    db.add_all(beds)
    db.flush()
    # Attach some occupied beds to active patients
    occupied_beds = [b for b in beds if b.status == "occupied"]
    active_patients = [p for p in patients if p.status == "active"]
    for bed, patient in zip(occupied_beds, active_patients):
        bed.patient_id = patient.id
    db.flush()

    # ER triage
    er_complaints = [
        ("Chest pain, radiating left arm", 1),
        ("Severe abdominal pain", 2),
        ("Laceration, forearm", 4),
        ("Shortness of breath", 2),
        ("Fever 39.4C, child", 3),
        ("Sprained ankle", 5),
        ("Dizziness, near syncope", 3),
        ("Migraine, photophobia", 4),
    ]
    er_visits = []
    for cc, lvl in er_complaints:
        er_visits.append(models.ERVisit(
            patient_id=random.choice(patients).id,
            chief_complaint=cc,
            triage_level=lvl,
            arrival_at=now - timedelta(minutes=random.randint(2, 90)),
            status=random.choices(["waiting", "in_treatment"], weights=[3, 2])[0],
            assigned_doctor_id=random.choice(doctors).id if random.random() < 0.6 else None,
        ))
    db.add_all(er_visits)

    # Pharmacy
    pharm = [
        models.PharmacyItem(sku="MED-0001", name="Acetaminophen", form="tablet", strength="500mg", on_hand=850, reorder_level=200, unit_price=0.12),
        models.PharmacyItem(sku="MED-0002", name="Ibuprofen", form="tablet", strength="400mg", on_hand=620, reorder_level=200, unit_price=0.18),
        models.PharmacyItem(sku="MED-0003", name="Amoxicillin", form="capsule", strength="500mg", on_hand=410, reorder_level=150, unit_price=0.42),
        models.PharmacyItem(sku="MED-0004", name="Atorvastatin", form="tablet", strength="20mg", on_hand=180, reorder_level=200, unit_price=0.65),
        models.PharmacyItem(sku="MED-0005", name="Metformin", form="tablet", strength="850mg", on_hand=520, reorder_level=200, unit_price=0.22),
        models.PharmacyItem(sku="MED-0006", name="Lisinopril", form="tablet", strength="10mg", on_hand=305, reorder_level=150, unit_price=0.31),
        models.PharmacyItem(sku="MED-0007", name="Insulin Glargine", form="injection", strength="100u/ml", on_hand=42, reorder_level=50, unit_price=42.00),
        models.PharmacyItem(sku="MED-0008", name="Salbutamol", form="injection", strength="2.5mg", on_hand=220, reorder_level=80, unit_price=1.10),
        models.PharmacyItem(sku="MED-0009", name="Cough Syrup", form="syrup", strength="100ml", on_hand=110, reorder_level=60, unit_price=4.50),
        models.PharmacyItem(sku="MED-0010", name="Heparin", form="injection", strength="5000u/ml", on_hand=95, reorder_level=40, unit_price=8.20),
    ]
    db.add_all(pharm)
    db.flush()

    # Prescriptions
    rx_seed = []
    for p in patients[:6]:
        rx = models.Prescription(
            patient_id=p.id,
            doctor_id=random.choice(doctors).id,
            issued_at=now - timedelta(days=random.randint(0, 5)),
            status=random.choice(["active", "active", "dispensed"]),
            notes="Take with food.",
        )
        rx.items = [
            models.PrescriptionItem(
                pharmacy_item_id=random.choice(pharm).id,
                dose="1 tab",
                frequency=random.choice(["BID", "TID", "QID", "QD"]),
                duration_days=random.choice([3, 5, 7, 14]),
            )
            for _ in range(random.randint(1, 3))
        ]
        rx_seed.append(rx)
    db.add_all(rx_seed)

    # Lab Orders
    panels = ["hematology", "chemistry", "imaging", "microbiology"]
    test_names = {
        "hematology": ["CBC", "Coagulation Panel", "Reticulocyte Count"],
        "chemistry": ["BMP", "CMP", "Lipid Panel", "HbA1c", "TSH"],
        "imaging": ["Chest X-ray", "Abdominal Ultrasound", "Brain MRI", "CT Head"],
        "microbiology": ["Blood Culture", "Urine Culture", "Wound Swab"],
    }
    for _ in range(28):
        panel = random.choice(panels)
        ordered = now - timedelta(hours=random.randint(0, 96))
        status = random.choices(
            ["ordered", "collected", "in_progress", "resulted"],
            weights=[3, 2, 3, 5], k=1,
        )[0]
        resulted = (ordered + timedelta(hours=random.randint(1, 12))) if status == "resulted" else None
        db.add(models.LabOrder(
            patient_id=random.choice(patients).id,
            doctor_id=random.choice(doctors).id,
            test_name=random.choice(test_names[panel]),
            panel=panel,
            priority=random.choice(["routine", "routine", "urgent", "stat"]),
            status=status,
            ordered_at=ordered,
            resulted_at=resulted,
            result_summary="Within reference range." if status == "resulted" and random.random() > 0.3 else (
                "Slightly elevated, follow-up advised." if status == "resulted" else None),
            flagged=status == "resulted" and random.random() < 0.2,
        ))

    # Clinical notes
    for p in patients[:6]:
        for _ in range(random.randint(1, 3)):
            db.add(models.ClinicalNote(
                patient_id=p.id,
                author_id=random.choice(doctors).id,
                kind=random.choice(["progress", "consult", "nursing"]),
                ts=now - timedelta(hours=random.randint(1, 72)),
                body=random.choice([
                    "Patient stable, vitals within normal limits. Continue current plan.",
                    "Discussed treatment options with family; consent obtained.",
                    "Pain controlled with current analgesia regimen.",
                    "Tolerating diet well. Ambulating with assistance.",
                ]),
            ))

    # Vitals (last 24h × 4 readings) for active patients
    for p in patients[:6]:
        for h in range(0, 24, 6):
            db.add(models.Vital(
                patient_id=p.id,
                ts=now - timedelta(hours=h),
                heart_rate=random.randint(62, 98),
                systolic=random.randint(108, 138),
                diastolic=random.randint(68, 88),
                temp_c=round(random.uniform(36.5, 37.6), 1),
                spo2=random.randint(94, 99),
                resp_rate=random.randint(12, 20),
            ))

    # Messages
    for _ in range(12):
        s, r = random.sample(doctors, 2)
        db.add(models.Message(
            sender_id=s.id, recipient_id=r.id,
            ts=now - timedelta(hours=random.randint(0, 24)),
            body=random.choice([
                "Could you review the labs for Robert Fox when you have a moment?",
                "Bed 4B-12 needs an attending review.",
                "Discharge summary ready for your sign-off.",
                "Heads up: stat consult requested in ER.",
                "Imaging results uploaded for Jane Cooper.",
            ]),
            read=random.random() < 0.5,
        ))

    # Blood bank
    types = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]
    for i in range(40):
        db.add(models.BloodUnit(
            unit_code=f"BU-{1000 + i}",
            blood_type=random.choice(types),
            component=random.choice(["whole", "rbc", "plasma", "platelets"]),
            expires_at=now + timedelta(days=random.randint(2, 35)),
            status=random.choices(
                ["available", "reserved", "issued", "expired"],
                weights=[8, 2, 2, 1], k=1,
            )[0],
        ))

    # Transport requests
    locs = ["ER", "Ward 4B", "Ward 3A", "Imaging", "OT-2", "Discharge Lobby", "ICU"]
    for _ in range(8):
        f, t = random.sample(locs, 2)
        db.add(models.TransportRequest(
            patient_id=random.choice(patients).id,
            from_location=f, to_location=t,
            requested_at=now - timedelta(minutes=random.randint(2, 180)),
            priority=random.choice(["routine", "urgent", "stat"]),
            status=random.choice(["pending", "dispatched", "completed"]),
            crew=random.choice([None, "Tom & Aisha", "Marco & Lisa", "Elena & Jake"]),
        ))

    # Staff
    staff = [
        ("Anita Park", "nurse", "ICU", "day"),
        ("Marcus Reed", "nurse", "ER", "night"),
        ("Lin Zhao", "tech", "Imaging", "day"),
        ("Olivia Brown", "pharmacist", "Pharmacy", "day"),
        ("Diego Ramirez", "porter", "Transport", "evening"),
        ("Sara Akin", "nurse", "Maternity", "day"),
        ("Henry Cole", "admin", "Billing", "day"),
        ("Naomi Singh", "nurse", "Pediatric Ward", "evening"),
        ("Jacob Patel", "tech", "Lab", "night"),
        ("Mei Tanaka", "nurse", "NICU", "day"),
    ]
    for full_name, role, dept, shift in staff:
        db.add(models.StaffMember(
            full_name=full_name, role=role, department=dept, shift=shift,
            on_duty=random.random() < 0.7,
            email=f"{full_name.lower().replace(' ', '.')}@meditech.org",
        ))

    # Insurance claims linked to issued invoices
    issued_invoices = db.query(models.Invoice).filter(models.Invoice.status == "issued").limit(15).all()
    payers = ["BlueCross", "Aetna", "Cigna", "United Healthcare", "Medicare", "Medicaid"]
    for inv in issued_invoices:
        db.add(models.InsuranceClaim(
            invoice_id=inv.id,
            payer=random.choice(payers),
            submitted_at=inv.issued_at + timedelta(days=1),
            status=random.choice(["submitted", "approved", "denied"]),
            amount=round(inv.total * random.uniform(0.6, 0.95), 2),
        ))

    # Assets
    asset_seed = [
        ("AS-1001", "Phillips MRI 3T", "medical_device", "Imaging Suite 1"),
        ("AS-1002", "GE CT Scanner", "medical_device", "Imaging Suite 2"),
        ("AS-1003", "Stryker Surgical Robot", "medical_device", "OT-2"),
        ("AS-1004", "Patient Monitor #14", "iot", "ICU Bay 3"),
        ("AS-1005", "Ventilator #07", "medical_device", "ICU Bay 1"),
        ("AS-1006", "Defibrillator #03", "medical_device", "ER Trauma 1"),
        ("AS-1007", "Sterilizer Autoclave A", "facility", "Sterile Processing"),
        ("AS-1008", "HVAC Unit West", "facility", "Roof West"),
        ("AS-1009", "Generator Backup-2", "facility", "Basement"),
        ("AS-1010", "Smart Bed #22", "iot", "Ward 4B"),
    ]
    for tag, name, cat, loc in asset_seed:
        db.add(models.Asset(
            tag=tag, name=name, category=cat, location=loc,
            status=random.choice(["operational", "operational", "operational", "maintenance"]),
            last_service_at=now - timedelta(days=random.randint(5, 90)),
            next_service_at=now + timedelta(days=random.randint(7, 120)),
        ))

    # Surgeries
    ot_rows = db.query(models.OperatingTheatre).all()
    for i in range(6):
        db.add(models.Surgery(
            patient_id=random.choice(patients).id,
            surgeon_id=random.choice(doctors).id,
            ot_id=random.choice(ot_rows).id,
            procedure=random.choice([
                "Coronary Bypass", "Appendectomy", "Knee Replacement",
                "Cataract Surgery", "Cholecystectomy", "Hernia Repair",
            ]),
            scheduled_at=now + timedelta(hours=random.randint(1, 72)),
            duration_minutes=random.choice([45, 60, 90, 120, 180]),
            status=random.choice(["scheduled", "scheduled", "in_progress", "completed"]),
        ))

    # Training
    courses = [
        ("HIPAA-101", "HIPAA Refresher", "compliance", 30),
        ("BLS-200", "Basic Life Support", "clinical", 120),
        ("ACLS-300", "Advanced Cardiac Life Support", "clinical", 240),
        ("INF-110", "Infection Control Update", "safety", 45),
        ("FIRE-100", "Fire Safety", "safety", 30),
        ("CYBR-101", "Cybersecurity Awareness", "compliance", 25),
    ]
    for code, title, cat, dur in courses:
        db.add(models.TrainingCourse(code=code, title=title, category=cat, duration_minutes=dur))
    db.flush()

    course_rows = db.query(models.TrainingCourse).all()
    for c in course_rows:
        for learner in ["Anita Park", "Marcus Reed", "Sara Akin", "Naomi Singh"]:
            if random.random() < 0.6:
                db.add(models.CourseCompletion(
                    course_id=c.id, learner=learner,
                    completed_at=now - timedelta(days=random.randint(2, 60)),
                    score=random.randint(78, 100),
                ))

    # Seed isolated dataset for the North tenant
    _seed_north_tenant(db, tenants["north"])
    _seed_v2_extras(db)

    # Referrals
    specialties = ["Cardiology", "Oncology", "Neurology", "Orthopedics",
                   "Endocrinology", "Gastroenterology", "Dermatology"]
    for _ in range(8):
        db.add(models.Referral(
            patient_id=random.choice(patients).id,
            from_provider=random.choice(["Dr. Anil Verma (Riverside Clinic)",
                                          "Dr. Lee (Northside Family)",
                                          "Dr. Patel (City Pediatrics)"]),
            to_specialty=random.choice(specialties),
            reason=random.choice([
                "Persistent symptoms requiring specialist evaluation",
                "Abnormal screening result, please assess",
                "Second opinion requested",
                "Chronic condition follow-up",
            ]),
            created_at=now - timedelta(days=random.randint(0, 14)),
            status=random.choice(["open", "open", "scheduled", "completed"]),
        ))

    db.commit()
