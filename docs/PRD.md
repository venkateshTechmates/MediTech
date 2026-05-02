# Meditech Hospital Web — Product Requirements Document (End-to-End)

> **Source:** every screen in [`Mocks/stitch_meditech_billing_dashboard/`](../Mocks/stitch_meditech_billing_dashboard/) (188 mocks). Each section below documents one mock with its purpose, key UI elements, required data, and route in the implemented app. Brand & visual design: see the source design system at [`meditech/DESIGN.md`](../Mocks/stitch_meditech_billing_dashboard/meditech/DESIGN.md).

---

## 1. Overview

Meditech is a clinical-operations platform for an integrated health system. It covers **clinical care** (admissions, EHR, ED, OR, ICU/NICU, specialty units), **diagnostics & pharmacy** (lab, imaging, blood bank, pharmacy, prescriptions), **operations** (beds, transport, sterile processing, facilities, security, infection control), **finance & revenue cycle** (billing, claims, audit, payer contracts, procurement), **workforce & compliance** (HR, credentialing, training, peer review, policy), **AI & research** (model governance, clinical trials, IRB), **population & community health** (analytics, SDOH, outreach), **patient-facing portals** (mobile dashboard, records, appointments, post-care), and **implementation/launch** tooling.

### Personas

- **Hospital Administrator** — Executive, operations, finance dashboards.
- **Department Chief** — Specialty command centers (Cardiology, NICU, OR, etc.).
- **Attending / Resident Physician** — EHR, orders, rounding, consults.
- **Nurse / Charge Nurse** — Vitals, MAR, huddle, transport, bed turn.
- **ED Physician** — Triage, trauma, urgent alerts.
- **Surgeon** — OR command, robotics, sterile logistics.
- **Pharmacist** — Inventory, dispensing, supply chain.
- **Lab Tech** — LIS, accessioning, results.
- **Radiologist** — Worklist, modality, asset management.
- **Bioethics Committee** — End-of-life consults, palliative.
- **Care Coordinator** — Referrals, transport, transitions.
- **Billing / Coding Specialist** — Invoices, RCM, denials, coding.
- **Payer Contract Manager** — Reimbursement, contract compliance.
- **HR / Credentialing** — Recruitment, credentialing, onboarding.
- **Compliance / Legal** — HIPAA, JCAHO, policy, risk.
- **AI Engineer / Data Scientist** — Model performance, retraining, audit.
- **Clinical Researcher / IRB** — Trials, enrollment, IRB oversight.
- **Public Health Officer** — Population, SDOH, outreach.
- **Patient / Family** — Mobile portal, records, post-care, family tracker.
- **Launch / Hyper-care Lead** — Go-live, readiness, steady-state.
- **External Partner** — Community partner portal, agency onboarding.

### Tech stack (current implementation)

- **Frontend** — React 18 + Vite + Tailwind + React Router + axios. Fully wired pages for ~25 highest-traffic mocks; 150+ remaining mocks reachable via the `/m/:slug` shell that auto-binds to backend feeds; 188 mocks indexed and searchable at `/modules`.
- **Backend** — FastAPI + SQLAlchemy 2 + Pydantic v2 + SQLite. ~24 ORM tables. `/api` REST. Auth: stdlib pbkdf2 + HMAC-signed bearer tokens (`/api/auth/register`, `/login`, `/me`).
- **Storage** — `backend/meditech.db`. Idempotent seed.
- **Run locally** — `uvicorn app.main:app --reload --port 8000` and `npm run dev` (port 5173, proxies `/api`).

---

## 2. Information Architecture

Sidebar groups (collapsible):

1. **Overview** — `/` (Dashboard), `/operations` (Operations Hub)
2. **Clinical** — Patients, Appointments, Beds & Wards, ER Triage, OR / Surgeries, Patient Transport
3. **Diagnostics & Rx** — Lab Orders, Pharmacy, Prescriptions, Blood Bank
4. **Finance** — Finance Dashboard, Invoices, Insurance Claims
5. **Workforce** — Staff Directory, Training, Messages
6. **Resources** — Assets & Devices, Referrals, Specialty Units, **All Modules** (catalog)

Generic shell route: **`/m/:slug`** — every mock not yet upgraded to a custom page is rendered via `ModuleShell.jsx` bound to the appropriate backend data feed.

---

## 3. Data Model (live SQLite tables)

| Table | Key fields |
| --- | --- |
| `users` | email, password_hash, full_name, role, tenant_id |
| `doctors` | full_name, specialty, email |
| `staff_members` | full_name, role, department, shift, on_duty |
| `patients` | mrn, first/last, dob, gender, status, ward, room, attending_id, notes |
| `wards`, `beds` | name, kind, capacity / code, status, patient_id |
| `operating_theatres` | code, status, current_doctor_id, current_procedure |
| `surgeries` | patient, surgeon, OT, procedure, scheduled_at, duration, status |
| `appointments` | patient, doctor, scheduled_at, reason, status |
| `er_visits` | patient, arrival_at, triage_level (1–5), chief_complaint, status |
| `lab_orders` | patient, doctor, test_name, panel, priority, status, result_summary |
| `pharmacy_items` | sku, name, form, strength, on_hand, reorder_level, unit_price |
| `prescriptions` + `prescription_items` | patient, doctor, items + dose/frequency/duration |
| `clinical_notes` | patient, author, kind (progress/consult/discharge), body |
| `vitals` | patient, ts, hr, bp, spo2, temp_c, resp_rate |
| `messages` | sender, recipient, body, read |
| `blood_units` | type, component, expires_at, status |
| `transport_requests` | patient, from→to, priority, crew, status |
| `invoices` + `invoice_items` | patient, items, subtotal, tax, total, status, payment_method |
| `insurance_claims` | invoice, payer, amount, status |
| `assets` | tag, name, category (medical_device/iot/facility), location, status, service dates |
| `training_courses` + `course_completions` | code, title, category, score, learner |
| `referrals` | patient, from_provider, to_specialty, reason, status |
| `events` | ts, category (clinical/diagnostics/finance/operations), title, body |

---

## 4. Module Catalog — End-to-End Per-Screen Specification

Every mock in the source library is documented below. **Status legend**:

- 🟢 **Live** — fully implemented page with custom UI and CRUD.
- 🔵 **Shell** — reachable at `/m/<slug>` via the generic `ModuleShell` rendering live backend data appropriate to that module's domain.
- ⚪ **Reserved** — IA placeholder; data feed identified, specialty layer to be added when prioritized.

---

### 4.A — Overview & Cross-Departmental

