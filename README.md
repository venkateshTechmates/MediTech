# Meditech Hospital Web

Full-stack hospital operations app derived from the [180+ Stitch Meditech mock screens](Mocks/stitch_meditech_billing_dashboard/). See [docs/PRD.md](docs/PRD.md) for full scope, data model, and API contract.

## Stack

| Layer    | Tech                                                  |
| -------- | ----------------------------------------------------- |
| Frontend | React 18 + Vite + Tailwind CSS + React Router + axios |
| Backend  | FastAPI + SQLAlchemy 2 + Pydantic v2 + Uvicorn        |
| Storage  | SQLite (file `backend/meditech.db`)                   |

## Modules — what's wired

**Fully implemented (with their own backend tables, CRUD endpoints, and seed data):**

| Module                  | Route                          | Backend domain                    |
| ----------------------- | ------------------------------ | --------------------------------- |
| Hospital Overview       | `/`                            | KPI rollup                        |
| Operations Hub          | `/operations`                  | Cross-departmental tiles          |
| Patients (EHR)          | `/patients`, `/patients/:id`   | patients + tabs (vitals/notes/labs/Rx) |
| Admit Patient           | `/patients/new`                | -                                 |
| Appointments            | `/appointments`                | appointments                      |
| Beds & Wards            | `/beds`                        | wards + beds + assign/release     |
| ER Triage               | `/er`                          | er_visits with 5-level triage     |
| OR / Surgeries          | `/surgeries`                   | surgeries                         |
| Patient Transport       | `/transport`                   | transport_requests                |
| Lab Orders              | `/lab`                         | lab_orders + collect/result       |
| Pharmacy                | `/pharmacy`                    | pharmacy_items + adjust           |
| Prescriptions           | `/prescriptions`               | prescriptions + dispense          |
| Blood Bank              | `/blood-bank`                  | blood_units                       |
| Finance Dashboard       | `/billing`                     | KPI + 6-month chart               |
| Invoices                | `/billing/invoices`            | invoices + items + mark-paid      |
| Insurance Claims        | `/claims`                      | insurance_claims                  |
| Staff Directory         | `/staff`                       | staff_members + doctors           |
| Secure Messaging        | `/messages`                    | messages                          |
| Training & Compliance   | `/training`                    | training_courses + completions    |
| Assets & Devices        | `/assets`                      | assets                            |
| Referrals               | `/referrals`                   | referrals                         |
| Module Catalog          | `/modules`                     | All 180+ mocks indexed            |

**Generic shells (`/m/:slug`):** every remaining mock screen is reachable and rendered by `ModuleShell.jsx`, which auto-binds the mock's slug to one of ~20 live backend feeds (patients / appointments / lab / pharmacy / surgeries / beds / staff / events / billing / claims / invoices / messages / training / assets / vitals / referrals / specialty / transport / er / summary). All ~150 specialty / executive / AI / population-health / launch screens render real data from the SQLite database.

## Running locally

### 1. Backend

```bash
cd backend
python -m venv .venv
.\.venv\Scripts\activate   # Windows PowerShell
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

First boot creates `meditech.db` and seeds it with: 5 doctors, 10 patients, 6 OTs, 8 wards, ~110 beds, 8 ER visits, 10 pharmacy items, ~6 prescriptions, ~28 lab orders, ~18 vitals, 12 messages, 40 blood units, 8 transport requests, 10 staff members, ~30 invoices, ~15 claims, 10 assets, 6 surgeries, 6 training courses + completions, 8 referrals.

- API root: http://localhost:8000/api
- Interactive docs: http://localhost:8000/docs

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

http://localhost:5173 — proxies `/api` to backend on `:8000`.

### Reset demo data

Stop backend, delete `backend/meditech.db`, restart. Seed repopulates.

## Project layout

```
HosptialWeb/
├── docs/PRD.md
├── backend/
│   └── app/
│       ├── main.py
│       ├── database.py
│       ├── models.py            # ~24 ORM tables
│       ├── schemas.py           # Pydantic shapes for all domains
│       ├── seed.py              # Idempotent seed
│       └── routers/
│           ├── dashboard.py     beds.py     er.py
│           ├── patients.py      doctors.py  appointments.py
│           ├── invoices.py      pharmacy.py prescriptions.py
│           ├── labs.py          ehr.py      messages.py
│           └── misc.py          # blood, transport, staff, claims, assets, surgeries, training, referrals
└── frontend/
    └── src/
        ├── App.jsx                    # 30+ routes
        ├── api.js
        ├── modulesCatalog.js          # 180+ mocks indexed in 14 categories
        ├── components/
        │   ├── Layout.jsx             # collapsible categorized sidebar
        │   └── ui.jsx
        └── pages/
            ├── Dashboard, OperationsHub, Patients, PatientDetail, AdmitPatient
            ├── Appointments, NewAppointment
            ├── Beds, ER, Surgeries, Transport
            ├── Lab, Pharmacy, Prescriptions, BloodBank
            ├── Billing, Invoices, InvoiceDetail, NewInvoice, Claims
            ├── Staff, Messages, Training, Assets, Referrals
            ├── ModuleCatalog          # /modules
            └── ModuleShell.jsx        # generic /m/:slug renderer
```

## Roadmap

- AuthN/AuthZ with role-based menus.
- Real-time push (SSE/WebSocket) for the activity feed and bed grid.
- Replace shells with pixel-perfect screens for the highest-traffic specialty modules.
- HL7/FHIR adapters and audit log.
