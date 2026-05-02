# Meditech Hospital Web — PRD v2 (Real-Time, End-to-End, Implementation-Ready)

> **Supersedes / extends:** Meditech Hospital Web PRD v1
> **Scope:** Closes gaps in v1, adds real-time architecture, identifies missing modules and cross-cutting concerns, and provides phased implementation specs with acceptance criteria.
> **Audience:** Eng leads, product, security, compliance, clinical informatics, DevOps.
> **Status:** Draft for build. Every section here is meant to be turned into Jira epics, ADRs, or runbooks.

---

## 0. How to use this document

PRD v1 already enumerates the **188 mocks** and the as-built React/FastAPI scaffold. **v2 does NOT re-list those modules.** Instead it:

1. **Audits v1** and lists what's missing or under-specified (Section 2).
2. Specifies the **real-time fabric** the entire app should run on (Section 3).
3. Specifies **cross-cutting concerns** v1 mostly hand-waved — auth/RBAC, audit, notifications, integrations, search, files, accessibility, i18n, security, observability, testing (Sections 4–14).
4. Specifies **new clinical/operational modules** not in v1 (Section 15).
5. Gives an **updated data model & API design** (Sections 16–17).
6. Gives a **phased roadmap with acceptance criteria** ready for sprint planning (Sections 18–19).

If a section conflicts with v1, **v2 wins**.

---

## 1. Executive Summary

### What's changing

v1 is excellent as a screen-by-screen catalog but treats Meditech as a **request/response CRUD app**. A hospital is not a CRUD app. It is a **stream of events** — admissions, vitals, alarms, orders, results, transports, codes — that must be observed, routed, acknowledged, and audited in seconds. v2 reframes Meditech around three pillars:

1. **Event-driven core.** Every state change is an event, persisted, replayable, and broadcast to subscribed UIs and integrations.
2. **Defense-in-depth on PHI.** Authn, authz, audit, encryption, and break-glass are first-class — not a roadmap line item.
3. **Closed-loop integrations.** HL7/FHIR/DICOM/X12/NCPDP are spec'd as products of their own, not "TBD."

### Gap summary (high level)

| Area | v1 status | v2 commitment |
|---|---|---|
| Real-time updates | Roadmap item only | **Day-1** WebSocket + SSE, defined topics, defined latencies |
| RBAC / ABAC | "stdlib pbkdf2 + bearer" | Full role × resource × action matrix + ABAC for PHI + break-glass |
| Audit log | Roadmap | Immutable append-only log on every mutation, every read of PHI |
| HL7 / FHIR / DICOM / X12 | "TBD integrations" | Spec'd interface engine + message catalog |
| Notifications & paging | Scattered across mocks | Unified notification service with channels, severities, routing |
| EMPI / patient matching | Not mentioned | Dedicated module, deterministic + probabilistic match |
| CPOE safety (allergy, DDI, dose range, duplicate therapy) | Implicit | Required pre-sign checks with override-with-reason |
| Consent & advance directives | Partial | Full consent registry, versioning, scope, expiry |
| Document/imaging management | Not mentioned | DICOMweb viewer, attachment store, e-sign |
| Reporting / regulatory exports | One mock | Report builder, scheduled jobs, regulatory packs (CMS, JCAHO, state) |
| Mobile / offline | Roadmap | PWA with offline-safe queues for vitals, MAR, transport |
| Accessibility | Not mentioned | WCAG 2.1 AA, keyboard-only, screen-reader-tested |
| i18n / l10n | Not mentioned | English + Spanish + Hindi day-1; RTL ready |
| Observability | Not mentioned | OTel traces, Prom metrics, structured JSON logs, on-call runbooks |
| Disaster recovery | Not mentioned | RPO 5min / RTO 30min for clinical core |
| Testing | Not mentioned | Unit + contract + e2e + clinical-scenario + chaos tiers |

### Non-goals (out of scope for v2)

- Native iOS/Android apps (PWA is the strategy).
- Custom EHR replacement of in-place systems (Meditech sits **next to** or **on top of** existing EHRs via FHIR; we are not rebuilding Epic/Cerner).
- Clinical AI model training infrastructure (we host inference + governance, not training fleets).

---

## 2. Gap Analysis vs PRD v1

### 2.1 Modules referenced in v1 mocks that lack a spec

These appeared in mock signals but had no real spec — v2 promotes them to first-class:

| Concern | Where it surfaces in v1 | v2 location |
|---|---|---|
| Patient identity / EMPI / duplicate merge | Implicit in `patients` table | §15.1 |
| CPOE order entry with safety checks | Implicit in 4.B.9, 4.B.21 | §15.2 |
| Allergy & drug-interaction checking | Not specified | §15.3 |
| Medication reconciliation (admit/transfer/discharge) | 4.B.6 mentions "pharmacy reconciliation" | §15.4 |
| Consent & advance directives registry | 4.G.31 mentions DNR | §15.5 |
| e-Signature / attestation | Implicit ("sign-out attestation") | §15.6 |
| Document & imaging (DICOM) management | 4.E.4–4.E.6 mention "imaging" only | §15.7 |
| Clinical pathways / order sets | 4.B.9 mentions "Order Set" | §15.8 |
| Bed-assignment optimizer | 4.B.4 mentions assign/release | §15.9 |
| Acuity scoring (NEWS2, MEWS, SOFA, qSOFA) | 4.C.* mentions triage levels | §15.10 |
| Family/visitor management & wayfinding | 4.B.16, 4.G.15 | §15.11 |
| Translation / language services | Not mentioned | §15.12 |
| Self-service kiosks & check-in | Not mentioned | §15.13 |
| Insurance eligibility & prior auth | 4.I.4 partial | §15.14 |
| Patient-friendly billing & payment plans | 4.I.3 partial | §15.15 |
| Charge capture (CDM) | Not mentioned | §15.16 |
| Code-cart & crash-cart inventory | Implicit in pharmacy | §15.17 |
| Adverse event reporting (RL/Datix) | 4.J.18 partial | §15.18 |
| Mortality review & M&M | 4.J.16 mentions M&M | §15.18 |
| Donor & blood-product traceability (full chain) | 4.E.8 inventory only | §15.19 |
| Sleep/specimen storage chain-of-custody | 4.E.2 partial | §15.20 |

### 2.2 Cross-cutting concerns absent from v1

- Real-time event fabric (§3)
- AuthN/AuthZ/SSO/MFA (§4)
- Audit logging (§5)
- Notification & paging service (§6)
- Integration engine (§7)
- Search (§8)
- Files & documents (§9)
- Reporting & exports (§10)
- Mobile / PWA / offline (§11)
- Accessibility & i18n (§12)
- Security & compliance (§13)
- Observability, SLOs, DR (§14)

### 2.3 Tech-stack gaps to close

| v1 says | v2 requires |
|---|---|
| SQLite | PostgreSQL 15+ (SQLite OK only for local dev) |
| Single-process FastAPI | FastAPI behind Uvicorn workers + a separate **realtime gateway** (FastAPI websockets or a dedicated service) + Redis Streams / NATS for pub-sub |
| No background jobs | Celery or Arq (Redis-backed) for HL7 ingestion, scheduled exports, retraining, retries |
| No cache | Redis for sessions, hot-paths, rate limits |
| No object store | S3-compatible (MinIO local, S3 prod) for DICOM, PDFs, exports |
| No search | OpenSearch (or PG full-text for v1.1) |
| No secret store | Vault / AWS Secrets Manager — no plaintext secrets in repo or env files committed |
| No CI/CD | GitHub Actions: lint → typecheck → unit → contract → e2e → SBOM → deploy |
| No infra-as-code | Terraform for cloud, Helm for k8s |

---

## 3. Real-Time Architecture