#### 4.A.1 dashboard_overview 🟢 `/`
**Purpose**: Hospital-wide single-pane overview.
**Mock signals**: Hospital Overview, OT Util 78%, Bed Occupancy 74%, Revenue $124.5k, Status & Availability, Recent Activity, Facility Insights.
**Required**: KPI tiles (OT util, bed occupancy, revenue today), OT status grid, activity feed, 12-day revenue trend, ER avg wait, active staff count.
**Data**: `dashboard/summary` aggregates across patients, OTs, invoices, events.

#### 4.A.2 hospital_operations_dashboard 🟢 `/operations`
**Purpose**: Live cross-departmental operations command.
**Mock signals**: Operational Overview, 1284 patients, 82% / 94%, 42 mins.
**Required**: 8 click-through tiles (beds occupied, ER waiting, lab pending, transport pending, staff on duty, blood units, open claims, pending revenue), live activity feed.
**Data**: rolls up `wards`, `er_visits`, `lab_orders`, `transport_requests`, `staff_members`, `blood_units`, `insurance_claims`, `invoices`.

#### 4.A.3 executive_leadership_dashboard 🔵 `/m/executive_leadership_dashboard`
**Mock signals**: Health System Scorecard, Operating Margin vs. Patient Volume, Efficiency Rankings, Facility Utilization Overview.
**Required**: System-level scorecard (operating margin, patient volume, efficiency ranking by site, facility utilization), shell renders dashboard summary + billing summary.

#### 4.A.4 hospital_flow_analytics 🔵
**Mock signals**: Patient Flow Analytics, Avg LOS, ED-to-Inpatient Boarding, Bed Turnover Rate, Discharge Velocity, Bottleneck Alerts.
**Required**: Throughput trend chart, LOS histogram, ED boarding time, turnover rate, discharge velocity by ward, bottleneck list.

#### 4.A.5 operational_efficiency_cost_analysis 🔵
**Mock signals**: Operational Efficiency & Cost Report, Cost per Patient Encounter, Resource Utilization, Cost Optimization Opportunities, Staffing Cost vs. Patient Volume.
**Required**: Cost-per-encounter chart, resource utilization grid, opportunities list, staffing cost vs. volume scatter.

#### 4.A.6 predictive_health_intelligence_dashboard 🔵
**Mock signals**: Predictive Health Insights, Ecosystem Health Score, Early Warning Distribution, Top Departmental Risks, Predictive Accuracy.
**Required**: Composite health score, early warning distribution, top dept risks, model accuracy KPIs.

#### 4.A.7 enterprise_system_status_performance 🔵
**Mock signals**: Ecosystem Launch Health, Module Uptime, Recently Resolved, Active User Sessions, Server Load (24h), Response Time (ms).
**Required**: Module uptime grid, incident list, active sessions, server load timeline, response-time gauge.

---

### 4.B — Patient Lifecycle & EHR

#### 4.B.1 patient_profile_ehr 🟢 `/patients/:id`
**Mock signals**: Eleanor Vance, Clinical Timeline, Quick Actions, Care Team.
**Required**: Demographics card, latest vitals card, status & ward, attending, admitted/discharged dates, **tabs**: Overview, Vitals (last 48), Notes (add/list), Labs, Prescriptions, Invoices.
**Data**: `patients/:id`, `ehr/patients/:id/notes` & `/vitals`, `lab/orders?patient_id`, `prescriptions?patient_id`.

#### 4.B.2 admit_patient_workflow 🟢 `/patients/new`
**Mock signals**: Admit Patient, Floor 4 Ward Selection, Required Documents, Admission Details.
**Required**: Multi-step admission form (demographics, ward/room selection, attending, notes), auto-MRN if blank, emits `admission` event.

#### 4.B.3 admissions_transfer_command_center 🔵
**Mock signals**: Transfer Request Queue, Real-Time Bed Capacity (ICU/PCU/Med-Surg), Live Logistics, Critical Alerts.
**Required**: Inbound transfer queue, live bed capacity by unit, logistics feed, alert banner. Shell currently lists active patients by status.

#### 4.B.4 ipd_bed_management 🟢 `/beds`
**Mock signals**: Bed Management Dashboard, Ward Overview, Current Admissions, Pending Admissions.
**Required**: KPI tiles (total/occupied/available/cleaning), per-ward utilization bars, bed grid with assign/release/mark-ready actions.

#### 4.B.5 opd_management 🔵
**Mock signals**: OPD Dashboard, 248/42/158 metrics, Today's Schedule, Quick Actions, Department Load, On Duty.
**Required**: OPD queue counts, today's appointment list, quick-action shortcuts (admit, register, refer), per-dept load, on-duty staff. Shell renders today's appointments.

#### 4.B.6 patient_discharge_workflow 🔵
**Mock signals**: Sarah J. Williams, Discharge Progress, Pharmacy Checklist.
**Required**: Discharge progress checklist (orders complete, education done, prescriptions ready, transport arranged, billing finalized), pharmacy reconciliation, sign-out attestation.

#### 4.B.7 patient_discharge_summary 🔵
**Mock signals**: Eleanor Vance 68F, Admission Context, Hospital Course & Procedures, Discharge Medications, Scheduled Follow-ups.
**Required**: Printable summary: admission context, course, procedures, discharge meds, follow-up appointments. Shell renders discharged patients.

#### 4.B.8 patient_dashboard_overview 🔵
**Mock signals**: Good morning Alex, Upcoming Appointments, Annual Physical, Dermatology Follow-up, Health Vitals, Outstanding, Recent Lab Highlights.
**Required**: Patient-facing dashboard (greeting, upcoming visits, health vitals, outstanding balance, recent labs).

#### 4.B.9 diagnosis_consultation_workspace 🔵
**Mock signals**: Robert Harrison, Clinical Notes, ICD-10 Diagnosis, Order Set, Reference History.
**Required**: Active patient context; SOAP/clinical-notes editor; ICD-10 search; order-set picker; reference-history sidebar.

#### 4.B.10 patient_diagnostics 🔵
**Mock signals**: Diagnostics Dashboard, Test Results, Imaging Orders.
**Required**: Patient-centric diagnostic timeline (labs + imaging unified). Shell uses `lab/orders`.

#### 4.B.11 care_team_huddle 🔵
**Mock signals**: Team Huddle, Team on Shift, Risk Watchlist, Huddle Notes.
**Required**: Day-shift huddle: assigned team, watchlist patients (high-risk), shared notes editor.

