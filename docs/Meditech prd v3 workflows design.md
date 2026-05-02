# Meditech Hospital Web — Design PRD v3 (End-to-End Workflows)

> **Companion to:** PRD v1 (188-screen catalog) and PRD v2 (platform & real-time architecture).
> **Why this exists:** v1 has the screens, v2 has the plumbing — but **the threads that connect them don't exist yet.** Today the EHR, bed board, EVS, transport, pharmacy, and billing are 6 great mocks that don't know about each other. This document specifies the workflows so the pieces actually connect.
> **Audience:** Product designers, clinical informaticists, eng leads, QA. Every workflow here should become an end-to-end test.

---

## 0. How to read this document

Each workflow is documented in the same shape:

1. **Trigger** — what kicks it off.
2. **Actors** — every role that touches it.
3. **Pre-conditions** — what must be true to start.
4. **State machine** — explicit states + transitions.
5. **Swim-lane** — step-by-step (actor / surface / action / event / next state).
6. **Real-time fan-out** — who else's screen updates.
7. **Exceptions & rescue paths** — what goes wrong and how the user recovers.
8. **Downtime mode** — what to do if the system is down.
9. **KPIs / SLAs** — how we know it's working.
10. **Acceptance test** — the demo that proves it's done.

If a screen is named, it refers to a v1 mock by its slug.

---

## 1. Workflow design principles

These are the rules every workflow follows. They're the antidote to "broken pieces."

### 1.1 One state machine per resource

Today a patient could be `Admitted` in the bed grid, `In-treatment` in ED, and `Pending` in pharmacy at the same time. Stop. **Each resource (patient, bed, order, claim, etc.) has exactly one canonical state.** UIs render *views* of that state; they don't own their own copy.

### 1.2 Handoffs are events, not assumptions

A doctor finishing a discharge order is a `discharge.ordered.v1` event that EVS, transport, pharmacy, billing, and the patient portal all subscribe to. No surface should have to "check periodically" for a state another surface owns.

### 1.3 Every screen ends with a "next action"

If a user opens a screen and doesn't know what to do next, the design failed. Every workflow surface includes a **Next Action** strip with the highest-priority CTA, the actor who should do it, and the SLA timer if any.

### 1.4 Workflow visible on the patient header

The patient header (banner across every clinical screen) shows the patient's current workflow phase: *In ED → Triaged → Bed Assigned → Awaiting Bed → Admitted → On Floor → Discharge Pending → Discharged*. One glance and you know where they are.

### 1.5 Optimistic UI with server confirmation

Click "Assign Bed 4-12" → bed shows pending immediately, confirms when the `bed.assigned.v1` event echoes back. If the server rejects, the UI snaps back with a reason.

### 1.6 Every workflow has a downtime mode

Every clinical workflow specifies what staff do on paper if the system is unavailable, and how the paper data is back-filled afterward.

### 1.7 Every workflow is auditable end-to-end

Open any patient → Workflow Timeline tab → see every state change with actor, timestamp, source (UI / HL7 / device), and reason where applicable. This is the audit log surfaced as UX.

---

## 2. Cross-cutting workflow primitives

Reusable design patterns every workflow leans on. **Build these once. Use them everywhere.**

### 2.1 Patient Header (universal)

Sticky banner on every clinical surface. Shows:

| Slot | Content | Color cue |
|---|---|---|
| L1 | Photo, name, MRN, DOB, age, sex | — |
| L2 | Allergies (red banner if anaphylaxis) | red bg if severe |
| L3 | Code status (Full / DNR / DNI / DNAR) + advance directive icon | yellow if DNR/DNI |
| L4 | Current location (Ward · Room · Bed) | — |
| L5 | Attending + primary nurse | — |
| L6 | **Workflow phase chip** + SLA timer if active | green/yellow/red |
| L7 | Pinned alerts (sepsis risk, fall risk, isolation, restricted access) | by severity |

Click any slot → drill into source. Header is read-from-cache; updates by event push.

### 2.2 Action Queue (per role, per shift)

Every role has an inbox of work, prioritized:

```
[!] CRITICAL  →  Code Blue Bay 4 · started 0:42 ago
[1] STAT      →  Sign STAT order · pt Vance E · 2 min ago
[1] STAT      →  Critical K+ 2.8 · pt Harrison R · ack required
[2] HIGH      →  Co-sign 3 resident notes · oldest 4h
[3] MED       →  6 pending result acks
[4] LOW       →  2 messages
```

Sorting: severity → SLA breach risk → arrival. Items disappear when acted on; resurface if SLA breaches without action. **Same list visible on web and PWA.** Same item, ack on either, sync via the event bus.

### 2.3 Handoff Card

Used at shift change, transfer, consult, or discharge. Structured (I-PASS variant):