### 3.1 Why real-time

Hospitals run on **time-critical signals**. A spec that returns "the bed grid" via polling every 30s can't power code blue, ED triage, OR turnover, sepsis alerts, or transport dispatch. v2 designs every clinical surface as a **subscriber to an event stream** with REST as the slow path for full reads, mutations, and pagination.

### 3.2 Component diagram (logical)

```
┌─────────────┐    ┌─────────────────┐    ┌──────────────────────┐
│ React App   │◄──►│ Realtime Gateway│◄──►│ Pub/Sub Bus (NATS or │
│ (PWA)       │ WS │ (FastAPI WS +   │    │  Redis Streams)      │
└─────────────┘    │  SSE fallback)  │    └──────────┬───────────┘
       │           └─────────────────┘               │
       │ REST                                        │
       ▼                                             │
┌─────────────┐    ┌────────────────┐    ┌──────────▼───────────┐
│ API (FastAPI│◄──►│ PostgreSQL +   │───►│ Outbox → Event Relay │
│  workers)   │    │ Redis cache    │    │ (transactional outbox)│
└──────┬──────┘    └────────────────┘    └──────────────────────┘
       │                                             ▲
       ▼                                             │
┌─────────────────┐    ┌──────────────────┐    ┌─────┴────────┐
│ Background jobs │    │ Integration eng. │◄──►│ HL7/FHIR/X12 │
│ (Celery/Arq)    │    │ (Mirth-equiv)    │    │ external     │
└─────────────────┘    └──────────────────┘    └──────────────┘
```

### 3.3 Eventing model

Every mutation in any service follows the **transactional outbox** pattern:

1. Service writes the domain row **and** an `events_outbox` row in the same Postgres transaction.
2. A relay reads `events_outbox` (LISTEN/NOTIFY or polling cursor) and publishes to the bus.
3. The realtime gateway, integration engine, audit logger, and analytics sink all consume from the bus.

This guarantees:
- No "we updated the DB but forgot to broadcast" bugs.
- Replayability (events live ≥7 days for live consumers, are archived to object storage indefinitely).
- Multiple consumers without coupling.

### 3.4 Event taxonomy

Topic naming: `meditech.<domain>.<entity>.<verb>.<version>`

| Topic | Producers | Consumers | Latency target |
|---|---|---|---|
| `meditech.adt.patient.admitted.v1` | Admissions API, HL7 ADT^A01 | Bed mgmt UI, pharmacy, billing, infection control | < 2s |
| `meditech.adt.patient.transferred.v1` | Bed assign, HL7 ADT^A02 | Transport, EVS, ICU | < 2s |
| `meditech.adt.patient.discharged.v1` | Discharge API, HL7 ADT^A03 | Billing, pharmacy, EVS, post-care portal | < 2s |
| `meditech.ed.visit.triaged.v1` | ED Mission Control | Charge nurse, attending, bed mgmt | < 1s |
| `meditech.vitals.recorded.v1` | Bedside devices, manual entry | Monitor wall, NEWS2 calc, sepsis predictor | < 500ms |
| `meditech.alert.created.v1` | Sepsis, deterioration, code blue | Pager service, charge nurse, attending | < 500ms |
| `meditech.lab.order.placed.v1` | CPOE | Lab LIS, phlebotomy queue | < 2s |
| `meditech.lab.result.released.v1` | LIS, HL7 ORU^R01 | Provider inbox, patient portal (with delay), AI predictors | < 2s |
| `meditech.imaging.study.completed.v1` | PACS, HL7 ORU | Radiology worklist | < 5s |
| `meditech.med.administered.v1` | eMAR scan | Pharmacy, billing, alert engine | < 2s |
| `meditech.bed.status.changed.v1` | Bed mgmt, EVS | Throughput dashboards, transfer center | < 1s |
| `meditech.transport.request.dispatched.v1` | Transport mgmt | Porter mobile, location tracker | < 1s |
| `meditech.or.case.status.changed.v1` | OR command center | Sterile processing, PACU, family portal | < 2s |
| `meditech.billing.charge.posted.v1` | Charge capture, eMAR | RCM, claims | < 5s |
| `meditech.claim.status.changed.v1` | EDI 277/835 ingest | RCM dashboard, denial mgmt | < 5s |
| `meditech.security.access.granted.v1` | Door reader | Security cmd, audit | < 1s |
| `meditech.audit.event.recorded.v1` | All services | SIEM, audit warehouse | best effort |

Every event has a stable schema (versioned). Schemas live in `/schemas/events/*.json` (JSON Schema or Avro), are CI-validated against producers, and are published to a registry consumers read at startup.

### 3.5 Realtime Gateway

- **Transport:** WebSocket primary, SSE fallback (some hospital networks block WS upgrade), long-poll last resort.
- **Auth:** the gateway accepts a short-lived (≤5min) signed ticket fetched from `POST /api/auth/realtime-ticket`. JWT kept out of the URL.
- **Subscription:** clients send `{op: "subscribe", topics: ["bed.changed", "alert.created"], filters: {ward_id: 4}}`. Gateway validates the user's RBAC scope per topic+filter before subscribing.
- **Backpressure:** gateway drops to "snapshot + delta" mode if a client falls > N events behind.
- **Heartbeat:** 20s ping; client reconnects with `last_event_id` for replay.
- **Multiplex:** one socket per tab; topics namespaced.

### 3.6 Real-time UI patterns

| Surface | Pattern |
|---|---|
| Dashboards (Operations Hub, ED Mission Control, OR Command, NICU) | Snapshot-on-load + live patch via topic deltas. Re-snapshot every 5 min as a safety net. |
| Vitals monitor walls | Pure event stream (vitals at 1Hz–0.1Hz depending on device). UI ring-buffer last 12h client-side. |
| Alert toasts / pager | Push from `alert.created`. Client must `POST /alerts/{id}/ack` within configured TTL or auto-escalate. |
| Bed grid | Optimistic UI: assign action shows pending state, confirms on `bed.status.changed` echo. |
| Chat / huddle | Real-time presence + typing indicators. |

### 3.7 What does **NOT** go through real-time

- Billing reports, regulatory exports, training catalog, policy library, vendor renewals — all polling/refresh on user action. Don't waste a socket on data that updates daily.

### 3.8 Latency budgets (p95)

| Class | Budget |
|---|---|
| Code Blue / Rapid Response push | 500ms (event creation → pager device) |
| Vitals out-of-range alert | 1s |
| Bed status / transport dispatch | 2s |
| Order/result reflection in inbox | 3s |
| Dashboard tile updates | 5s |
| HL7 inbound message → UI reflection | 10s |

---

## 4. Identity, Authentication, Authorization

### 4.1 AuthN

- **SSO** via OIDC (Okta / Azure AD / Auth0 — pluggable). Local password is **only** for emergencies and break-glass accounts.
- **MFA** required for all clinicians, billing, HR, IT — TOTP minimum, WebAuthn preferred.
- **Sessions** ≤ 12h working hours, auto-lock at 15min idle on shared workstations (configurable per area: ED bays = 5min, admin office = 60min).
- **Workstation modes:** "shared workstation" mode supports tap-and-go with badge readers (PIV/PKI or proximity). Login event is itself an auditable action.
- **Patient portal auth:** separate identity domain. Email + TOTP. Password reset via verified email + DOB + last-4 SSN gated by rate-limit.

### 4.2 AuthZ — RBAC + ABAC

Coarse layer (RBAC) gates *which screens & APIs you may use*. Fine layer (ABAC) gates *which records*.

#### Role catalog (canonical)