#### 4.B.12 patient_vital_monitor 🔵
**Mock signals**: Elena Rodriguez, Monitoring Trend.
**Required**: Single-patient continuous monitoring view: HR, BP, SpO2, temp, RR with trend lines.

#### 4.B.13 patient_vital_monitor_v2 🔵
**Mock signals**: Robert J. Sterling, Heart Rate, BP, SpO2, Temp, Resp Rate, Clinical Insights.
**Required**: Mobile-optimized vital monitor with AI clinical insight callouts.

#### 4.B.14 mobile_patient_risk_profile 🔵
**Mock signals**: Risk Attribution, 24h Risk Evolution, Vital Signals.
**Required**: Mobile risk profile: attribution (top contributing factors), 24h risk score evolution, current vitals.

#### 4.B.15 patient_ai_risk_analysis_profile 🔵
**Mock signals**: AI Risk Profile, Predictive Timeline, AI-Suggested Interventions, Risk Attribution.
**Required**: AI deep-dive: predictive timeline, suggested interventions with rationale, factor attribution chart.

#### 4.B.16 family_patient_care_tracker 🔵
**Mock signals**: Alex Johnson, Family Health Summary, Current Status, Ask a Nurse, Today's Timeline, Schedule a Visit.
**Required**: Family-facing tracker: status badge, today's timeline, ask-a-nurse chat, visit scheduling.

#### 4.B.17 daily_schedule 🔵
**Mock signals**: Daily Schedule, Cardiology Wing B, Eleanor Shellstrop, Arthur Dent.
**Required**: Mobile clinician day-list grouped by ward/wing.

#### 4.B.18 doctor_schedule_calendar 🔵
**Mock signals**: Schedule Overview, Queue.
**Required**: Calendar view of doctor's appointments, drag-to-reschedule, queue widget.

#### 4.B.19 patient_appointment_booking 🔵
**Mock signals**: Book New Appointment, Select Department & Specialist, Schedule Availability, Conflict Check.
**Required**: Department/specialty picker → availability grid → confirm with conflict check.

#### 4.B.20 my_appointments_booking 🔵
**Mock signals**: My Appointments, Upcoming Visits, Dr. Sarah Mitchell, Book New, Virtual Care Anytime, Past Visits.
**Required**: Patient-facing list (upcoming/past), book-new CTA, virtual care entry point.

#### 4.B.21 prescription_writer 🟢 `/prescriptions`
**Mock signals**: Eleanor Rodriguez (mobile-style prescription writer).
**Required**: Multi-line Rx writer: patient, prescribing doctor, drug from pharmacy catalog, dose/frequency/duration, dispense action that decrements `pharmacy_items.on_hand`.

#### 4.B.22 internal_medicine_rounding_hub 🔵
**Mock signals**: Digital Rounding, Assigned Patients, Rapid SOAP Entry, Med Reconciliation, D/C Planning.
**Required**: Rounding worklist of assigned patients, inline SOAP entry, med-rec table, discharge planning checklist.

---

### 4.C — Emergency, Trauma & Urgent

#### 4.C.1 er_triage_mission_control 🟢 `/er`
**Mock signals**: ER Mission Control, Inbound Arrivals, Active Patient Board, Unit Status Visualization (Trauma Resus, Bays 01-12), Volume Trends.
**Required**: 5-level triage queue (L1 Resus → L5 Non-urgent), color coded; create visit; assign doctor; transition status (waiting → in_treatment → admitted/discharged); volume trends.

#### 4.C.2 pediatric_er_mission_control 🔵
**Mock signals**: Pediatric Triage Center, Inbound EMS & Direct Arrivals, Ready for Bed, PAT Quick Screen, Age-Specific Normals, Critical Equipment.
**Required**: Pediatric Assessment Triangle screen, age-normalized vitals, equipment readiness panel.

#### 4.C.3 pediatric_emergency_mission_control 🔵
**Mock signals**: Pediatric Assessment Triangle (PAT), Broselow Reference, Play Therapy, Active Vital Trends.
**Required**: PAT card, Broselow weight reference, play therapy assignment, vital trends per child.

#### 4.C.4 trauma_room_management 🔵
**Mock signals**: Critical Care Mgmt Bay 04, Trauma Primary Survey, Imaging & Blood Orders, Active Intervention Log, Trauma Team Status.
**Required**: ATLS primary-survey checklist (ABCDE), urgent imaging/blood requests, intervention log, team roster.

#### 4.C.5 trauma_team_coordination 🔵
**Mock signals**: Case #TR-8821, EMS Patch Notes, Active Roster.
**Required**: Single-case page: EMS patch report, active roster with roles, ETA & bay assignment.

#### 4.C.6 urgent_trauma_alert_surgeon_view 🔵
**Mock signals**: Grade 4 Liver Laceration, Inbound Vitals, Pre-hospital Interventions.
**Required**: Surgeon push-alert view: case summary, inbound vitals stream, pre-hospital interventions, accept/decline.

#### 4.C.7 urgent_clinical_alerts 🔵
**Mock signals**: Clinical Alerts, K+ 2.8, Code Blue Support, BP 190/110, Imaging Ready.
**Required**: Mobile alert feed by severity, swipe to ack/escalate.

#### 4.C.8 urgent_ai_clinical_alerts 🔵
**Mock signals**: Predictive Risk Feed, Sepsis Risk Detected, 30-Day Readmission Risk, Severe Hypoglycemia.
**Required**: AI predictive alerts feed with rationale link.

---

### 4.D — Surgical & OR

#### 4.D.1 surgical_suite_or_command_center_1 🔵
**Mock signals**: Surgical Suite & Perioperative Control, Staff Huddle, PACU Tracking, Cardiovascular, Orthopedic, Suite Cleanup & Turnover, Sterile Kits, Upcoming Shift.
**Required**: OR-by-OR live status with surgeon/procedure/anesthesia, PACU board, turnover tracker, sterile-kit readiness.

#### 4.D.2 surgical_suite_or_command_center_2 🔵
**Mock signals**: OR Command Center, Staff Assignment Matrix, System Telemetry.
**Required**: Variant: matrix of staff vs ORs, telemetry tile per device.

#### 4.D.3 surgical_operations_hub 🔵
**Mock signals**: Operating Room Status, Robotics Telemetry (OR 03), Active Anesthesia (OR 01), Upcoming Cases.
**Required**: Wired to `/surgeries`; status grid + telemetry placeholder + anesthesia panel + upcoming queue.

#### 4.D.4 surgical_robotics_suite 🔵
**Mock signals**: Surgical Robot Telemetry, Arm Performance Telemetry, Pre-Op Calibration, Instrument Usage History, Service Schedule.
**Required**: Robot performance telemetry, calibration checklist, instrument history, service schedule.