- **I**llness severity (stable / watcher / unstable)
- **P**atient summary (1–2 lines + key dx)
- **A**ction list (what's pending and by when)
- **S**ituational awareness (anticipated issues)
- **S**ynthesis by receiver (read-back required)

Generated from chart, editable, signed by both parties. Becomes a `handoff.completed.v1` event.

### 2.4 Worklist pattern

Used everywhere there's a list of work: ED triage queue, lab pending, transport queue, claims, denials, credentialing renewals.

| Component | Spec |
|---|---|
| Top filter strip | Status chips, role filter, ward, priority — sticky, multi-select |
| Saved views | "My Watchers" / "Stat Only" / "Aging > 24h" — per user |
| Row | Identity · status · age · owner · CTA · SLA bar |
| Bulk actions | Select rows → assign / acknowledge / escalate |
| Real-time | New rows arrive at top with brief highlight; updated rows pulse once |
| Empty state | Names the achievement, not blank ("Inbox zero — nice.") |

### 2.5 Wizard pattern

Used for: admit, ED registration, code stroke, OR pre-op, discharge, prior-auth submission. Multi-step, progress visible, can save & resume, last step always reviews everything before commit.

### 2.6 Dual-control pattern

Required for: blood administration, controlled-substance dispense, high-alert med admin (insulin drip rate change, heparin), wrong-side surgery prevention (time-out), restraint orders.

Two distinct logged-in users must each scan + attest within a 60-second window. The system enforces the second person can't be the same person reauthing — different `user_id`.

### 2.7 Override pattern

Used wherever the system blocks an action (DDI, allergy, dose-range, formulary, isolation breach). Override modal:

- The **reason category** (clinical-justified / contraindication-acknowledged / patient-tolerated-historically / emergency / other).
- A **free-text justification** (≥ 10 chars, ≥ 20 for high-severity).
- An **attestation checkbox**.

Override fires `override.recorded.v1` with the full context — surfaces in compliance dashboards and AI training data.

### 2.8 Workflow Timeline (audit-as-UX)

A right-side drawer on every patient + every order + every claim. Vertical timeline of state changes. Each entry: timestamp · actor · action · source (UI / HL7 / device / API) · linked artifacts. Filterable by category. **This is the audit log made friendly.**

---

## 3. Patient Journeys (end-to-end)

### 3.1 ED Walk-In → Discharge or Admit (the canonical journey)

This is **the** workflow. If this works, half the hospital works.

#### 3.1.1 State machine

```
ARRIVED → TRIAGED → ROOMED → IN-TREATMENT → DISPOSITION-PENDING
                                                ├── DISCHARGED
                                                ├── ADMIT-PENDING → ADMITTED
                                                ├── TRANSFERRED-OUT
                                                ├── LWOT (left without treatment)
                                                └── EXPIRED
```

Transitions are events. Each state has owners (who's responsible) and SLAs.

#### 3.1.2 Actors

Registrar, triage nurse, ED tech, ED physician, ED nurse, charge nurse, attending, hospitalist (consult), admitting officer, EVS, transporter, pharmacist, lab, radiology, social worker, family.

#### 3.1.3 Swim-lane (happy path)

| # | Actor | Surface | Action | Event fired | Next state |
|---|---|---|---|---|---|
| 1 | Registrar / kiosk | `patient_appointment_booking` (walk-in flow) | Capture name, DOB, chief complaint, insurance scan, photo | `patient.registered.v1` | ARRIVED |
| 2 | Triage nurse | `er_triage_mission_control` | Vitals + ESI level (1–5) + chief complaint coded | `ed.visit.triaged.v1` | TRIAGED |
| 3 | Charge nurse | `er_triage_mission_control` | Assign to bay (auto-suggested by ESI + isolation) | `ed.bay.assigned.v1` | ROOMED |
| 4 | ED physician | `diagnosis_consultation_workspace` | History, exam, **CPOE order set** (e.g., "Chest Pain Workup") fires labs + EKG + imaging | `order.placed.v1` × N | IN-TREATMENT |
| 5 | Lab tech | `lab_order_management` | Auto-collect queue → draws → accession → results | `lab.result.released.v1` | (still IN-TREATMENT) |
| 6 | Radiology | `radiology_diagnostic_worklist` | CT performed, read | `imaging.study.completed.v1` | (still IN-TREATMENT) |
| 7 | ED physician | Patient header → "Disposition" CTA | Choose: Discharge / Admit / Transfer / Observation | — | DISPOSITION-PENDING |
| 8a | ED physician | Discharge wizard | Generate discharge summary, after-care, prescriptions, follow-up | `patient.discharged.v1` | DISCHARGED |
| 8b | ED physician | Admit wizard | Choose service (hospitalist / cardio / ICU), reason, level | `admission.requested.v1` | ADMIT-PENDING |
| 9 | Admitting officer / bed mgr | `admissions_transfer_command_center` | Bed optimizer suggests, assigns | `bed.assigned.v1` | (still ADMIT-PENDING) |
| 10 | EVS | `environmental_services_hospitality_command` | Bed turn task auto-created, completed | `bed.ready.v1` | (still ADMIT-PENDING) |
| 11 | Transport | `patient_transport_logistics` | Auto-request created on `bed.ready` AND `admission.requested`; porter dispatched | `transport.completed.v1` | ADMITTED |
| 12 | Floor nurse | `internal_medicine_rounding_hub` | Receive handoff card from ED RN; ack | `handoff.completed.v1` | ADMITTED |

**The "broken pieces" insight:** in v1, steps 8b → 9 → 10 → 11 → 12 each have their own screen but **no event flows between them**. v3 wires them: when the ED doc clicks "Admit," every downstream actor's worklist updates **without anyone making a phone call**.

#### 3.1.4 Real-time fan-out at each step

| Event | Subscribed surfaces |
|---|---|
| `ed.visit.triaged.v1` | ED Mission Control, Charge Nurse worklist, Volume trend tile |
| `order.placed.v1` (lab) | Lab queue, phlebotomy worklist, Patient Diagnostics tab |
| `lab.result.released.v1` (critical) | ED physician inbox, charge nurse, sepsis predictor input, **callback workflow §7.2** |
| `admission.requested.v1` | Bed mgmt, hospitalist on-call inbox, pharmacy med-rec queue, social work (if SDOH flag), case mgmt |
| `bed.assigned.v1` | EVS task list, ED dashboard ("bed ready in 22 min" countdown) |
| `bed.ready.v1` | Transport queue (auto-creates request) |
| `patient.admitted.v1` | Floor nurse worklist, family portal, billing (account opens), infection control (if isolation), pharmacy (med rec timer starts) |

#### 3.1.5 Exceptions & rescue

| Scenario | Behavior |
|---|---|
| No bed available | Admit-pending stays; ED Boarding timer starts; charge nurse and admitting see escalation; "request transfer out" CTA appears at 4h |
| Patient leaves before triage | Registrar can mark LWOT; sends to ED chief for review; quality metric |
| Patient deteriorates in waiting room | Re-triage CTA on every waiting-room row; reassign ESI; bumps the queue |
| Critical lab during ED | §7.2 critical callback — page goes regardless of physician's location |
| Doctor ends shift mid-workup | Sign-out wizard generates patient handoff list; receiving doc must acknowledge each |
| EHR offline | Paper triage tag (pre-printed, ESI-color-banded), paper order set; back-fill workflow on recovery |

#### 3.1.6 KPIs

| KPI | Target |
|---|---|
| Door-to-triage | ≤ 15 min p90 |
| Door-to-doc | ≤ 30 min p50 |
| Door-to-disposition decision | ≤ 4h p90 |
| Admit-decision-to-bed | ≤ 60 min p50 (boarding metric) |
| Total ED LOS | ≤ 4h p50 |
| LWOT rate | < 2% |

#### 3.1.7 Acceptance test

> Walk a synthetic patient from kiosk arrival to admitted-on-floor in a stage env. Verify: 12 screens update without any user action other than the actor at each step; every event lands in the audit timeline; pulling the network at any step doesn't lose data; downtime kit prints from the printer queue on demand.

---

### 3.2 Scheduled Surgery (Pre-op → OR → PACU → Discharge)

#### 3.2.1 State machine

```
SCHEDULED → PRE-OP-PENDING → CHECKED-IN → PRE-OP-COMPLETE
  → OR-HOLDING → IN-OR (timeout-complete → incision → close)
  → PACU → POST-OP-PHASE-1 → POST-OP-PHASE-2
  → DISCHARGED-HOME or ADMITTED
```

#### 3.2.2 Critical handoffs (where the pieces break today)

| Handoff | Sender → Receiver | Today's break | v3 fix |
|---|---|---|---|
| Schedule confirmation | Surgeon office → Patient | Phone call, often missed | `appointment.confirmed.v1` → patient PWA push + SMS + email; reminder at 7d, 1d, 2h |
| Pre-op clearance | PCP / cardiology → Surgeon | Faxed forms | Order on the surgical case; pulled into pre-op checklist; status visible on `surgical_suite_or_command_center_1` |
| Consent | Surgeon → Patient → Chart | Paper signed in office | e-Sign on tablet day-of; consent doc stored, version-locked, attached to case |
| Med rec | Pre-op nurse | Often missed | §10 Med Rec workflow forced before "Pre-Op Complete" can be set |
| Sterile readiness | SPD → OR | Phone | `sterile_processing_hub` shows tray-ready status per case; OR can't start without green check |
| Anesthesia ready | Anesthesia → Surgeon | Hallway tap | `anesthesia.ready.v1` event; OR command tile flips green |
| Time-out | Whole team → Chart | Whiteboard | Time-out wizard (dual-control: surgeon + nurse + anesthesia all attest); recorded |
| PACU handoff | OR nurse → PACU nurse | Verbal | Handoff card §2.3 generated from case; PACU nurse signs receipt |
| Discharge readiness (Aldrete score) | PACU nurse → Surgeon | Phone call | Score on PACU board; auto-notifies surgeon at threshold |
| Discharge | Surgeon → Patient + Pharmacy | Disjointed | Discharge wizard fires Rx, instructions to portal, follow-up booking, transport request — all in one click |

#### 3.2.3 Timeline visualization

The OR Command Center should show **per case**: Scheduled → Checked-in → Holding → In OR (with phase) → Out → PACU → Disposition, with the timer at the active node. Family Portal sees a sanitized version (3 phases: Preparing → Surgery → Recovery).

#### 3.2.4 Cancellation & delay handling

- Cancellation reason coded (patient illness, equipment, lab abnormal, surgeon unavailable, other).
- Auto-fires `case.cancelled.v1` → SPD reclaims trays, anesthesia released, family notified, OR slot offered to backfill candidates from a pre-built list.
- Delay > 30 min → notification cascade.

#### 3.2.5 KPIs

| KPI | Target |
|---|---|
| First-case on-time start | > 85% |
| OR turnover | < 25 min p50 |
| Day-of cancellation | < 2% |
| Surgical site infection (30d) | < benchmark |
| Pre-op clearance complete by check-in | > 98% |

---

### 3.3 OPD / Outpatient Visit

```
BOOKED → REMINDED → CHECKED-IN → ROOMED → IN-VISIT → COMPLETE → BILLED
```

Pieces that must connect (and don't, today):

- **Booking** (`patient_appointment_booking`) → patient portal → SMS reminders → check-in kiosk (`self-service`) → OPD board.
- **Eligibility** runs at booking AND day-of (insurance changes), surfaces co-pay at kiosk.
- **Rooming** auto-creates the visit encounter, opens chart in `diagnosis_consultation_workspace`.
- **Visit close** → coding queue (`medical_coding_documentation`) → claim (§6.2).
- **Follow-up** auto-suggested if dx is in chronic list (HTN, DM, asthma).

---

### 3.4 Direct Admit (e.g., from clinic to floor)

Skips ED. Common pitfall: the floor doesn't know they're coming and there's no order set ready.

```
REFERRED-FOR-ADMIT → BED-REQUESTED → BED-ASSIGNED → EN-ROUTE → ARRIVED-ON-UNIT → ADMITTED
```

- Referring provider initiates from `referral_management_system` or `diagnosis_consultation_workspace` with an "Admit" CTA.
- Order set + admit H&P expected within 4h of arrival; reminder fires.
- Unit secretary sees the inbound on `admissions_transfer_command_center`.

---

### 3.5 Inter-facility Transfer In

EMS or referring hospital calls. Today: phone, fax, hope.

v3:

- Transfer Center module (sub-screen of `regional_capacity_transfer_command`) accepts:
  - Inbound demographics, dx, vitals, imaging (DICOMweb push).
  - Accepting MD selection, mode (ground/air/POV), ETA.
  - Bed pre-assigned before arrival.
- On arrival: registration is a "merge & confirm" against the pre-assigned shell record, not a fresh registration.
- Outside records attached as documents (§9 of v2).

---

### 3.6 ICU Stay (longitudinal)

Daily structure:

- **Multi-disciplinary rounds** at fixed time → `care_team_huddle` runs the room: each patient brought up, plan documented, handoff card updated.
- **Continuous telemetry** → `cardiology_telemetry_command_center` and patient-level `patient_vital_monitor`.
- **Spontaneous breathing trial / sedation interruption** workflows (ABCDEF bundle) are checklists fired daily.
- **Daily goals sheet** generated from rounds, visible to all team.
- **Family update** scheduled in family portal (`nicu_family_connection_portal` pattern) — not just NICU.

Discharge criteria automatic check (vitals stable N hours, off pressors, etc.) → "ready for stepdown" suggestion to attending.

---

### 3.7 NICU Stay (longitudinal)

Specifics that v1 handles but doesn't connect:

- Maternal record link (`maternity_l_d_command_center` → NICU when transfer happens) is one event, not a re-registration.
- Feeding schedule, kangaroo care, milestones, and family visits all live on one timeline; the family portal sees a curated subset.
- Long-term outcome enrollment (developmental follow-up clinics) booked at discharge.

---

### 3.8 Maternity L&D

```
LABOR-CHECK → ADMITTED-LABOR → ACTIVE-LABOR → DELIVERY → POSTPARTUM → DISCHARGED
                                  ↘ C-SECTION → POSTPARTUM
                                  ↘ FETAL-DISTRESS → STAT-CS
```

Couplet-care: mother and newborn linked records. NICU risk score from `maternity_l_d_command_center` triggers NICU pre-alert.

---

### 3.9 Telehealth Visit

```
BOOKED → PRE-VISIT-INTAKE → CONNECTED → IN-VISIT → ORDERS/RX → COMPLETE → BILLED
```

Pre-visit: patient PWA self-reports vitals (if they have BP cuff / scale linked), uploads photos, intake form. Provider opens `virtual_care_station` with pre-visit data already there.

---

### 3.10 Home Health Visit

Nurse runs `home_health_management` route. Each visit:

- Pre-visit: chart review, supplies check.
- En-route: GPS, ETA pushed to patient.
- In-visit: vitals (Bluetooth), wound photo (with consent), notes.
- Post-visit: signed visit note, coordinator notified, next visit booked.

Offline-safe per v2 §11.2.

---

## 4. Clinical Operating Workflows

### 4.1 Code Blue

#### 4.1.1 Trigger & response

| Source | How |
|---|---|
| Bedside | Big red button on `patient_vital_monitor`, "Call Code Blue" |
| Telemetry | Asystole / V-fib detected → auto-page (with 10s "still want to call?" countdown for false leads) |
| Charge nurse | Action queue shortcut |
| Mobile | Three-tap PWA shortcut |

On trigger:

- `code.blue.v1` event fires.
- Pages: code team (intensivist, anesthesia, RT, pharmacist, code nurse, chaplain), in parallel.
- Overhead announce (PA system integration) names the location.
- Door access auto-unlocks for code team to the unit.
- **Code Recorder UI** opens on a tablet at the door — preloaded with patient context (allergies, code status, last meds, last labs).

#### 4.1.2 Code Recorder

A purpose-built screen used for ~15 min per event:

- Big timer top.
- Quick-tap buttons: chest compressions start/pause, defib charge/shock (joules), drug given (epi 1mg, amio 300mg, etc.) — each tap stamps a line in the record with timestamp.
- ROSC button.
- Outcome: ROSC / death / transferred to ICU.

Generates a complete code summary; routed to peer review.

#### 4.1.3 Post-event

- Debrief huddle (15 min) — recorded structurally.
- Crash cart restock task auto-created (§9 of v2 cart inventory).
- Family notification + chaplain dispatched.
- Mortality review queue if death.

#### 4.1.4 KPI

- Page-to-arrival of full team: < 3 min.
- ROSC rate, survival to discharge.

---

### 4.2 Sepsis Bundle (3-hour and 6-hour)

#### 4.2.1 Trigger

The Sepsis Predictor (v1 §4.N.1, real model: NEWS2 + qSOFA + recent labs + ML) emits `alert.sepsis.suspected.v1`. **Severity = high** in §6 of v2.

#### 4.2.2 The bundle (3-hour)

A structured order set + checklist appears as an **action card** on the bedside nurse's queue and the attending's queue:

- [ ] Lactate
- [ ] Blood cultures × 2 (before antibiotics)
- [ ] Broad-spectrum antibiotics within 1h
- [ ] 30 mL/kg crystalloid if hypotensive or lactate ≥ 4

Each task is one-tap to order. Timer counts down. Each completion fires an event so the dashboard turns green item-by-item.

#### 4.2.3 6-hour bundle

Reassess: vasopressors if MAP < 65 after fluids, repeat lactate, document volume status & tissue perfusion.

#### 4.2.4 Override / dismiss

If the alert is wrong, clinician dismisses with reason code. Feeds into AI feedback (§11.1) — the model retrains nightly on new dismissals.

#### 4.2.5 KPIs

| KPI | Target |
|---|---|
| Door-to-bundle initiation | < 60 min |
| Bundle completion rate | > 80% |
| Sepsis mortality | < benchmark |
| Predictor false-positive rate | < 25% (else alert fatigue) |

---

### 4.3 Stroke Code (door-to-needle)

#### 4.3.1 Trigger

ED triage marks "stroke symptoms" → `code.stroke.v1`. Or pre-arrival from EMS via `urgent_trauma_alert_surgeon_view` pattern.

#### 4.3.2 Parallel orchestration

Within seconds:

- CT scanner placed on hold for arrival.
- Neurology paged (`acute_neurology_stroke_mission_control_1`).
- tPA / TNK pharmacy request pre-staged.
- Lab pre-orders: glucose, INR, plt, BMP.
- Last-known-well timer starts (this is the most important number on the screen).

#### 4.3.3 Decision flow

```
ARRIVAL → CT (no-bleed) → NIHSS scored → tPA-eligible? → CONSENT → TPA-GIVEN → ICU
                                       ↘ LVO on CTA? → THROMBECTOMY-CANDIDATE → IR
```

`acute_neurology_stroke_mission_control_2` shows the timer + checklist live.

#### 4.3.4 KPIs

- Door-to-CT < 25 min.
- Door-to-needle < 60 min (target < 45).
- Door-to-puncture (thrombectomy) < 90 min.

---

### 4.4 Trauma Activation

EMS pre-arrival via `urgent_trauma_alert_surgeon_view`:

- Trauma level (1/2/3) sets the team paged.
- Bay reserved (`trauma_room_management`).
- Rapid blood available (uncrossmatched O-neg ready).
- `trauma_team_coordination` shows roster, ETA.

On arrival: ATLS primary survey checklist, parallel labs/imaging, OR or angio reserved as case develops. Massive transfusion protocol (§4.10) one-button.

---

### 4.5 Rapid Response Team (RRT)

Lighter-weight than code blue. Triggered by:

- Bedside concern (any nurse can call).
- Auto from deteriorating early-warning score (NEWS2 ≥ 7).

RRT workflow: arrives, assesses, decides (stay / transfer to higher LOC / call code). Documented as RRT note. Outcome tracked.

---

### 4.6 Bed Turnover (the canonical "broken pieces" workflow)

#### 4.6.1 Today's break

ED: "I have a patient ready to admit."
Floor: "We discharged two but the bed isn't clean."
EVS: "Nobody told me."
Transport: "I'm waiting on the bed status."

#### 4.6.2 v3 design

Single state machine on `bed`:

```
OCCUPIED → DISCHARGE-INITIATED → AWAITING-CLEAN
        → CLEAN-IN-PROGRESS → INSPECTING → READY → ASSIGNED → OCCUPIED
```

Events at each transition:

| Transition | Event | Auto-action |
|---|---|---|
| OCCUPIED → DISCHARGE-INITIATED | `discharge.ordered.v1` | EVS task pre-created; family notified; transport heads-up |
| DISCHARGE-INITIATED → AWAITING-CLEAN | `patient.physically.left.v1` | EVS task activated; SLA timer starts |
| AWAITING-CLEAN → CLEAN-IN-PROGRESS | `evs.task.started.v1` | EVS porter scans bed QR |
| CLEAN-IN-PROGRESS → INSPECTING | `evs.task.completed.v1` | charge nurse / supervisor inspects |
| INSPECTING → READY | `bed.ready.v1` | bed pool updated; admit pending matched if any |
| READY → ASSIGNED | `bed.assigned.v1` | Transport request created; floor expecting |
| ASSIGNED → OCCUPIED | `patient.admitted.v1` | Bed grid flips |

#### 4.6.3 Surfaces seeing this

ED dashboard ("admits pending: 3, beds ready: 1, in cleaning: 4 avg 22min"), bed grid, EVS task list, transport queue, charge nurse — all driven by **the same single state**.

#### 4.6.4 KPIs

| KPI | Target |
|---|---|
| Discharge order → patient out the door | < 90 min |
| Bed dirty → ready (EVS turn) | < 45 min p50 |
| Bed ready → next patient in | < 30 min p50 |

---

### 4.7 Patient Transport (intra-facility)

```
REQUESTED → QUEUED → ASSIGNED → EN-ROUTE-TO-PICKUP → PICKED-UP → EN-ROUTE-TO-DEST → COMPLETED
```

- Requests come from clinical (CPOE order to imaging), discharge (to lobby), bed mgmt (admit), procedural areas.
- Dispatcher view (`patient_transport_logistics`) auto-suggests porter based on location, equipment needed (wheelchair / stretcher / O2 / monitored), and current load.
- Porter PWA shows next task with floor map; QR scan at pickup and drop confirms.

---

### 4.8 Shift Handoff (I-PASS)

Triggered at end of shift for outgoing user. UI:

- Auto-builds patient list with proposed I-PASS for each (illness severity inferred, key actions extracted from open orders).
- Outgoing edits, signs.
- Incoming opens, reads, **must click "Acknowledge & Read-back"** on each before list closes.
- Both sigs + timestamp = `handoff.completed.v1`.
- Handoff visible in workflow timeline.

---

### 4.9 Multi-disciplinary Rounds

ICU/floor rounds run with `care_team_huddle`:

- Pre-round prep: EHR auto-builds a one-page rounding sheet per patient (vitals, ins/outs, labs, drips, plans, family concerns).
- During rounds: cursor follows team room-to-room; daily goals captured per patient.
- Post-rounds: orders queued from goals; tasks assigned with owners and ETAs.

---

### 4.10 Massive Transfusion Protocol (MTP)

Triggered from ED, OR, ICU. One-button:

- `mtp.activated.v1` → blood bank ships ratio packs (1:1:1 RBC:FFP:Plt) every 15 min.
- Transfusion log auto-tracks units; calcium/temp/lactate cycle reminders.
- Stop trigger on resuscitation end; remaining units returned with chain-of-custody.

---

## 5. Order Lifecycles

### 5.1 Medication Order — CPOE → eMAR → Reconciliation

#### 5.1.1 State machine

```
DRAFT → SAFETY-CHECKED → SIGNED → VERIFIED → DISPENSED → DELIVERED
     → SCHEDULED-ON-MAR → ADMINISTERED (or HELD / REFUSED / MISSED)
```

#### 5.1.2 Where the pieces break today

| Break | Fix |
|---|---|
| Doc signs Rx; pharmacist doesn't see for 20 min | Event-driven: pharmacy queue updates instantly |
| Pharmacy verifies; nurse doesn't know it's ready | eMAR shows "verified — available" pill |
| Nurse gives med; charge capture forgets | Admin event auto-fires charge |
| Same med ordered 2× by different teams | Duplicate-therapy check at sign-time |
| Patient discharged with old home meds still active | Med rec workflow forces reconciliation |

#### 5.1.3 Swim-lane

| # | Actor | UI | Action | Event | Next state |
|---|---|---|---|---|---|
| 1 | Provider | `prescription_writer` / CPOE | Compose order; safety engine runs (allergy, DDI, dose, dup, formulary) | — | DRAFT |
| 2 | Provider | Override modal if blocks | Resolve or override | `override.recorded.v1` if used | SAFETY-CHECKED |
| 3 | Provider | Step-up auth | E-sign | `medication.order.signed.v1` | SIGNED |
| 4 | Pharmacist | `pharmacy_stock_management` queue | Verify (clinical review) | `medication.order.verified.v1` | VERIFIED |
| 5 | Pharmacy tech | Dispense workstation | Fill, label, scan | `medication.dispensed.v1` | DISPENSED |
| 6 | Transport / pneumatic tube / robot | — | Delivery to unit | `medication.delivered.v1` | DELIVERED |
| 7 | System | eMAR | Schedule based on frequency + first-dose rules | — | SCHEDULED-ON-MAR |
| 8 | Nurse | `eMAR` | Scan patient wristband + scan med + attest dose/route/time | `medication.administered.v1` | ADMINISTERED |
| 9 | System | charge engine | Auto-post charge | `charge.posted.v1` | (terminal) |

#### 5.1.4 Special cases

- **PRN meds:** "as-needed" not auto-scheduled; nurse picks reason at admin.
- **High-alert (insulin, heparin, opioids):** dual-control verification.
- **Controlled:** pharmacist witness + DEA logs.
- **Held:** documented reason; auto-resume policies for some classes.
- **Missed:** auto-flag; nurse must address (give late / hold / notify).

#### 5.1.5 Med Reconciliation (MAR)

Forced at three points:

| Point | Trigger | UX |
|---|---|---|
| Admit | within 24h of admit | Three-column: Home / Inpatient / Action |
| Transfer (e.g., ICU → floor) | on transfer order | Two-column: Old unit / New unit |
| Discharge | before discharge complete | Three-column: Inpatient / Discharge / What patient takes home |

Each row: continue / hold / change / discontinue / new. Sign required.

---

### 5.2 Lab Order — Place → Collect → Process → Result → Acknowledge

```
ORDERED → COLLECTION-SCHEDULED → COLLECTED → ACCESSIONED
       → IN-ANALYSIS → RESULTED → RELEASED → ACKNOWLEDGED
       → (CRITICAL → CALLBACK-WORKFLOW §7.2)
```

Phlebotomy queue (`lab_specimen_tracking_accessioning`) auto-builds from morning labs + STATs. Specimen carries chain-of-custody barcode. Result release rules: most labs auto-release; sensitive (HIV, genetic) require provider release before patient sees.

### 5.3 Imaging Order

```
ORDERED → SCHEDULED → CHECKED-IN → ACQUIRED → AWAITING-READ → READ → SIGNED → REPORT-DELIVERED
```

Tech worklist (`radiology_asset_modality_management`) auto-prioritizes STAT. Reads queue on radiologist worklist (`radiology_diagnostic_worklist`). Critical findings → §7.2 callback workflow plus `imaging.critical.v1`.

### 5.4 Blood Product Order

```
TYPE-AND-SCREEN-ORDERED → CROSSMATCH → READY → ISSUED → ADMINISTERED → COMPLETED
```

Bedside: dual-control check, vitals at start/15min/end, reaction documentation. Full chain-of-custody §15.19 of v2.

### 5.5 Procedure Order (e.g., central line, biopsy)

Order → consent → time-out (dual-control) → perform → procedure note (templated) → post-procedure orders.

### 5.6 Consult Order

```
REQUESTED → ACCEPTED → SEEN → NOTE-WRITTEN → SIGNED-OFF
```

Consultant inbox routes by service + time-of-day rules (after-hours covers).

### 5.7 Outbound Referral

```
INITIATED → SENT → ACCEPTED-BY-RECEIVER → APPOINTMENT-SCHEDULED → COMPLETED → REPORT-RETURNED
```

`referral_management_system` is the surface; closes the loop only when report comes back. Open referrals > 30 days → quality alert (closed-loop referral metric).

---

## 6. Revenue Cycle Workflows

### 6.1 Registration → Eligibility → Estimate

| Step | Action | Output |
|---|---|---|
| 1 | Registrar / kiosk captures demographics + insurance card scan | Patient + Coverage records |
| 2 | 270 sent to payer | 271 returned with eligibility, deductible status, copay |
| 3 | Estimate engine runs (using CDM + payer contract rates §15.16 of v2) | Estimated patient responsibility shown |
| 4 | Patient signs financial responsibility (e-sign) | Doc attached; consent event fired |

### 6.2 Service → Charge → Claim → Remittance

```
SERVICE-DELIVERED → CHARGE-CAPTURED → CHARGE-CODED → CLAIM-DRAFT → SCRUBBED
                  → 837-SUBMITTED → 277CA-ACK → 277-STATUS → 835-RECEIVED → POSTED
                  → DENIED → DENIAL-WORKFLOW §6.3
```

Charge sources: orders, eMAR, OR cases, supplies (RFID), ED levels, professional fees. Coder (`medical_coding_documentation`) reviews encounters with AI suggestions for ICD/CPT. Scrub engine runs before submission (NCCI edits, modifier rules, payer-specific). 835 auto-posts; underpayments queued.

### 6.3 Denial → Appeal → Resolve

```
DENIAL-RECEIVED → CATEGORIZED → ASSIGNED → INVESTIGATED → APPEAL-DRAFTED
              → APPEAL-SUBMITTED → APPEAL-DECISION → PAID or WRITTEN-OFF
```

Categories: medical necessity, auth missing, eligibility, coding, timely filing, duplicate. Each routes to a specialist workflow with templated appeal letters and required-doc checklist. Trends fed back to `revenue_cycle_intelligence`.

### 6.4 Prior Authorization

```
ORDER-FLAGGED-PA-REQUIRED → PA-PACKET-COMPILED → 278-SUBMITTED
                           → APPROVED / DENIED / PENDING
                           → SCHEDULED (if approved)
```

CDM + payer rules identify PA-required orders at sign time; `payer_insurance_contract_workspace` houses rules. Doc upload (clinical justification) integrated.

### 6.5 Patient Pay

```
STATEMENT-GENERATED → DELIVERED (mail / portal / email) → VIEWED
                    → PAID / PLAN-REQUESTED / DISPUTED / CHARITY-APPLIED
```

Patient PWA (`billing_payments_mobile`) shows plain-language statement. Payment plan wizard (3 / 6 / 12 mo). Charity workflow integrates with financial-counselor queue.

### 6.6 Charity / Financial Assistance

Application → income verification → policy match → approval/denial → adjustment posted. Connects to community resources directory.

---

## 7. Diagnostics-Specific Workflows

### 7.1 Specimen Lifecycle

Already covered in §5.2 + §15.20 of v2.

### 7.2 Critical Lab Value Callback Loop

Regulatory requirement (Joint Commission). When a critical value is released:

```
CRITICAL-RESULT → AUTO-PAGE-PROVIDER → READ-BACK-CAPTURED → DOCUMENTED → CLOSED
```

- Page goes via §6 notification service to ordering provider AND covering attending.
- Provider must acknowledge in app within TTL (15 min) — if not, escalates to charge nurse, then to medical director.
- Acknowledgment captures **read-back** (provider repeats value), often via voice-to-text.
- Documented as `critical.value.acknowledged.v1`.

### 7.3 Radiology Read & Communicate

- Worklist priority: STAT > inpatient > outpatient.
- Critical finding: separate "Critical Communicate" button → routes to ordering provider, captures read-back, regulatory documented.
- Addendum / amendment workflow with versioning.

### 7.4 Pathology / Cytology

Slower turn (days). Tumor board hand-off: cases marked for tumor board automatically appear in the OR/oncology multi-disciplinary review (`oncology_clinical_suite`).

---

## 8. Pharmacy Workflows

### 8.1 Verify → Dispense → Deliver → Administer

Covered in §5.1.

### 8.2 Inventory → Reorder → Receive

```
USAGE-RECORDED → STOCK-DECREMENTED → BELOW-REORDER-POINT
              → PURCHASE-ORDER-DRAFTED → APPROVED → SUBMITTED-TO-VENDOR
              → RECEIVED → INSPECTED → STOCKED
```

Auto-PO suggestions; manual approve / edit. Cold-chain items have temperature-monitored receipt. Discrepancies routed to receiving exception queue.

### 8.3 Controlled Substance Lifecycle

Stricter. Every count is dual-witnessed; every dispense logged to DEA-required register; reconciliation per shift. Diversion analytics (anomaly detection) on usage patterns by user.

### 8.4 Compounding / IV Room

Order flagged "needs compounding" → routed to IV room queue → tech compounds with checklist + photo verification → pharmacist final check → dispensed.

---

## 9. Operations Workflows

### 9.1 Bed Request → Assignment → Admission

Covered in §3.1 (ED admit) and §4.6 (turnover). Bed optimizer §15.9 of v2 makes the choice.

### 9.2 Inter-unit Transfer

```
TRANSFER-ORDERED → ACCEPTING-UNIT-NOTIFIED → BED-ASSIGNED → SENDING-HANDOFF
                → TRANSPORT-DISPATCHED → ARRIVED → RECEIVING-HANDOFF → COMPLETED
```

Both handoffs are I-PASS handoff cards (§2.3). Transfer reason coded.

### 9.3 EVS Turn

Covered in §4.6. Plus daily routine cleans (non-discharge), terminal cleans (isolation discharges), deep cleans scheduled.

### 9.4 Sterile Processing — Case to Tray to Return

```
CASE-SCHEDULED → TRAY-PICK-LIST → ASSEMBLED → STERILIZED → BI-PASS → STAGED
              → DELIVERED-TO-OR → USED → CONTAMINATED-RETURN → DECON
              → INSPECT → REPACK → STERILIZE → BACK-TO-STAGED
```

Tied to surgery schedule. BI test failure halts that load; affected trays recalled.

### 9.5 Asset / Device Maintenance

Predictive (telemetry-driven) + scheduled. Work order → assigned tech → in-progress → completed → returned to service. PM compliance per asset.

### 9.6 Visitor Management

```
PRE-REGISTER (or kiosk walk-up) → ID-VERIFIED → BADGE-PRINTED → ENTRY-LOGGED
                                → ESCORT-IF-NEEDED → EXIT-LOGGED
```

Restricted-visitor lists (psych, peds, court orders) enforced. Wayfinding PWA pushes turn-by-turn after badge scan.

---

## 10. Workforce / Compliance Workflows

### 10.1 Credentialing → Privileging → Renewal

```
APPLIED → PRIMARY-SOURCE-VERIFICATION → COMMITTEE-REVIEW
        → PRIVILEGES-DEFINED → ACTIVE → ONGOING-MONITORING
        → RE-CREDENTIAL (every 2y) or REVOKED
```

Each privilege is a coded entitlement that gates orderable procedures in CPOE. (E.g., a doc not credentialed for moderate sedation can't sign a sedation order.)

### 10.2 Onboarding (hire → access → orient → competent)

```
OFFER-ACCEPTED → BACKGROUND-CHECK → ID-PROVISIONED → ROLE-ASSIGNED
              → ORIENTATION-SCHEDULED → COMPETENCIES-VERIFIED → ACTIVE
```

Access is role-based (RBAC §4 of v2). New hires get **shadow** access first 30 days (read-only on writes that have a normal counterpart with sign-off).

### 10.3 Training Assignment → Completion → Certification

Triggered by: hire, role change, regulatory cycle (annual HIPAA), unit-specific (e.g., new equipment). `staff_compliance_training_hub` shows the queue. Completion → cert auto-attached → credentials updated. Lapses block further work in some cases (e.g., expired BLS prevents schedule).

### 10.4 Adverse Event → RCA → Action

```
EVENT-REPORTED → TRIAGED (severity) → INVESTIGATION-OPENED
              → ROOT-CAUSE-ANALYSIS → CORRECTIVE-ACTIONS-PLANNED
              → ACTIONS-IMPLEMENTED → EFFECTIVENESS-VERIFIED → CLOSED
```

Sentinel events fast-track. RCA template (5-Whys / fishbone). Actions tracked to closure with named owners.

### 10.5 Peer Review / M&M

Confidential workspace; access scoped to committee. Auto-pulls case data; deliberations captured outside the discoverable EHR per state peer-review statute. Outcome categories: standard met / opportunity / not met / not classifiable.

### 10.6 Audit / Compliance Investigation

Triggered by: complaint, automated suspicious-access alarm, scheduled audit, breach. Compliance officer queries the audit log (§5 of v2), interviews actor, documents finding, takes action (training / revocation / report to HHS).

---

## 11. AI / Research Workflows

### 11.1 AI Alert → Action / Dismiss → Feedback

```
PREDICTION → ALERT-FIRED → CLINICIAN-NOTIFIED
          ↘ ACCEPTED → ORDER-SET-LAUNCHED
          ↘ DISMISSED → REASON-CAPTURED → FED-INTO-MODEL-FEEDBACK
          ↘ NOT-ADDRESSED → ESCALATED
```

Every alert links to its rationale screen (`ai_rationale_transparency_deep_dive`) — clinician can drill into "why does the model think this?" before acting. Dismissal reasons drive retraining.

### 11.2 Model Lifecycle

```
PROPOSED → TRAINED → VALIDATED (champion vs challenger)
        → SHADOW-DEPLOYED → A/B → PROMOTED → MONITORED
        → DRIFTED → RETRAINED or DEPRECATED
```

Model registry (`ai_model_performance_management`) is the source of truth. Promotion requires governance committee sign-off documented in audit.

### 11.3 Clinical Trial Enrollment

```
ELIGIBLE-IDENTIFIED (via matcher) → SCREENED → CONSENTED → RANDOMIZED
                                  → ENROLLED → FOLLOWED → COMPLETED or WITHDREW
```

`clinical_research_trials_hub` orchestrates. Each visit auto-creates encounter with research orders. AE reporting routes to IRB (`clinical_research_irb_oversight_hub`).

### 11.4 IRB Approval → Amendment → Close

Standard IRB lifecycle: initial submit → review (full / expedited / exempt) → conditional approval → final approval → amendments → annual continuing review → close. Linked to trial enrollment (no enrollment without active approval).

---

## 12. Patient-Facing Workflows

### 12.1 Self-Service Journey (Register → Book → Visit → Result → Pay)

Patient PWA orchestrates:

| Surface | What the patient does |
|---|---|
| Patient Portal Reg | Create account; verify email/phone; optional ID upload |
| `my_appointments_booking` | Search by symptom / specialty / provider; book |
| Pre-visit | Reminders 7d/1d/2h; complete intake; confirm or reschedule |
| Check-in | Kiosk or PWA at arrival; QR for queue |
| Visit | Telehealth or in-person |
| Results | Released per release rules; plain-language explainer (`health_records_lab_results`) |
| Bill | View statement (`billing_payments_mobile`); pay or plan |
| Follow-up | Auto-suggested if needed |

### 12.2 Family Connection / Messaging

Family-proxy permission with consent scope. Sees curated patient state (NICU portal, ICU family view). Can message (asynchronous) the care team — message lands on shift-aware nurse inbox.

### 12.3 Post-Care Education → Follow-up

`post_care_instructions` delivered to portal in patient's language. Symptom self-check at 48h / 7d (post-procedure) — escalates to a nurse if red-flag answers. Follow-up appointment auto-suggested.

---

## 13. Integration Workflows

### 13.1 HL7 Inbound

```
MLLP-RECEIVED → VALIDATED → PARSED → MAPPED-TO-CANONICAL → MATCHED-TO-PATIENT (EMPI)
             → APPLIED-TO-CHART → ACK-SENT
             ↘ FAILED → DEAD-LETTER → MANUAL-REVIEW
```

Latency target: < 5s end-to-end happy path. Dead-letter UI lets integration engineer fix and replay.

### 13.2 HL7 Outbound

Triggered by domain events (`patient.admitted.v1` → ADT^A01 to subscribers). Per-partner subscription map; per-partner retry policy.

### 13.3 DICOM Study Ingest

```
STORE-RECEIVED → DECODED → DEIDENTIFIED-IF-EXTERNAL → INDEXED
              → LINKED-TO-ORDER → AVAILABLE-IN-WORKLIST
```

WADO-RS ready. Hanging protocol applied per modality + body part.

### 13.4 Eligibility (270/271)

Real-time at registration. < 3s p95. Cached 24h.

### 13.5 Claim Submission & Remittance

Daily batch + on-demand. 837 outbound; 277CA monitored; 277 status polled; 835 ingested and posted within 1 business day of receipt.

### 13.6 ePrescribing Roundtrip

```
RX-SIGNED → NCPDP-NEW-RX-SENT → PHARMACY-RECEIVED-ACK
         → DISPENSED-NOTIFICATION (optional) → REFILL-REQUESTS-INBOUND
         → APPROVE / DENY / CHANGE
```

EPCS for controlled — DEA-mandated dual-factor at sign.

---

## 14. Cross-Workflow Dependencies — Where the Pieces Break

These are the **exact gaps** the user is seeing. v3 names them and fixes them.

### 14.1 The 12 Most Common Breaks

| # | Symptom | Root cause | v3 fix |
|---|---|---|---|
| 1 | Discharge ordered; bed shows occupied for hours | Bed state owned by floor admin separately from discharge order | Single state machine on `bed`; `discharge.ordered.v1` triggers it (§4.6) |
| 2 | Med ordered; pharmacy doesn't see for 20 min | No event between CPOE and pharmacy queue | `medication.order.signed.v1` is the trigger (§5.1) |
| 3 | Patient transferred; care team didn't update | Transfer changes location only, not team | `patient.transferred.v1` includes new care team; old team's view drops the patient |
| 4 | Critical lab called by phone; no inbox alert | Critical workflow lives in lab system, not the EHR | §7.2 callback loop with read-back capture in EHR |
| 5 | Admit ordered; floor surprised by arrival | No pre-admit notification or expected-arrival timer | §3.1 step 9–11 events update floor worklist |
| 6 | Charge captured; modifier missing → denial | Coding step decoupled from charge capture | Scrub engine runs at charge time and at claim time |
| 7 | AI alert fires; no clear next action | Alert and ordering are separate UIs | Alert card has the order set inline (§4.2) |
| 8 | Consent signed on paper; never reaches chart | Paper artifact, not an event | Tablet e-sign at point of consent → document attached → `consent.granted.v1` |
| 9 | Patient leaves AMA; family doesn't know | No communication trigger on AMA event | `patient.discharged_ama.v1` triggers family notification (if consented), social work, follow-up call |
| 10 | OR delayed; family in waiting room hears nothing | Family portal isn't on the case clock | Family portal subscribed to sanitized `or.case.status.changed.v1` (§3.2) |
| 11 | Discharge meds not ready when patient leaves | Discharge wizard didn't notify pharmacy | Wizard fires `discharge.rx.queued.v1`; pharmacy SLA timer starts |
| 12 | Two providers ordering the same thing | No order-board view across providers | Patient's open-orders panel visible to all team; CPOE dup-therapy check (§15.2 of v2) |

### 14.2 The four primitives that prevent all of these

1. **One state machine per resource** (§1.1).
2. **Events for handoffs** (§1.2).
3. **Workflow phase on patient header** (§2.1) — every clinician knows where the patient is, always.
4. **Action queue per role** (§2.2) — every role's screen tells them what's next.

If you build only those four, half the workflow brokenness goes away — even before the rest of v2 is finished.

---

## 15. Workflow → Module → KPI Mapping

| Workflow | Primary modules touched | KPI(s) |
|---|---|---|
| ED journey | er_triage_mission_control, diagnosis_consultation_workspace, lab, radiology, admit, transport, bed | Door-to-doc, ED LOS, LWOT |
| Surgery journey | scheduling, pre-op, OR command, sterile processing, PACU, discharge | First-case on-time, turnover, cancellation |
| OPD visit | booking, kiosk, OPD, coding, billing | No-show, visit cycle time, charge lag |
| Code Blue | code recorder, page, crash cart, peer review | Page-to-team-arrival, ROSC |
| Sepsis | predictor, action card, CPOE | Door-to-bundle, mortality |
| Stroke | stroke mission control, CT, pharmacy, ICU | Door-to-needle, door-to-puncture |
| Bed turnover | bed mgmt, EVS, transport | Discharge-to-out-the-door, bed turn time |
| CPOE-eMAR | CPOE, pharmacy, eMAR, charge | Order-to-admin, missed-dose rate |
| Lab + critical | LIS, callback, provider inbox | Result TAT, critical-callback compliance |
| Charge → claim → 835 | CDM, charge, claim, RCM, denial | Days in AR, clean-claim rate, denial rate |
| AI alert | predictor, rationale, action card | Acceptance rate, false-positive rate |
| Patient self-service | portal, kiosk, billing-mobile | Portal adoption, online-payment % |

---

## 16. Acceptance Tests (one per workflow, demo-ready)

These are the demos that prove v3 is built. Each is scripted as a *single user story end to end*.

1. **ED to Floor in 12 minutes (synthetic)** — see §3.1.7.
2. **Scheduled Surgery happy path** — patient books, gets reminders, checks in via kiosk, time-out runs, OR finishes, PACU clears, discharge wizard generates summary + Rx + transport, all in stage env.
3. **Code Blue under 3 minutes** — telemetry simulator triggers asystole; team is paged; recorder is used; code is closed; debrief runs; cart restock task created.
4. **Sepsis bundle within 60 min** — predictor fires; action card guides clinician; bundle ticks green; reassessment fires.
5. **Stroke door-to-needle < 60 min** — EMS pre-alert; CT on hold; team paged; tPA given; ICU bed ready.
6. **Bed turnover under 45 min** — discharge order → physical departure → EVS turn → ready → assigned → admit, all on one timeline, no phone calls.
7. **CPOE allergy block + override** — rx an allergic med; system blocks; override with reason; pharmacy verifies; nurse administers; charge posts.
8. **Critical lab callback** — synthetic K+ 2.6 results; auto-page; provider acks with read-back captured; documented; closed-loop verified in audit timeline.
9. **Eligibility + estimate at registration** — register synthetic patient; 270 sent; 271 received; estimate displayed; financial responsibility e-signed.
10. **Denial → appeal → paid** — synthetic 277 denial for "no auth"; routed to specialist; appeal letter generated from template; resubmitted; 835 posts payment.
11. **HL7 ADT inbound roundtrip** — partner system sends A01; patient created; floor notified; UI updates within 5s.
12. **Patient self-service** — patient registers in PWA, books, gets reminders, checks in, has visit (or telehealth), receives plain-language results, pays online.

If all 12 demos pass, the platform is real.

---

## 17. Appendix — Workflow status check on existing v1 mocks

Of the 188 mocks in v1, here's the workflow gap each has today (the "broken pieces"). Mocks not listed are decorative or already standalone.

| Mock | Today | After v3 |
|---|---|---|
| `dashboard_overview` | KPIs static | Live tiles fed by events; click-through to action queues |
| `er_triage_mission_control` | Standalone queue | Wired to admit/transfer/discharge via §3.1 state machine |
| `ipd_bed_management` | Mock grid | Single source of `bed` state across discharge/EVS/transport (§4.6) |
| `surgical_suite_or_command_center_*` | Status grid | Case-level state machine (§3.2); SPD + anesthesia + family portal subscribed |
| `sterile_processing_*` | Tray status | Tray state tied to OR case timeline; BI failure cascades |
| `lab_order_management` | List of orders | Hooked into specimen lifecycle + critical callback (§5.2, §7.2) |
| `pharmacy_inventory` | Inventory | Tied to reorder workflow + dispensing events (§5.1, §8.2) |
| `prescription_writer` | Compose Rx | Full CPOE safety pipeline + Surescripts ePrescribe (§5.1) |
| `patient_transport_logistics` | Request list | Auto-created from `bed.ready`+`admission.requested`; porter PWA closes loop (§4.7) |
| `referral_management_system` | Referral list | Closed-loop with appointment + report-back (§5.7) |
| `billing_*` | Static views | Live RCM workflow with 270/271, 837/835, denial routing (§6) |
| `family_patient_care_tracker` | Static | Subscribed to OR + ICU events for the linked patient (§3.2, §3.6) |
| `urgent_clinical_alerts` | Toast list | Backed by notification service with TTL/escalation (§4.x, §6 of v2) |
| `ai_intervention_audit_oversight` | Static stats | Real adoption/dismissal events from §11.1 |
| `discharge_workflow / summary` | Forms | Wizard fires Rx, instructions, follow-up, transport in one click (§4.6, §3.1) |
| `community_partner_portal` + `partner_onboarding_setup` | Standalone | Tied to closed-loop referral (§5.7) and SDOH workflow |

---

*End of Design PRD v3 — Workflows.*

**You now have:**
- v1 — Screens (188 mocks).
- v2 — Platform & real-time architecture.
- v3 — Workflows that connect them.

Build the four primitives in §14.2 first, the Phase-1 demos in §16 second, and the rest of v2 around them. The "broken pieces" stop being broken.