`admin_executive`, `admin_operations`, `dept_chief`, `attending`, `resident`, `fellow`, `medical_student`, `nurse`, `charge_nurse`, `nurse_practitioner`, `physician_assistant`, `ed_physician`, `surgeon`, `anesthesiologist`, `pharmacist`, `pharmacy_tech`, `lab_tech`, `radiologist`, `radiology_tech`, `respiratory_therapist`, `physical_therapist`, `occupational_therapist`, `dietitian`, `social_worker`, `chaplain`, `bioethics_member`, `care_coordinator`, `case_manager`, `transport_porter`, `evs_staff`, `security_officer`, `bio_med_engineer`, `infection_preventionist`, `billing_specialist`, `coder`, `payer_contract_mgr`, `hr_credentialing`, `compliance_officer`, `legal_counsel`, `ai_engineer`, `data_scientist`, `clinical_researcher`, `irb_member`, `public_health_officer`, `patient`, `family_proxy`, `community_partner`, `vendor`, `launch_lead`, `super_user`.

#### Resource × Action matrix (excerpt — full matrix lives in `auth/policy.yaml`)

| Resource | View own | View any | Create | Update | Delete | PHI export |
|---|---|---|---|---|---|---|
| `patient` | patient (self), family_proxy (linked) | attending, nurse, charge_nurse, ed_physician, registrar, billing_specialist (limited fields) | registrar, ed_physician | attending, nurse, registrar | admin_operations | compliance_officer + audit reason |
| `clinical_note` | patient (after release) | attending, nurse on patient's care team | attending, resident (co-sign), nurse (limited types) | author within 24h, attending always | none (addendum only) | compliance_officer |
| `prescription` | patient | attending, pharmacist | attending, NP, PA | author or supervising attending | author within 24h | compliance_officer |
| `lab_result` | patient (after release window) | attending, nurse, lab_tech | lab_tech | lab_tech (corrected result) | none | compliance_officer |
| `claim` | n/a | billing_specialist, payer_contract_mgr | billing_specialist | billing_specialist | none | compliance_officer |
| `audit_log` | n/a | compliance_officer | system only | none | none | compliance_officer + dual approval |

#### ABAC rules (PHI scoping)

ABAC engine evaluates `(subject, action, resource, env) → permit | deny | break_glass`.

Examples:
- A nurse can `view` `patient` only if `patient.ward_id ∈ subject.ward_assignments` for the **current shift**.
- An attending can `view` `patient` only if assigned to the patient's care team or covering for someone who is.
- VIP / restricted patients (employee, executive, public figure) require a higher clearance and **always** trigger an immediate audit alert when accessed.
- A radiologist can `view` `imaging_study` for any patient, but `view` `note` only if the note is `kind=consult` to radiology.

#### Break-glass

When a clinician needs PHI access outside their normal scope (covering, code blue across units, ED consult), they may invoke break-glass:

1. UI: "Break-glass access" button on the denied screen.
2. Required: free-text reason (≥ 20 chars), category (code, consult, coverage, emergency-other), patient confirmation.
3. Access granted for 60 min, full read+write logged with `break_glass=true`.
4. Charge nurse and compliance get a real-time event; weekly review by compliance is mandatory.

### 4.3 Tenant isolation

Every row in PHI tables carries `tenant_id` (already on `users` per v1). All queries are wrapped by middleware that injects `tenant_id = subject.tenant_id`. **No cross-tenant joins are possible at the ORM layer.** Penetration test must prove this.

### 4.4 Service-to-service auth

- mTLS within the cluster (service mesh: Istio/Linkerd).
- Inter-service JWT with short TTL (≤ 5min) signed by the cluster CA.
- HL7/FHIR external partners use mutual TLS + IP allow-list + per-partner API key with rotation.

---

## 5. Audit Logging

### 5.1 What gets logged

- **Every** mutation (create/update/delete) on any resource.
- **Every read of PHI**, with a few exceptions for high-volume telemetry (monitor wall scrolling) where reads are aggregated.
- Auth events: login, logout, MFA challenge, lockout, role change, permission change.
- Break-glass invocations.
- Configuration changes (RBAC policy, alert thresholds, AI model promotion).
- Failed authz attempts (for SIEM).

### 5.2 Schema

```
audit_logs(
  id UUID PK,
  ts TIMESTAMPTZ,
  tenant_id,
  actor_user_id,
  actor_role,
  actor_ip,
  actor_user_agent,
  action ENUM('create','read','update','delete','login','logout','export','print','break_glass','override'),
  resource_type,            -- 'patient','note','rx',...
  resource_id,
  patient_id,               -- nullable; surfaces PHI subject
  reason,                   -- free text for break-glass / overrides
  before JSONB,             -- previous state hash + redacted snapshot
  after JSONB,
  request_id,               -- traceable to OTel span
  hash CHAR(64),            -- sha256 of (prev_hash || row content) — tamper-evident chain
  prev_hash CHAR(64)
)
```

### 5.3 Properties

- **Append-only at the DB level.** Postgres role for app has INSERT only; SELECT/UPDATE/DELETE forbidden. Compliance-officer role has SELECT.
- **Tamper-evident chain.** Each row hashes prev row's hash; nightly job snapshots head-hash to immutable storage (S3 Object Lock / WORM) and emails compliance.
- **Retention.** ≥ 6 years (HIPAA) for clinical PHI access, ≥ 7 years for billing audit. Configurable per data class.
- **Search.** Compliance UI lets investigators query by patient, actor, time range, resource, action, with reason.

### 5.4 Where it surfaces in the product

- **System Administration & Compliance** (v1 §4.J.21) — RBAC change log, integration changes.
- **HIPAA Audit Trail** (v1 §4.J.21) — PHI access by actor.
- **Bioethics audit logs** (v1 §4.G.32).
- **AI Audit Oversight** (v1 §4.N.3) — AI prediction acceptance/dismissal feeds into audit too.
- **Regulatory Export Center** (v1 §4.J.22) — pre-built reports.

---

## 6. Notifications & Paging

### 6.1 Channels

| Channel | Delivery | Use |
|---|---|---|
| In-app toast | WS push | Default for routine alerts when user is in-app |
| In-app inbox | Persisted, badged | All alerts, ack/dismiss persists |
| Push (PWA) | Web Push | When user is mobile-installed PWA, away from desk |
| SMS | Twilio (or equiv) | High-severity escalations to phones not in PWA |
| Voice / page | Vocera, Spok, RTLS pagers | Code blue, rapid response, STAT consults |
| Email | SES / SMTP | Non-urgent (training due, schedule changed) |
| Secure messaging | Internal only | Routine clinical comms |

### 6.2 Severity & routing

| Severity | Examples | Default channels | Escalation |
|---|---|---|---|
| `info` | Schedule reminder, training due | in-app, email | none |
| `low` | Result released, charge posted | in-app | none |
| `medium` | Vitals trending, lab abnormal-non-critical | in-app, push | reroute to charge nurse if unack 15min |
| `high` | Critical lab, sepsis predictor, deteriorating | in-app, push, SMS | reroute to attending if unack 5min |
| `critical` | Code blue, rapid response, mass casualty, allergy override | in-app, push, SMS, page, voice | parallel to entire team, never silenced |

### 6.3 Acknowledgment & TTL

- Each notification has a TTL and an ack policy: `single_recipient` or `team_first_ack`.
- Unacked → escalation chain (defined per role, per unit, per shift).
- Acks are events (`notification.acknowledged.v1`), audited.

### 6.4 Quiet hours and DND

- Personal quiet hours respected for `info`, `low`, `medium`. **Critical/high override DND** with on-screen banner explaining override.
- Per-unit policies (e.g., NICU at night reduces non-critical pages).

### 6.5 De-duplication

- Same `(actor_resource, severity, recipient)` within N seconds is collapsed.
- Sepsis predictor specifically uses session-aware dedup so a 6h reassessment doesn't re-fire.

---