#### 4.D.5 sterile_processing_hub 🔵
**Mock signals**: Sterile Processing Command, OR Demand & Delivery Schedule, Biological Indicators (BI) Monitoring, Active Tray Assembly.
**Required**: SPD command: OR demand pipeline, BI test status, tray assembly progress.

#### 4.D.6 sterile_processing_surgical_logistics 🔵
**Mock signals**: Surgical Logistics Command, Autoclave Status, Tomorrow's Shortages, Active Tray Lifecycle, Recent QR Activity Log.
**Required**: Autoclave live status, shortage forecast, tray lifecycle Gantt, QR-scan activity log.

#### 4.D.7 sterile_processing_surgical_logistics_hub_1 🔵
**Required**: Adds Surgery Alerts, Tray Assembly Progress, Sterile Storage Capacity, Instrumentation Flow, Precision Instrumentation Tracking.

#### 4.D.8 sterile_processing_surgical_logistics_hub_2 🔵
**Required**: Variant: Operational Flow Analysis (24h), Zone Capacity.

---

### 4.E — Diagnostics, Lab & Imaging

#### 4.E.1 lab_order_management 🟢 `/lab`
**Mock signals**: Laboratory Information System, Active Orders, Blood Chemistry Detail.
**Required**: Order tests (test name, panel, priority), filter by status/panel, collect, result with summary + flag, decrement source orders.

#### 4.E.2 lab_specimen_tracking_accessioning 🔵
**Mock signals**: Accessioning Workspace, Sample Reception, Integrity Check #SP-99281-B, Active Processing Queue, Pending Collection, Protocol Reference.
**Required**: Accessioning desk: barcode-scan reception, integrity check form, processing queue, pending collection, protocol reference panel.

#### 4.E.3 laboratory_information_system_lis_dashboard 🔵
**Mock signals**: Laboratory Command Center, Section Performance, Critical Value Alerts (3), Inventory Alerts, QC Monitoring (Levey-Jennings), Recent Activity.
**Required**: Lab director's view: section throughput, critical value alerts, reagent inventory, Levey-Jennings QC charts, activity feed.

#### 4.E.4 radiology_diagnostic_worklist 🔵
**Mock signals**: Assigned Worklist, Rodriguez Luis, Radiology Report.
**Required**: Per-radiologist worklist with study links, report editor with templates.

#### 4.E.5 radiology_asset_modality_management 🔵
**Mock signals**: Modality & Asset Management, MRI Scanner 01, CT Scanner 04, X-Ray Suite B, Live Study Schedule, Technician Roster, Patient Throughput.
**Required**: Per-modality status (MRI/CT/X-ray), live study schedule, tech roster, throughput chart.

#### 4.E.6 health_records_lab_results 🔵
**Mock signals**: Health Records, Recent Lab Results, Understanding Your Lipid Panel, Imaging & Scans.
**Required**: Patient-facing results page with plain-language explainers and imaging gallery.

#### 4.E.7 mobile_results_viewer 🔵
**Mock signals**: Diagnostics Results, multiple patient names.
**Required**: Mobile per-clinician inbox of results pending acknowledgment.

#### 4.E.8 blood_bank_management_dashboard 🟢 `/blood-bank`
**Mock signals**: Blood Bank Management, Critical Low Alert, Inbound Shipments, Real-Time Inventory, Recent Transfusions.
**Required**: Per-blood-type tile with available count (red <3), unit table with expiry/component/status, filter UI.

---

### 4.F — Pharmacy, Supply & Procurement

#### 4.F.1 pharmacy_inventory 🟢 `/pharmacy`
**Mock signals**: Pharmacy Inventory, 1284/12/452/28 KPIs, Inventory Master List, Low Stock Alerts, Recent History.
**Required**: SKU search, low-stock filter, +/− stock adjustments, KPI tiles (total SKUs, low stock, this-week dispensed, expiring soon).

#### 4.F.2 pharmacy_stock_management 🔵
**Mock signals**: Pharmacy & Stock Management, Inventory Overview, Prescription Queue, Stock Optimization.
**Required**: Inventory overview + outstanding Rx queue + stock-optimization suggestions.

#### 4.F.3 pharmacy_supply_chain_hub 🔵
**Mock signals**: Pharmacy Supply Chain, 24 Items / 142 Pending / 89 SKUs / Grade A+, Cold Chain Real-Time Logs, Controlled Inventory.
**Required**: Pending-orders KPI, cold-chain temperature log, controlled-substance ledger, vendor grade.

#### 4.F.4 supply_chain_procurement_hub 🔵
**Mock signals**: Supply Chain Hub, Critical Shortages, Inventory Analytics: High-Burn Consumables, Active Procurement & Vendor Health, Unit Distribution Map.
**Required**: Cross-hospital procurement: shortage queue, high-burn analytics, vendor health, unit distribution.

#### 4.F.5 strategic_procurement_hub 🔵
**Mock signals**: Surgical Implant Management, Contract Performance Analysis, Priority Actions, High-Value Implant Inventory.
**Required**: Implant catalog, contract performance KPI, priority action queue.

#### 4.F.6 vendor_relations_sla_management_hub 🔵
**Mock signals**: Vendor Performance & SLAs, Vendor Performance Tracker, Renewal Roadmap, Network Footprint.
**Required**: Vendor scorecards (SLA compliance, on-time delivery), renewal calendar, network map.

#### 4.F.7 dietary_nutrition_services 🔵
**Mock signals**: Nutrition Control Center, Active Ward Status: North Wing, Lunch Service Flow.
**Required**: Per-ward diet orders, service-flow Gantt for current meal window.

#### 4.F.8 dietary_nutrition_services_hub 🔵
**Mock signals**: Dietary & Nutrition Command, 142/28/54/12, Active Diet Orders, Tray Delivery Status.
**Required**: KPI strip + active orders table + tray delivery tracker.

---

### 4.G — Specialty Units

#### 4.G.1 cardiology_care_center 🔵
**Required**: Live EKG, heart-failure risk stratification, echo comparison, high-priority unit census.

#### 4.G.2 cardiology_telemetry_command_center 🔵
**Required**: Live telemetry stream, 12h vitals summary, intervention queue, cardiac-rehab progress, arrhythmia log.

#### 4.G.3 cardiology_compliance_deep_dive 🔵
**Required**: Department health KPI, compliance trend, clinician certification status.

#### 4.G.4 neurology_stroke_center 🔵
**Required**: Live code-stroke patient panel, neuroimaging queue, ICU EEG monitor view, NIHSS scoring.