## 7. Integration Layer (Interface Engine)

### 7.1 Why a separate engine

Hospital integrations have their own lifecycle (down for vendor maintenance, lossy networks, ack timing). v2 introduces an **interface engine service** (Mirth-equivalent) that is the only thing on the network with HL7/X12/NCPDP credentials. It:

- Terminates inbound MLLP, sftp drops, X12 envelopes, NCPDP messages.
- Translates → canonical FHIR-aligned events on the bus.
- Translates outbound canonical events → message families partners require.
- Holds retry queues, ack/nack state, and dead-letter inspection UI.

### 7.2 HL7 v2 messages supported

| Message | Direction | Trigger | Maps to |
|---|---|---|---|
| ADT^A01 admit | in/out | admission | patient.admitted |
| ADT^A02 transfer | in/out | unit transfer | patient.transferred |
| ADT^A03 discharge | in/out | discharge | patient.discharged |
| ADT^A04 register outpatient | in/out | OPD reg | patient.registered |
| ADT^A08 update | in/out | demographic update | patient.updated |
| ADT^A11 cancel admit | in/out | cancellation | patient.admit_cancelled |
| ORM^O01 order | out | CPOE | order.placed |
| ORU^R01 result | in | lab/imaging result | lab.result.released |
| MDM^T02 doc notification | in/out | scanned doc | document.created |
| SIU^S12 schedule | in/out | OR/OPD scheduling | appointment.scheduled |
| DFT^P03 financial | out | charge capture | charge.posted |
| BAR^P01 billing acct | out | account create | account.created |
| MFN^M02 master files | in | provider master | provider.upserted |
| VXU^V04 immunization | in/out | vax record | immunization.recorded |

### 7.3 FHIR R4 resources exposed

`Patient`, `Encounter`, `Observation`, `MedicationRequest`, `MedicationAdministration`, `AllergyIntolerance`, `Condition`, `Procedure`, `DiagnosticReport`, `ImagingStudy`, `ServiceRequest`, `CarePlan`, `CareTeam`, `Practitioner`, `PractitionerRole`, `Organization`, `Location`, `Schedule`, `Slot`, `Appointment`, `Coverage`, `ExplanationOfBenefit`, `Consent`, `DocumentReference`, `Bundle`, `OperationOutcome`.

Read endpoints public for partners with SMART-on-FHIR; write endpoints scoped per integration agreement.

### 7.4 DICOM / Imaging

- DICOMweb (QIDO-RS, WADO-RS, STOW-RS) for browser viewing.
- DIMSE C-STORE/C-FIND/C-MOVE for PACS bridges.
- Viewer: OHIF or Cornerstone.js, embedded in Radiology Worklist (v1 §4.E.4).
- Studies stored in object store; metadata indexed in Postgres.

### 7.5 X12 EDI for revenue cycle

- 270/271 — eligibility inquiry / response (real-time at registration).
- 276/277 — claim status.
- 278 — referral / prior auth.
- 837P/I — professional & institutional claim submission.
- 835 — remittance advice ingest, auto-posted to invoices.
- 277CA — claim acknowledgement.

### 7.6 NCPDP for ePrescribing

- SCRIPT for new Rx, refill, change, cancel.
- Surescripts directory lookup.
- Formulary & benefit (RxBenefit) for real-time pricing & PA at prescribing.
- Controlled substance: EPCS with two-factor (FIPS-validated) at sign.

### 7.7 Device integration

- IHE PCD-01 for vital sign ingest from monitors (Philips, GE, Mindray).
- HL7 v2 ORU for point-of-care devices.
- Bluetooth/MQTT pipeline for home health & wearables.

### 7.8 Public health & registries

- Syndromic surveillance (HL7 v2 to state/regional HIE).
- ELR (electronic lab reporting) for reportable conditions.
- Cancer registry, trauma registry, immunization registry submission packs.

---

## 8. Search & Discovery

### 8.1 Patient search (top use)

- Search bar (global, hotkey `⌘K` / `Ctrl+K`) finds **patients, providers, orders, beds, locations, documents** in one box.
- Patient lookup: MRN, name, DOB, last 4 SSN, phone — typo-tolerant, prefix match, fuzzy.
- Returns within **300ms p95** for 1M-patient corpus.
- Uses OpenSearch for full-text + Postgres trigram for name fuzzy. EMPI uses deterministic + probabilistic match (Fellegi-Sunter) on (name, DOB, sex, address, phone, SSN-last4).

### 8.2 Other search surfaces

- Order catalog (by name, code, alias) for CPOE.
- Drug formulary (by name, ingredient, brand, NDC).
- Diagnosis (ICD-10) and procedure (CPT/HCPCS) pickers.
- Knowledge base & policy library full-text (v1 §4.J.14, §4.J.15).
- Clinical trials matcher search (v1 §4.N.13).

### 8.3 PHI in search

Search results respect ABAC. A nurse searching for a patient outside their unit gets a "limited preview" (name + MRN) and a break-glass option — never full demographics or chart from search.

---

## 9. Files, Documents & Imaging

### 9.1 Document types

Scanned consents, advance directives, photo IDs, insurance cards, external records, faxes (in/out), photos of wounds (with consent), and discharge summaries (PDF render).

### 9.2 Storage

- Object store (S3-compatible) with **server-side encryption with customer-managed keys (SSE-CMK / KMS)**.
- Per-object IAM, signed URLs with ≤ 5min TTL.
- Versioning + Object Lock for immutable docs (signed consents, finalized notes).
- Anti-virus scan on upload (ClamAV in pipeline).

### 9.3 Document service API

```
POST /api/v1/documents       -> uploads (multipart) → object store, returns DocumentReference
GET  /api/v1/documents/:id   -> metadata
GET  /api/v1/documents/:id/content -> signed URL
POST /api/v1/documents/:id/versions
POST /api/v1/documents/:id/sign  -> e-sign event (see §15.6)
```

### 9.4 DICOM viewer

Embedded OHIF or Cornerstone3D in Radiology Worklist & Patient Profile imaging tab. Supports MPR, windowing, measurements, hanging protocols, and basic comparison to prior studies.

### 9.5 Print & label

- Wristbands (admit, allergy red band), specimen labels, blood-product labels.
- Printer registry per workstation; Zebra/Brother label printers via IPP / IPP-USB / PrintNode.
- Print events audited (who printed what wristband, when).

---

## 10. Reporting, Exports & Analytics

### 10.1 Operational reports (built-in)

Census reports, ED throughput, OR utilization, LOS by DRG, denial reasons, AR aging, productivity, payer mix, infection rates, hand-hygiene compliance, training completion, credentialing renewals.

### 10.2 Regulatory packs

- **CMS:** IQR, OQR, Promoting Interoperability, MIPS, HCAHPS submission files.
- **JCAHO:** core measures, ORYX.
- **State:** trauma registry, cancer registry, communicable disease.
- **Federal:** NHSN (CDC), Meaningful Use replacements.

Each pack: documented field-by-field mapping, automated nightly build, signed-off by compliance, transmitted via the regulatory_export_center module (v1 §4.J.22).

### 10.3 Self-service reporting

- A "report builder" UI (drag fields from a model into rows/cols/filters), scoped by role.
- Saved reports, scheduled to email/sftp.
- Underlying engine: a read replica + column store (ClickHouse or Postgres + materialized views) so OLAP queries don't touch OLTP.

### 10.4 Data warehouse

- ETL via Debezium → Kafka/NATS → ClickHouse (or BigQuery/Snowflake managed).
- De-identified mart for research (HIPAA Safe Harbor or Expert Determination — documented).

### 10.5 Exports

- Patient-requested record export (HIPAA Right of Access) within 30 days, returned as a FHIR Bundle + PDF + DICOM CD.
- Audit export for compliance investigations.
- Bulk FHIR (`/api/fhir/$export`) for partners under BAA.

---

## 11. Mobile, PWA, Offline

### 11.1 PWA strategy

- One codebase (React + Vite + Workbox).
- Installable on iOS/Android home screen.
- Offline-first for **specific** use cases (see below) — most surfaces require connectivity.

### 11.2 Surfaces designed offline-safe

| Surface | Offline behavior |
|---|---|
| Vitals capture (mobile) | Queue locally (IndexedDB), sync when online; conflict resolution = last-write-wins **only if** server hasn't recorded the same `(patient, ts, vital)` |
| eMAR scan | Queue admin events (RFC3339 ts client-side), sync, server validates ts ≤ now and recompiles MAR |
| Transport porter task list | Cached for shift; status changes queue and sync |
| Patient education / discharge handouts | Cached PDF for handoff |
| Code-blue checklist | Read-only cached |

### 11.3 Surfaces that **never** allow offline writes

- CPOE order signing (requires live DDI/allergy/dose check).
- Controlled-substance Rx (EPCS requires live two-factor).
- Charge posting.
- Anything that crosses tenant boundaries.

### 11.4 Sync conflict UX

- Banner: "X items pending sync."
- Conflict modal lists the field, server value, your value, resolution (keep mine / keep server / merge / manual).

### 11.5 Push & background sync

- Web Push for notifications.
- Background sync for queued writes (with retries and exponential backoff).

---

## 12. Accessibility, Internationalization, Localization

### 12.1 Accessibility — WCAG 2.1 AA, day-1

- All interactive elements keyboard-reachable, visible focus, ARIA labels.
- Color is **never** the only indicator — triage levels also use number badges; alarm states use icon + text.
- Contrast ratio ≥ 4.5:1 for body text, ≥ 3:1 for large text.
- Screen-reader tested (NVDA + VoiceOver) on the 25 highest-traffic pages.
- Reduced-motion preference respected; live-update animations switch to static.
- Form errors announced via `aria-live="polite"`; critical alerts `aria-live="assertive"`.
- Hand-off / time-to-interactive measured for low-end devices used at point of care.

### 12.2 i18n

- All strings via `i18next` (or equivalent), no hard-coded text in components.
- Languages day-1: `en-US`, `es-US`, `hi-IN`. Day-30: `zh-CN`, `ar`. RTL CSS verified.
- Date/time/number formatting via `Intl`. **Default time zone is the facility's**, not the user's browser, with a per-user override.
- Clinical units: SI default with US-customary toggle per facility.

### 12.3 Patient-facing translation services

- Live interpreter request button on patient bedside view & telehealth (v1 §4.G.34) — calls Stratus / LanguageLine API and connects audio/video.
- Translated discharge instructions (v1 §4.P.3) — generated from canonical English with provider review.

---

## 13. Security, Privacy, Compliance

### 13.1 Encryption

- TLS 1.3 everywhere (no TLS 1.0/1.1, no legacy ciphers).
- Database at-rest encrypted (TDE) + per-column envelope encryption for the most sensitive PHI columns (SSN, DOB if not needed in queries, photos, scanned IDs).
- Object store SSE-CMK with KMS rotation every 90 days.
- Backups encrypted with separate keys.

### 13.2 Secrets

- HashiCorp Vault / AWS Secrets Manager. App reads at boot via env-injection. Rotation policy per secret class (DB pwd 90d, API keys 180d, signing keys 365d).
- No secret ever printed in logs (linter + log scrubber).

### 13.3 HIPAA controls map

| Safeguard | Control |
|---|---|
| §164.308(a)(1) — risk analysis | Annual third-party assessment, documented |
| §164.308(a)(3) — workforce auth | RBAC + onboarding/offboarding flow + cred renewal |
| §164.308(a)(4) — info access mgmt | ABAC, break-glass review |
| §164.308(a)(5) — security awareness | Mandatory training (v1 §4.J.8), phishing tests |
| §164.308(a)(6) — incident response | IR runbook, on-call, post-mortems |
| §164.308(a)(7) — contingency | DR plan, RPO/RTO targets, restore tests quarterly |
| §164.310 — physical safeguards | Data center BAA, badge logs, server room CCTV |
| §164.312(a)(1) — access control | MFA, session timeout, auto-lock |
| §164.312(b) — audit controls | §5 |
| §164.312(c)(1) — integrity | Tamper-evident audit chain, DB checksums |
| §164.312(d) — person/entity auth | OIDC + MFA |
| §164.312(e)(1) — transmission security | TLS 1.3, mTLS internal, VPN for partners |

### 13.4 Other regimes

- **HITECH** breach notification flow with 60-day clock and documented notice template.
- **42 CFR Part 2** (substance use disorder) — segmented consent, separate access.
- **GDPR / CCPA** for community / patient portal — data subject access, erasure, portability where not pre-empted by retention law.
- **PCI-DSS** for any credit-card flow — out-source to a tokenizing payment processor (Stripe/Adyen). We never store PAN.
- **SOC 2 Type II** target within 12 months of GA.

### 13.5 Vulnerability management

- Daily SCA (Snyk/Dependabot) on all repos, fail PR on CVE ≥ high.
- SAST (Semgrep/CodeQL) in CI.
- DAST (OWASP ZAP) on staging weekly.
- Pen test annually + after major releases.
- Bug bounty program (private) once stable.

### 13.6 Privacy-by-design specifics

- No PHI in URLs (except IDs that are not themselves identifying — UUIDs OK, MRN no).
- No PHI in client-side analytics. Use a self-hosted analytics platform (PostHog self-hosted, or Plausible) configured with PHI-safe events.
- No PHI in third-party fonts/CDNs — we self-host fonts + critical CSS.
- "Need-to-know" — search results de-emphasize unrelated patients.

---

## 14. Observability, SLOs, Disaster Recovery

### 14.1 Telemetry stack

- **Logs:** structured JSON, correlation by `request_id` + `trace_id`. Retention: 30d hot, 1y cold. PHI scrubbed before leaving the cluster.
- **Metrics:** Prometheus + Grafana. RED method (rate, errors, duration) per endpoint; USE method (utilization, saturation, errors) per resource.
- **Traces:** OpenTelemetry, head-based sampling 5% + tail-based 100% for errors.
- **Frontend RUM:** Sentry/Datadog, Core Web Vitals tracked per route.

### 14.2 Service Level Objectives (initial)

| Service | SLI | SLO | Error budget |
|---|---|---|---|
| Auth | login p95 latency | < 800ms | 0.5% / 30d |
| Realtime gateway | event-to-client p95 | < 1s | 0.1% / 30d |
| Patient API read | p95 latency | < 300ms | 0.5% / 30d |
| Patient API write | p95 latency | < 600ms | 0.5% / 30d |
| HL7 ingest | end-to-end p95 (msg → event) | < 5s | 1% / 30d |
| Bed grid | freshness lag p95 | < 2s | 0.1% / 30d |
| eMAR scan-to-confirm | p95 | < 2s | 0.1% / 30d |
| Code-blue page | end-to-end p95 | < 500ms | 0% (zero tolerance — every miss is a P1) |

### 14.3 On-call

- Three-tier on-call: app, platform, security.
- PagerDuty / Opsgenie integration. Sev1 (clinical-impacting) → page primary + secondary + eng manager + clinical informaticist within 5min.
- Runbooks in repo, linked from alerts.
- Blameless post-mortems within 5 business days; action items tracked.

### 14.4 Disaster recovery