#### 4.G.5 acute_neurology_stroke_mission_control_1 🔵
**Required**: Time-since-LKW timer, tPA/TNK protocol checklist, real-time neuro-telemetry.

#### 4.G.6 acute_neurology_stroke_mission_control_2 🔵
**Required**: Adds patient details (DOE Jonathan M64), Neuro Team Alpha, Active Neuro-Telemetry, Regional Stroke Center Availability.

#### 4.G.7 oncology_clinical_suite 🔵
**Required**: Longitudinal staging & biomarkers, chemo scheduler, tumor board collaboration.

#### 4.G.8 oncology_infusion_command_hub_1 🔵
**Required**: Infusion chair occupancy, pharmacy queue, treatment lifecycle, tumor board, radiation sync.

#### 4.G.9 oncology_infusion_command_hub_2 🔵
**Required**: Active treatment timeline, real-time infusion monitoring, Linac-1 schedule.

#### 4.G.10 pediatric_oncology_specialty_care_hub 🔵
**Required**: Pediatric vitals, chemo protocol tracking, child-life support, care coordination, comfort tracking.

#### 4.G.11 pediatric_health_center 🔵
**Required**: Liam Henderson PH-2944-B, growth velocity chart, immunization schedule, milestone progress, observations.

#### 4.G.12 neonatal_icu_nicu_command_center_1 🔵
**Required**: NICU central telemetry, priority telemetry by acuity, family connection portal, transport teams, throughput.

#### 4.G.13 neonatal_icu_nicu_command_center_2 🔵
**Required**: Acuity Level 1-2 priority telemetry, throughput trends, family connection, transport coordination.

#### 4.G.14 nicu_command_center 🔵
**Required**: Per-isolette telemetry (A-102, B-204), developmental milestones, integrated feeding/med schedule, family portal activity, post-to-portal.

#### 4.G.15 nicu_family_connection_portal 🔵
**Required**: Family-facing: today's milestone, growth progress, feeding log, care team, latest vitals.

#### 4.G.16 maternity_l_d_command_center 🔵
**Required**: Labor & delivery tracking, NICU risk alerts, staffing grid, postpartum & pairing status.

#### 4.G.17 nephrology_dialysis_suite 🔵
**Required**: Live telemetry by sector, upcoming sessions, unit efficiency, lab trends, electrolyte profile.

#### 4.G.18 nephrology_dialysis_command_center_1 🔵
**Required**: Active treatment bay status, acute ICU dialysis queue, technician team, daily unit adequacy.

#### 4.G.19 nephrology_dialysis_command_center_2 🔵
**Required**: Bay status, Kt/V adequacy trends, ICU queue, consumables level.

#### 4.G.20 transplant_coordination_center 🔵
**Required**: Top KPIs (24/7/142/892), live procurement logistics, urgent notifications.

#### 4.G.21 transplant_coordination_procurement_hub_1 🔵
**Required**: Cold ischemia timers per organ, regional logistics map, active matching queue.

#### 4.G.22 transplant_coordination_procurement_hub_2 🔵
**Required**: Active transport logistics, donor-recipient matching, national registry lookup, rejection-risk score, queue dynamics.

#### 4.G.23 behavioral_health_portal 🔵
**Required**: Patient assessment (Elena Rodriguez), current status, psychometric tracking.

#### 4.G.24 behavioral_health_psychiatry_workspace 🔵
**Required**: Single-patient psychiatry view: scoring trends, crisis interventions, med & biometric sync, care plan.

#### 4.G.25 geriatric_care_long_term_management 🔵
**Required**: Fall-risk heatmap by ward, polypharmacy review, cognitive assessment trends, ADL scorecards, recent assessments.

#### 4.G.26 rehabilitation_care_suite 🔵
**Required**: Active utilizations, outcome measures, dynamic exercise builder, equipment utilization, upcoming appointments.

#### 4.G.27 pt_rehabilitation_command_center 🔵
**Required**: Gait analysis & mobility progression, FIM scoring trends, equipment hub, milestones.

#### 4.G.28 genomic_medicine_lab 🔵
**Required**: Per-patient genomic workspace, variant track visualization, pathogenicity ranking, targeted therapy matching.

#### 4.G.29 genomic_medicine_precision_care_hub_1 🔵
**Required**: Patient genomic profile, structural variant heatmap, recommended trials, therapy matching.

#### 4.G.30 genomic_medicine_precision_care_hub_2 🔵
**Required**: Pathogenicity rankings, AI-targeted therapies, sequence read depth, trial matching, somatic burden, MSI status, actionable insights.

#### 4.G.31 bioethics_palliative_care 🔵
**Required**: Patient management, palliative consult, clinical-ethics summary, DNR status, legal docs, care-goals timeline, ethics risk analysis, IDT roster.

#### 4.G.32 bioethics_palliative_care_command_hub 🔵
**Required**: Secure ethics workspace, critical consultations queue, palliative trackers, regulatory frameworks, audit logs.

#### 4.G.33 bioethics_ethics_consultation_workspace 🔵
**Required**: Single ethics review: identification, advance directives, IDT discussion, regulatory library, committee status.

#### 4.G.34 telehealth_remote_monitoring_hub 🔵
**Required**: Critical vital alerts, virtual visit schedule, patient remote stream tile.

#### 4.G.35 virtual_care_station 🔵
**Required**: Live monitoring view + clinical records side-by-side for the active virtual visit.

#### 4.G.36 home_health_management 🔵
**Required**: Morning clinical route, live GPS tracking, wound-care AI assist, today's patient schedule.

#### 4.G.37 home_health_remote_nursing_hub 🔵
**Required**: Live nurse fleet tracking, urgent queue per nurse, PROM feed.

---

### 4.H — Operations & Logistics

#### 4.H.1 patient_transport_logistics 🟢 `/transport`
**Required**: Active request queue, porter availability, request → dispatch (with crew) → complete; priority chips (routine/urgent/stat).

#### 4.H.2 transport_dispatch_mobile 🔵
**Required**: STAT alert, live dispatch list, floor map view, team management.

#### 4.H.3 transport_staff_mobile_dashboard 🔵
**Required**: My active task, floor map, upcoming queue.

#### 4.H.4 staffing_equilibrium_command_center 🔵
**Required**: 48h predictive capacity variance, burnout heatmap, ward equilibrium status, open-shift bidding, agency utilization.

#### 4.H.5 regional_bed_command_center 🔵
**Required**: Surge forecast, per-facility bed breakdown, live transfer logistics, regional coverage map.