- **RPO 5 min / RTO 30 min** for clinical core (patients, orders, vitals, alerts).
- **RPO 1 h / RTO 4 h** for billing/RCM.
- Multi-AZ Postgres with synchronous replicas; multi-region object store; daily off-region backups; quarterly **restore drills** with sign-off.
- Read-only "downtime mode" UI: when API is unreachable, the PWA serves cached patient list, last-known vitals, allergies, and a printable order-set sheet for paper backup.

### 14.5 Business continuity / paper backup

- Every clinical area has a printed downtime kit (rounding sheet, MAR, paper consent, paper triage tag).
- A "downtime entry" workflow lets clerks back-fill paper data into the system after recovery, with timestamps preserved.

---

## 15. New & Under-Specified Modules (full specs)

> These are modules v1 either omitted or under-specified. Each gets enough spec to build.

### 15.1 EMPI / Patient Identity

- **Purpose:** prevent duplicate medical records; merge safely when duplicates found.
- **Match algorithm:** deterministic on `(SSN-last4, DOB, last_name, first_name_initial)`; if not deterministic, probabilistic Fellegi-Sunter with weighted (name, DOB, sex, address, phone) → score; threshold ≥ 0.92 auto-link, 0.7–0.92 review queue, < 0.7 distinct.
- **UI:** registration shows "potential match" banner with side-by-side compare; merge UI shows field-by-field with chosen winner; merged record retains audit trail of all sources.
- **Unmerge:** allowed within 7 days by compliance only.
- **Data:** `patient_identifiers(patient_id, source_system, source_id, type)` and `patient_links(parent_patient_id, merged_patient_id, ts, by, reason)`.

### 15.2 CPOE — Computerized Provider Order Entry

- **Order types:** medication, lab, imaging, nursing, dietary, therapy, consult, referral, blood product, isolation, restraint, code status.
- **Order sets:** versioned, role-scoped, approved by clinical informatics committee. Examples: Sepsis Bundle, Stroke Bundle, DKA, Pre-Op, Post-Op CABG, Pediatric Asthma.
- **Pre-sign safety checks** (block, warn, or info — configurable):
  - Allergy match (drug, drug class, food, latex).
  - Drug-drug interaction (Lexicomp/First Databank).
  - Drug-disease, drug-pregnancy, drug-renal/hepatic dose adjust.
  - Duplicate therapy (same class within 24h).
  - Dose range check (age/weight-based, especially pediatric).
  - Formulary & cost alternative.
  - Genomic alert (e.g., HLA-B*5701 for abacavir).
- **Override:** must select reason from a coded list and free-text justification ≥ 10 chars; logged.
- **e-Sign:** OIDC reauth or MFA step required. EPCS for Schedule II–V.
- **Co-sign:** required for residents and some PAs by hospital policy; routed to attending's inbox.

### 15.3 Allergy & Interaction Engine

- Coded list (RxNorm + DrugBank). Free-text reactions captured with severity (`anaphylaxis`, `hives`, `nausea`, `unknown`).
- Reconciled at every admission and at every Rx.
- Banner on patient header turns red for `anaphylaxis`, yellow for moderate.
- Engine called from CPOE pre-sign.

### 15.4 Medication Reconciliation

- Triggered on admit, transfer, discharge.
- Pulls from: home meds (patient/family report), pharmacy fill history (Surescripts), prior outpatient list, last admit list.
- UI: three-column compare (home / current / discharge) with action per row (continue / change / hold / discontinue / new).
- Required to complete before discharge; signed.

### 15.5 Consent & Advance Directives

- Consent registry: `consent(id, patient_id, scope, granted_by, granted_at, expires_at, document_id, status)`.
- Scopes: treatment, surgery (per procedure), photography, research enrollment, HIE share, telemedicine, info-disclosure-to-family.
- Advance directives: living will, POLST/MOLST, DNR, healthcare proxy. Surfaced on patient header and OR pre-op checklist; codes may force a hard-stop on certain orders.

### 15.6 e-Signature

- Used for orders, notes, consents, discharge summaries.
- "Sign" action requires fresh auth (≤ 5min) — OIDC step-up or biometric (WebAuthn).
- Audit row captures: signer, ts, ip, doc-hash, public-key-ref.
- Patients sign on tablet (consent, financial responsibility) — touch signature stored as image + e-sign event.

### 15.7 Document & Imaging Management

See §9. Module surfaces in Patient Profile (Documents tab) and Radiology.

### 15.8 Clinical Pathways & Order Sets

- Pathway = ordered series of phases (e.g., Stroke Hyperacute → Acute → Rehab → Discharge), each with milestones, expected timing, and order-sets.
- UI: Gantt-like view per patient; deviations flagged.

### 15.9 Bed Assignment Optimizer

- Inputs: pending admissions (ED, OR, transfer, direct), bed inventory, isolation needs, sex/age cohorting rules, telemetry needs, charge nurse preferences, expected discharges.
- Output: ranked bed suggestions with rationale.
- Manual override always allowed; learns from overrides.

### 15.10 Acuity & Early-Warning Scoring

- NEWS2, MEWS, PEWS, qSOFA, SOFA, Glasgow Coma Scale auto-computed from vitals + labs.
- Threshold-crossing fires `alert.created` events → routed per §6.
- Sepsis predictor ML model uses these scores plus recent labs/notes (v1 mentions Sepsis Predictor V4.2 in §4.N.1; here we wire it).

### 15.11 Family / Visitor Management & Wayfinding

- Visitor pre-register, photo, badge print at front desk kiosk.
- Visitor restrictions per patient (psych, peds, COVID rules).
- Wayfinding: dynamic signage and a visitor PWA with turn-by-turn from entrance to room.
- Family portal (v1 §4.B.16) ties to consent scope `info-disclosure-to-family`.

### 15.12 Translation & Interpreter Services

- Per-encounter language preference recorded.
- One-tap interpreter request from any clinical surface (audio or video).
- Auto-translation of patient-facing instructions with **clinician approval** before release.

### 15.13 Self-Service Kiosks & Check-in

- Kiosk in OPD, ED waiting, lab.
- Verify identity (DOB + phone last 4 + name), update insurance, sign consent, copay.
- Outputs an event `patient.checked_in` that updates the OPD board.

### 15.14 Eligibility & Prior Authorization

- 270/271 at registration (real-time); cached for 24h.
- 278 prior auth on flagged services (high-cost imaging, surgery, specialty drugs).
- UI shows insurance card scan, eligibility result, copay estimate, deductible status.
- Failed eligibility blocks claim submission and routes to financial counselor queue.

### 15.15 Patient-Friendly Billing & Payment Plans

- Plain-language statement (no CPT codes; a description).
- Estimate before service for shoppable services (price transparency rule).
- Online pay (PCI-tokenized), payment plans, financial-assistance application.
- Charity care / sliding scale workflow.

### 15.16 Charge Capture & CDM

- Charges generated from: orders, eMAR, OR cases, supplies (RFID-scanned), bedside services, ED level coding.
- Charge Description Master (CDM) is the source of truth: CPT/HCPCS, REV, modifier rules, payer-specific overrides.
- Daily reconciliation report finds missed charges.

### 15.17 Code-Cart & Crash-Cart Inventory

- Per-cart manifest, expiration tracking, tamper-seal log.
- Post-event restock workflow.
- Linked to pharmacy inventory.

### 15.18 Adverse Events, Mortality Review, M&M

- Voluntary AE/near-miss reporting (anonymous option).
- Auto-trigger from sentinel events (wrong-side, retained foreign body, fall with injury, code outside ICU, unexpected death).
- M&M case prep view aggregates timeline, orders, notes, imaging, telemetry.
- Peer review confidential workspace (v1 §4.J.16) — protected under state peer-review statutes.

### 15.19 Blood-Product Traceability

- Full chain: donor → component → cross-match → unit issue → administration → outcome.
- Look-back capability: given a contaminated donor, list all recipients.
- Bedside two-nurse verification with barcode scan; mismatch triggers immediate alert.

### 15.20 Specimen Chain-of-Custody

- Barcode at collection, every handoff scanned, integrity check at accessioning, re-scan at testing.
- Forensic (legal) specimens get a stricter signed chain.

---

## 16. Updated Data Model

### 16.1 Migrating from SQLite/24-tables to Postgres/extended

Beyond v1's 24 tables, v2 adds:

- `patient_identifiers`, `patient_links` (EMPI)
- `allergies`, `problems`, `conditions` (ICD-10), `procedures` (CPT/HCPCS)
- `orders` (parent for all orderables), `order_sets`, `order_set_items`
- `medications` (canonical), `medication_administrations` (eMAR)
- `consents`, `advance_directives`
- `documents` (DocumentReference), `document_versions`
- `imaging_studies`, `imaging_series`
- `notifications`, `notification_recipients`, `notification_acks`
- `events_outbox`, `events_archive`
- `audit_logs` (append-only)
- `coverage` (insurance), `eligibility_checks`, `prior_auths`
- `claims_remittance` (835), `denials`
- `cdm_items`, `charges`
- `tenants`, `facilities`, `units`, `locations` (proper hierarchy)
- `practitioners`, `practitioner_roles`, `care_teams`, `care_team_members`
- `schedules`, `slots` (FHIR-aligned)
- `pathways`, `pathway_phases`, `pathway_patient_state`
- `interpreter_requests`, `visitor_passes`
- `crash_carts`, `crash_cart_items`, `crash_cart_audits`
- `adverse_events`, `peer_reviews`
- `blood_donors`, `blood_components`, `blood_crossmatches`, `blood_administrations`
- `specimens`, `specimen_handoffs`
- `ai_models`, `ai_predictions`, `ai_overrides`, `ai_feedback`

### 16.2 Conventions

- All tables: UUID v7 PK, `tenant_id`, `created_at`, `updated_at`, `created_by`, `updated_by`, soft-delete `deleted_at` only where allowed.
- All PHI tables: row-level security via `tenant_id` + ABAC predicate.
- All timestamp columns are `TIMESTAMPTZ` UTC; UI formats per facility.
- All ENUMs implemented as Postgres enums OR reference tables when likely to grow.
- All FK constraints enforced; no orphaned records.
- All clinical coded fields carry `(system, code, display)` triples (FHIR style), not raw strings.

### 16.3 Indexing & performance

- Patient lookups: btree on (`tenant_id`,`mrn`), trigram GIN on name.
- Vitals: BRIN on `ts`, btree on (`patient_id`,`ts`).
- Audit logs: BRIN on `ts`, btree on (`actor_user_id`,`ts`), btree on (`patient_id`,`ts`).
- Events outbox: btree on `id` + partial index where `dispatched=false`.
- Consider partitioning vitals & audit_logs monthly once row count > 100M.

---

## 17. Updated API Design

### 17.1 Versioning & layout

- Base: `/api/v1` (REST), `/api/fhir/r4` (FHIR), `/ws` (realtime).
- Breaking changes → `/api/v2`. Old version supported ≥ 12 months.
- All endpoints documented in OpenAPI 3.1; SDKs (TS, Python) generated.

### 17.2 Standard request/response

- JSON only, UTF-8.
- Pagination: cursor-based (`?cursor=...&limit=...`); response includes `next_cursor`.
- Filtering: structured (`?status=active&ward_id=...`); avoid free-text query parsing.
- Sorting: `?sort=-updated_at,name`.
- Sparse fields: `?fields=id,name,status`.
- Idempotency: `Idempotency-Key` header on all POSTs that could be retried.

### 17.3 Standard response shape

```json
{
  "data": { ... } | [ ... ],
  "meta": { "next_cursor": "...", "total_estimate": 1200 },
  "warnings": [],
  "request_id": "req_..."
}
```