#### 4.H.6 regional_capacity_transfer_command 🔵
**Required**: Inbound logistics, network bed utilization, active transfer pipeline.

#### 4.H.7 global_logistics_referral_map 🔵
**Required**: Regional overview map, fleet utilization, real-time feed, regional bottlenecks.

#### 4.H.8 facility_asset_management 🟢 `/assets`
**Required**: Critical equipment list, maintenance queue, facility location overview, service schedule columns.

#### 4.H.9 facility_maintenance_mobile 🔵
**Required**: Active tasks (MRI cooling, HVAC, LED), task detail screen.

#### 4.H.10 clinical_engineering_asset_management 🔵
**Required**: Real-time performance, critical alerts, asset inventory, calibration & maintenance schedule, team availability.

#### 4.H.11 medical_device_iot_monitoring 🔵
**Required**: Hardware fleet, network topology, alert registry.

#### 4.H.12 environmental_services_hospitality_command 🔵
**Required**: Active bed status (north wing), staff heatmap, linen inventory, turnaround performance, imminent discharges & cleaning queue.

#### 4.H.13 environmental_services_hospitality_hub 🔵
**Required**: Bed-turn dashboard by floor, turnaround efficiency, on-call staff, pending discharges, inventory alerts.

#### 4.H.14 security_surveillance_command 🔵
**Required**: CODE BLUE banner, unauthorized access, parking capacity, surveillance grid, RTLS equipment tracking, access control logs.

#### 4.H.15 security_surveillance_command_hub_1 🔵
**Required**: Macro-view map, active 'Code' logs, critical assets, team status, mission comms.

#### 4.H.16 security_surveillance_command_hub_2 🔵
**Required**: Facility macro-view (Level 4), code logs.

#### 4.H.17 infection_control_mission_control 🔵
**Required**: Hygiene compliance, active HAIs, CLABSI rate, MRSA screening, HAI incidence trend, unit compliance.

#### 4.H.18 infection_control_bio_surveillance_hub_1 🔵
**Required**: Epidemiological surveillance, prevalence heatmap, hygiene compliance, antibiotic stewardship, contact tracing, regional outbreak watchlist.

#### 4.H.19 infection_control_bio_surveillance_hub_2 🔵
**Required**: Active infection heatmap, hygiene compliance, HAI log.

#### 4.H.20 integrations_interoperability_hub 🔵
**Required**: Data flow volume, system connectivity status, integration logs.

#### 4.H.21 api_developer_management 🔵
**Required**: Active API keys, documentation links, webhooks, rate control, real-time events.

#### 4.H.22 cybersecurity_threat_intelligence 🔵
**Required**: Access-attempt heatmap (geo), anomalous activity alerts, encryption status, patch compliance, external threat intel feed.

---

### 4.I — Finance & Revenue Cycle

#### 4.I.1 billing_finance 🟢 `/billing`
**Required**: KPI tiles (revenue today, pending, FYTD collected, claims), 6-month revenue-vs-expense bars, payment-method breakdown.

#### 4.I.2 billing_invoices 🟢 `/billing/invoices`, `/billing/invoices/:id`
**Required**: List, search; detail with line items, subtotal/tax/total, mark-paid with method picker; new-invoice multi-line form.

#### 4.I.3 billing_payments_mobile 🔵
**Required**: Mobile balance card ($1240.50), insurance details, recent invoices, payment history.

#### 4.I.4 billing_insurance_management 🟢 `/claims`
**Required**: Primary insurance, recent activity, active claims, secondary coverage. Implemented with submit/approve/deny/mark-paid actions.

#### 4.I.5 payer_insurance_contract_workspace 🔵
**Required**: Active payers (United, Aetna, Cigna), contract compliance per payer, procedure reimbursement rates table.

#### 4.I.6 revenue_cycle_intelligence 🔵
**Required**: Payer mix analytics, denial hotspots, denial workflow, pre-submission scrubbing, billing intelligence.

#### 4.I.7 revenue_cycle_performance_analytics 🔵
**Required**: Billing vs collections, payer mix, revenue by department, KPI benchmarking.

#### 4.I.8 financial_auditing_revenue_cycle 🔵
**Required**: Revenue vs collection trends, disputed claims, transaction ledger.

#### 4.I.9 financial_transaction_audit_deep_dive 🔵
**Required**: Single-period drill: $14.28M, 98.42% accuracy, 24 active disputes, transaction filter & export.

#### 4.I.10 medical_coding_documentation 🔵
**Required**: Coding workspace: clinical records pane, AI suggestions (DRG/ICD), assigned codes form.

---

### 4.J — Workforce, Training & Compliance

#### 4.J.1 staff_resource_management_1 🟢 `/staff`
**Required**: Coordination hub, staff directory, shift schedule. Implemented: doctors grid + filterable staff table.

#### 4.J.2 staff_resource_management_2 🔵
**Required**: Staffing operations, employee directory, shift planning, smart auto-scheduler, coverage timeline.

#### 4.J.3 staff_resource_documentation_center 🔵
**Required**: Launch-day cheat sheet, knowledge repository, super-users, FAQs.

#### 4.J.4 human_resources_credentialing_hub_1 🔵
**Required**: Recruitment funnel, critical openings, shift equilibrium heatmap, credentialing status, onboarding pipeline.

#### 4.J.5 human_resources_credentialing_hub_2 🔵
**Required**: Surgeon/Pharmacist recruitment funnel, credentialing, onboarding & provisioning pipeline.

#### 4.J.6 human_resources_staffing_hub 🔵
**Required**: KPIs (1248/18/1:4.2), recruitment funnel, credentialing lifecycle, departmental staffing equilibrium.

#### 4.J.7 medical_staff_credentialing 🔵
**Required**: Credentialing & privileging pipeline, ongoing performance review, board certification alerts.

#### 4.J.8 staff_compliance_training_hub 🟢 `/training`
**Required**: Compliance overview KPIs, action required, certificates. Implemented: course catalog with completion stats and avg score.

#### 4.J.9 active_training_module_hipaa_refresher 🔵
**Required**: Single-course player: PHI definitions, content modules, key takeaways.

#### 4.J.10 course_completion_certificate 🔵
**Required**: Printable cert preview with metadata.

#### 4.J.11 manager_approval_training_certifications 🔵
**Required**: Manager approval queue: queue health, budget utilization, course list (ATLS, Pediatric Echo, MRI Training).

#### 4.J.12 meditech_staff_orientation_onboarding 🔵
**Required**: Welcome page, getting started, role-specific guides (For Doctors / For Nurses), what's new, help.