### 17.4 Error shape

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "patient.dob is required",
    "details": [ { "field": "patient.dob", "issue": "required" } ],
    "trace_id": "...",
    "request_id": "..."
  }
}
```

Error code categories: `AUTH_*`, `AUTHZ_*`, `VALIDATION_*`, `CONFLICT_*`, `NOT_FOUND`, `RATE_LIMITED`, `UNAVAILABLE`, `INTEGRATION_*`.

### 17.5 Webhooks

- For partners: `POST` to partner URL on subscribed events; HMAC-signed; retried with exponential backoff up to 24h; dead-letter exposed.

### 17.6 Rate limiting

- Per-user, per-tenant, per-IP buckets.
- Default 60 req/min interactive, 600 req/min for service tokens; configurable.
- Realtime gateway has separate limits on subscribe ops.

### 17.7 New endpoints (delta vs v1)

```
POST /api/v1/auth/realtime-ticket
POST /api/v1/auth/break-glass
GET  /api/v1/audit-logs
POST /api/v1/notifications
POST /api/v1/notifications/:id/ack
POST /api/v1/empi/match
POST /api/v1/patients/:id/merge
POST /api/v1/orders                   (CPOE)
POST /api/v1/orders/:id/sign
POST /api/v1/orders/:id/cosign
POST /api/v1/orders/:id/check         (safety pre-check)
GET  /api/v1/order-sets
POST /api/v1/medications/:id/administer
GET  /api/v1/allergies?patient_id=
POST /api/v1/allergies
POST /api/v1/consents
GET  /api/v1/consents?patient_id=
POST /api/v1/documents (multipart)
POST /api/v1/documents/:id/sign
POST /api/v1/eligibility/check
POST /api/v1/prior-auth
POST /api/v1/charges
POST /api/v1/payments
GET  /api/v1/reports
POST /api/v1/reports/:id/run
POST /api/v1/exports
GET  /api/fhir/r4/Patient/:id  (and friends)
POST /api/v1/integrations/hl7/inbound  (interface engine endpoint)
GET  /api/v1/ai-models
POST /api/v1/ai-predictions/:id/feedback
```

---

## 18. Phased Implementation Roadmap

### Phase 0 — Foundation (4–6 weeks)

**Goal:** make the platform ready for real building.

- Postgres + Redis + object store + OpenSearch in dev/stage/prod.
- OIDC + MFA wired; RBAC matrix loaded; ABAC engine stubbed.
- Audit logger live for all writes (read PHI logging next phase).
- Events outbox + bus + realtime gateway; one canary topic (`bed.status.changed`) end-to-end.
- CI/CD: lint/typecheck/test/SAST/SCA/build/deploy.
- OTel + Prom + structured logs; baseline dashboards.
- IaC for envs.

**Acceptance:** a PR from a dev → green CI → deploy to stage → demo a bed-status change in UI driven by a NATS event, with audit log row visible to compliance.

### Phase 1 — Clinical Core Real-Time (8–10 weeks)

- ADT real-time (admit, transfer, discharge) — UI updates without refresh.
- Bed mgmt real-time grid.
- ED Mission Control real-time triage queue.
- Patient header (allergies, code status, key alerts) on every clinical screen.
- CPOE v1: medication & lab orders, allergy + DDI + dose-range checks, e-sign.
- eMAR scan-to-administer.
- Vital sign ingestion (manual + sample device) with NEWS2.
- Notification service + PWA push + SMS for high/critical.
- Patient portal: view appointments, results (with release rules), messages.

**Acceptance:** a patient is admitted via UI → bed grid, OPD board, attending's inbox, and pharmacy queue update in < 2s. CPOE blocks an order on a known allergy. Critical lab fires an alert that pages the on-call attending in < 1s.

### Phase 2 — Integrations & Devices (10–12 weeks)

- Interface engine live with HL7 v2 ADT/ORM/ORU/SIU/MDM.
- FHIR R4 read for `Patient/Encounter/Observation/MedicationRequest/AllergyIntolerance/Condition`.
- DICOMweb viewer in radiology.
- Surescripts ePrescribing + EPCS.
- 270/271 eligibility at registration.
- 837/835 RCM submission + posting.
- Device ingest: 1–2 monitor vendors; PCD-01 pipeline.

**Acceptance:** an inbound HL7 ADT^A01 from partner system creates a patient, fires events, updates UI in < 5s. ePrescription transmitted via Surescripts to a real (test) pharmacy. 835 file auto-posts payments and updates AR.

### Phase 3 — Specialty Command Centers (8–10 weeks)

Promote highest-volume mocks from Shell to Live with bespoke real-time UIs (per v1 catalog priorities):

1. NICU Command Center
2. OR Command Center & Sterile Logistics
3. Stroke / Neuro Mission Control
4. ICU Telemetry
5. Transport Dispatch (mobile + desk)
6. Infection Control Bio-Surveillance
7. Pharmacy Supply Chain

Each gets: data feeds, real-time tiles, alerts, role-scoped UI, RBAC, audit, accessibility pass.

### Phase 4 — Revenue Cycle & Analytics (6–8 weeks)

- Charge capture + CDM.
- Denial mgmt workflow.
- Patient-friendly billing + payment plans + financial counseling.
- Self-service report builder.
- Regulatory export packs (CMS, JCAHO, state — at least one each).

### Phase 5 — Workforce, Compliance, AI Governance (6–8 weeks)

- Credentialing lifecycle (recruit → privilege → renew).
- Training catalog + assignment + completion.
- Policy library with attestation tracking.
- AI model governance (registry, drift, fairness, override audit).
- Adverse event reporting + M&M.

### Phase 6 — Patient & Community (6–8 weeks)

- Patient portal richer features (records, messages, post-care).
- Family connection (NICU, ICU).
- Community partner portal + SDOH screening + outreach campaigns.
- Telehealth + remote monitoring with home health.

### Phase 7 — Hyper-care & Steady State (continuous)

- Launch readiness, go-live tooling, hyper-care command, post-implementation review.

---

## 19. Acceptance Criteria & KPIs

### 19.1 Functional acceptance per phase

Captured at end of each phase section above; each gets a sign-off from clinical informatics, security, compliance.

### 19.2 Operational KPIs

| KPI | Target |
|---|---|
| ED door-to-doc | < 30 min p50 |
| ED LOS | < 4h p50 |
| OR turnover | < 25 min p50 |
| Bed assignment after request | < 30 min p50 |
| Charge lag (service → posted) | < 24h p95 |
| Claim denial rate | < 5% |
| Days in AR | < 40 |
| Order-set adoption | > 60% on protocol-applicable cases |
| Sepsis recognition (door-to-bundle) | < 3h p50 |
| Hand-hygiene compliance | > 90% |

### 19.3 Technical KPIs

| KPI | Target |
|---|---|
| Code-blue page latency p95 | < 500ms |
| Realtime event p95 | < 1s |
| API p95 | < 300ms |
| Availability (clinical core) | 99.95% |
| MTTR P1 | < 30min |
| Change failure rate | < 10% |
| Deploy frequency | daily on most services |
| Audit-log integrity check | 100% pass nightly |

### 19.4 Adoption KPIs

| KPI | Target by month 6 post-GA |
|---|---|
| Provider CPOE % | > 95% |
| eMAR scan compliance | > 98% |
| Documents e-signed | > 99% |
| Active mobile users among nurses | > 70% |

---

## 20. Risks & Mitigations

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Alert fatigue from too many AI alerts | High | High (clinicians ignore real ones) | Tunable thresholds per unit; mandatory review of override rates; suppress predictors with > X% false-positive |
| HL7 partner outage backs up the queue | Medium | Medium | Bounded queue, dead-letter, partner-status banner, manual entry fallback |
| RBAC mis-config grants over-permissive access | Medium | High | Policy-as-code, CI-tested, dual-approval changes, weekly diff audit |
| PWA offline writes conflict on reconnect | Medium | Medium | Conflict UI, narrow set of offline-allowed surfaces, server-side dedupe by `(patient,ts,kind)` |
| Object-store costs grow with DICOM | Medium | Medium | Tiered storage (hot/warm/cold), lifecycle to glacier after N years, per-facility quotas |
| Sepsis ML model drift | Medium | High | Model governance dashboard, monthly retraining gates, real-world performance vs gold standard |
| Vendor lock-in (cloud, ML APIs) | Low | Medium | Abstract behind interfaces; document portability plan |
| Tenant data leakage via shared cache | Low | Critical | Tenant-keyed cache namespaces, integration test, regular pentest |

---

## 21. Open Questions

1. Single-tenant prod vs multi-tenant SaaS — PRD assumes multi-tenant. Confirm.
2. EHR strategy — replace, augment, or coexist? Affects HL7/FHIR depth.
3. Cloud preference (AWS / Azure / GCP) — affects KMS, object store, managed services choices.
4. Telephony partner — Twilio (general), or hospital-grade (Vocera, Spok) for paging?
5. PACS — own or integrate with vendor PACS via DICOMweb?
6. Languages beyond en/es/hi for v1?
7. Are we pursuing ONC certification (Health IT) — affects scope significantly?
8. Patient portal — bring our own or integrate with an existing portal (MyChart-equivalent already deployed)?

---

## 22. Glossary (selected)

- **ABAC** — Attribute-Based Access Control.
- **ADT** — Admit/Discharge/Transfer (HL7).
- **CPOE** — Computerized Provider Order Entry.
- **CDM** — Charge Description Master.
- **DDI** — Drug-Drug Interaction.
- **eMAR** — Electronic Medication Administration Record.
- **EMPI** — Enterprise Master Patient Index.
- **EPCS** — Electronic Prescribing of Controlled Substances.
- **FHIR** — Fast Healthcare Interoperability Resources (HL7).
- **HCAHPS** — Hospital Consumer Assessment of Healthcare Providers and Systems.
- **HIE** — Health Information Exchange.
- **MAR** — Medication Administration Record.
- **MLLP** — Minimum Lower Layer Protocol (HL7 v2 transport).
- **OHIF / Cornerstone** — open-source DICOM viewers.
- **PACS** — Picture Archiving and Communication System.
- **POLST/MOLST** — Physician/Medical Orders for Life-Sustaining Treatment.
- **RPO/RTO** — Recovery Point Objective / Recovery Time Objective.
- **RxNorm** — normalized drug nomenclature.
- **SDOH** — Social Determinants of Health.
- **SIEM** — Security Information & Event Management.
- **SMART-on-FHIR** — OAuth2 + FHIR for clinical apps.
- **SOFA / qSOFA / NEWS2 / MEWS / PEWS** — clinical deterioration scores.
- **STOW-RS / QIDO-RS / WADO-RS** — DICOMweb operations.

---

## 23. Appendix — What from v1 stays

- **All 188 mocks** remain the IA blueprint. v2 does not retire any.
- The Module Catalog (§4 of v1) is the source of "where does this UI live" — v2 only changes how each one is implemented (real-time, RBAC, audit, accessibility).
- The shell route `/m/:slug` stays as the on-ramp for unspec'd modules; promotion to "Live" happens by the criteria in §3, §4, §5, §12, §13 here.
- The sidebar grouping stays. New modules in §15 slot in as:
  - EMPI → under **Clinical** (admin sub-section).
  - CPOE / Order sets → Clinical.
  - Documents → cross-cutting (shows in patient profile + radiology + admin).
  - Eligibility / Prior Auth → Finance.
  - Reporting → cross-cutting (admin + finance + compliance).
  - Notifications → cross-cutting (every screen has the inbox).

---

*End of PRD v2.*