#### 4.J.13 medical_education_residency_portal 🔵
**Required**: Resident performance: rotation schedule, logbook summary, latest feedback, procedural log, board review library, surgical competency level.

#### 4.J.14 policy_protocol_library 🔵
**Required**: Pending acks, library health, active protocols, departmental compliance.

#### 4.J.15 clinical_knowledge_documentation_hub 🔵
**Required**: SOP library (Post-Op Critical Care, Biohazard, Pediatric Triage), data governance, tutorials, policy updates.

#### 4.J.16 clinical_quality_peer_review_hub 🔵
**Required**: M&M trends, RCA tracking, active case review, secure peer feedback, QI initiatives.

#### 4.J.17 clinical_advisory_feedback_portal 🔵
**Required**: AI false-positive review: EHR context, lab trends, model name, feedback annotation form.

#### 4.J.18 patient_safety_quality_hub 🔵
**Required**: Safety overview, incident trends, active incident queue, peer review activity, RCA root-cause map.

#### 4.J.19 safety_quality_command 🔵
**Required**: Incident hub KPIs (24 / 88.5% / 4.2h / 96.2), root cause map, recent safety events.

#### 4.J.20 compliance_oversight_analytics 🔵
**Required**: Departmental compliance heatmap, urgent renewals, policy update list, staff certification status.

#### 4.J.21 system_administration_compliance 🔵
**Required**: System integrations, HIPAA audit trail, RBAC access control, security protocols.

#### 4.J.22 regulatory_export_center 🔵
**Required**: Report generation wizard, transmission log, scheduled reports, integration health.

#### 4.J.23 legal_risk_compliance 🔵
**Required**: Active malpractice & liability cases, JCAHO audit prep, HIPAA access monitoring, pending policy updates, incident trends.

---

### 4.K — Communication

#### 4.K.1 secure_messaging 🟢 `/messages`
**Required**: Active threads view. Implemented: doctor-to-doctor chat with switchable identity & peer.

#### 4.K.2 internal_communication_chat 🟢 `/messages` (alias)
**Required**: Urgent priorities, case channels, clinical staff, post-op coordination, patient case threads, files.

#### 4.K.3 secure_patient_doctor_chat 🔵
**Required**: Patient–clinician messaging variant.

---

### 4.L — Care Coordination & Referrals

#### 4.L.1 referral_management_system 🟢 `/referrals`
**Required**: Active referrals list, referral details panel, specialist directory. Implemented: list + create + status filter.

---

### 4.M — Executive, Patient Experience, Analytics

#### 4.M.1 patient_experience_intelligence 🔵
**Required**: HCAHPS domain performance, sentiment word cloud, dominant themes, real-time feedback, service-recovery needed, facility map heatmap.

#### 4.M.2 patient_experience_advocacy_intelligence 🔵
**Required**: Net Promoter Score, dept sentiment heatmap, dominant themes, service-recovery queue, live survey stream.

#### 4.M.3 patient_sentiment_hub 🔵
**Required**: Health-administrator view: feedback & stories, sentiment score.

#### 4.M.4 service_feedback_survey 🔵
**Required**: Patient experience survey (with sub-questions).

#### 4.M.5 feedback_confirmation_impact 🔵
**Required**: Post-submit thank-you page with available resources.

#### 4.M.6 participant_feedback_insights_dashboard 🔵
**Required**: Trial-participant feedback dashboard (78 responses, 4.2 avg).

---

### 4.N — AI Governance & Research

#### 4.N.1 ai_model_performance_management 🔵
**Required**: Active clinical models (Sepsis Predictor V4.2, Readmission V3.1, Respiratory V1.8), drift monitoring, retraining workflow, audit logs.

#### 4.N.2 ai_model_retraining_deployment_workspace 🔵
**Required**: Model lifecycle: active deployments, validation (Champion vs Challenger).

#### 4.N.3 ai_intervention_audit_oversight 🔵
**Required**: AI super-user dashboard, adoption-vs-dismissal heatmap, dismissal rationales, high-priority audit trail.

#### 4.N.4 ai_rationale_transparency_deep_dive 🔵
**Required**: Single-prediction rationale: clinical feature weights, clinician feedback loop, similar patient cohorts, historical logic path.

#### 4.N.5 ai_smart_assign_configuration 🔵
**Required**: Priority weights config, outcome simulation, historical performance audit.

#### 4.N.6 ai_notification_preferences 🔵
**Required**: Notification channels, severity filters, model sensitivities (Sepsis, Fall Prevention), false-positive reporting form.

#### 4.N.7 ai_research_experimentation_lab 🔵
**Required**: AI training lab: parameter adjustment, training progression, SHAP feature importance, save configuration.

#### 4.N.8 proactive_ai_intervention 🔵
**Required**: AI-recommended action card (e.g., Order STAT BMP & Troponin) with clinical evidence references.

#### 4.N.9 model_governance_compliance_report 🔵
**Required**: Per-model audit (OncoPredict-AI v2.4): core performance, demographic fairness matrix, clinical overrides summary, registry & evidence.

#### 4.N.10 ai_powered_trial_matching_assistant 🔵
**Required**: Per-patient potential trial matches (LUNG-MECH, IMMUNO-TARGET).

#### 4.N.11 clinical_research_irb_oversight_hub 🔵
**Required**: High-priority IRB review queue, safety vigilance feed.

#### 4.N.12 clinical_research_trials_hub 🔵
**Required**: Top KPIs (2482 / 14 / 98.4%), active study overview, upcoming milestones, active trials list.

#### 4.N.13 clinical_trial_discovery_portal 🔵
**Required**: Patient-facing portal: Match-Me assistant, browse by specialty, recommended trials cards.

#### 4.N.14 trial_detail_enrollment_flow 🔵
**Required**: Single-trial page: study goal, who can join, visit timeline, inclusion/exclusion, join CTA, safety statement.

#### 4.N.15 trial_enrollment_analytics 🔵
**Required**: Recruitment analytics: geographic distribution, demographic funneling, recruitment velocity, age & gender parity, recent enrollments.

#### 4.N.16 trial_recruitment_intelligence 🔵
**Required**: Recruitment velocity, demographic funnel, geographic density, recent screening status.

#### 4.N.17 research_participant_profile 🔵
**Required**: Single-participant profile: demographics, history, allergies, vitals, medication adherence.

---

### 4.O — Population & Community Health

#### 4.O.1 population_health_analytics 🔵
**Required**: Geospatial heatmap, population stats, income vs outcome correlation, risk distribution by zip.

#### 4.O.2 population_health_predictive_trends 🔵
**Required**: Regional respiratory risk clusters, demographic age risk, case distribution, preventative success rate, research export.

#### 4.O.3 population_health_chronic_disease_management 🔵
**Required**: Cohort risk stratification, care-gap alerts, adherence heatmap, intervention success, AI assistant.

#### 4.O.4 regional_public_health_dashboard 🔵
**Required**: Pathogen spread density, campaign manager, resource allocation, vector analysis.

#### 4.O.5 community_impact_dashboard 🔵
**Required**: Impact overview, sentiment analysis, feedback volume trend, top community partners, latest success.

#### 4.O.6 community_partner_portal 🔵
**Required**: Partner dashboard KPIs, recent referrals, secure upload.

#### 4.O.7 community_resource_directory 🔵
**Required**: Resource categories grid, distance filter, recent referrals.

#### 4.O.8 community_wellness_portal 🔵
**Required**: Health to-do, find nearest clinic, mindful mornings module, browse directory.

#### 4.O.9 sdoh_clinical_screening_suite 🔵
**Required**: Per-patient SDOH assessment, regional trends, risk summary, referral actions.

#### 4.O.10 sdoh_executive_impact_report 🔵
**Required**: Health equity heatmap, longitudinal social-intervention impact, grant readiness pipeline, top community partners.

#### 4.O.11 sdoh_referral_impact_report 🔵
**Required**: Community impact report (4282 / 78.2% / -18.5%), grant readiness, impact map, partner performance.

#### 4.O.12 outreach_campaign_manager 🔵
**Required**: Campaign template library, live deployment feed, media distribution, active campaign metrics.

#### 4.O.13 partner_onboarding_setup 🔵
**Required**: Welcome wizard: agency details, service categories, compliance docs upload.

---

### 4.P — Patient-Facing & Mobile

#### 4.P.1 patient_dashboard_mobile 🔵
**Required**: Greeting, new-message badge, upcoming appointment, health insight.

#### 4.P.2 my_health_records_mobile 🔵
**Required**: Recent lab results, active medications (Lisinopril 10mg, Metformin 500mg).

#### 4.P.3 post_care_instructions 🔵
**Required**: Per-procedure instructions (Appendectomy): home care, activity limits, dietary needs, wound care, when to call.

#### 4.P.4 care_update_preferences 🔵
**Required**: Notification settings: major status changes, meal completions, lab summaries, visiting reminders.

---

### 4.Q — Implementation, Launch & Steady State

#### 4.Q.1 system_go_live_countdown 🔵
**Required**: 00:14:32:08 timer, live support, final reminders, keyboard shortcuts.

#### 4.Q.2 launch_day_executive_summary 🔵
**Required**: Rollout performance, staff adoption rate, system stability, data migration success, departmental readiness, global health, CMIO notes, exec authorization.

#### 4.Q.3 launch_performance_executive_oversight 🔵
**Required**: Go-live performance dashboard, hyper-care queue, login success heatmap.

#### 4.Q.4 go_live_hyper_care_command_center 🔵
**Required**: Floor deployment map, command broadcast, support live feed.

#### 4.Q.5 departmental_launch_readiness_tracker 🔵
**Required**: Departmental readiness (Cardiology, Radiology, ER), facility blueprint mapping.

#### 4.Q.6 post_implementation_review_feedback 🔵
**Required**: Rollout feedback survey, lessons learned log, success stories, pain points.

#### 4.Q.7 steady_state_transition_roadmap 🔵
**Required**: Transition timeline, steady-state status, phase 2 rollouts, support directory.

---

### 4.R — Module Index

#### 4.R.1 modules 🟢 `/modules`
**Purpose**: Browseable index of all 188 mocks grouped into 14 categories with search. "Live" badges mark fully-wired modules.

---

## 5. APIs (REST, prefix `/api`)

| Domain | Endpoints |
| --- | --- |
| Auth | `POST /auth/register`, `POST /auth/login`, `GET /auth/me` |
| Dashboard | `GET /dashboard/summary` |
| Patients | `GET/POST /patients`, `GET /patients/{id}`, `POST /patients/{id}/discharge` |
| Doctors | `GET /doctors` |
| Wards / Beds | `GET /wards`, `GET /beds`, `POST /beds/{id}/assign|release|ready` |
| Appointments | `GET/POST /appointments`, `PATCH /appointments/{id}` |
| ER | `GET/POST /er/visits`, `PATCH /er/visits/{id}` |
| Labs | `GET/POST /lab/orders`, `POST /lab/orders/{id}/collect|result` |
| Pharmacy | `GET /pharmacy/items`, `POST /pharmacy/items/{id}/adjust` |
| Prescriptions | `GET/POST /prescriptions`, `POST /prescriptions/{id}/dispense` |
| EHR | `GET /ehr/patients/{id}/notes|vitals`, `POST /ehr/notes`, `POST /ehr/vitals` |
| Messages | `GET/POST /messages`, `POST /messages/{id}/read` |
| Blood Bank | `GET /blood-units` |
| Transport | `GET/POST /transport`, `PATCH /transport/{id}` |
| Staff | `GET /staff` |
| Claims | `GET/POST /claims`, `PATCH /claims/{id}` |
| Assets | `GET /assets` |
| Surgeries | `GET/POST /surgeries` |
| Training | `GET /training/courses|completions` |
| Referrals | `GET/POST /referrals` |
| Invoices | `GET/POST /invoices`, `GET /invoices/{id}`, `POST /invoices/{id}/pay` |
| Billing | `GET /billing/summary` |

OpenAPI auto-generated at `/docs`.

## 6. Roadmap

1. **Auth & RBAC menus** — show/hide sidebar items per role; enforce `require_roles(...)` on routes.
2. **Real-time push** — SSE/WebSocket for activity feed, bed grid, ER triage queue, telemetry.
3. **Pixel-perfect upgrades** — promote the highest-traffic shells (NICU, OR Command, Stroke, RCM) to bespoke pages matching the mock pixel-for-pixel.
4. **Integrations** — HL7 v2 / FHIR R4 inbound for ADT, ORM/ORU, DFT; payer EDI 837/835.
5. **Audit log** — immutable `audit_logs` table on every mutation; export per regulatory_export_center.
6. **Mobile native shells** — wrap mobile mocks (vital_monitor_v2, transport_dispatch_mobile, billing_payments_mobile) in a PWA installable shell.
7. **AI rationale store** — feature-weights table backing rationale deep-dives; tie alerts to evidence rows.
8. **Multi-tenant** — `tenant_id` already added on User; propagate to all resources for health-system rollout.
