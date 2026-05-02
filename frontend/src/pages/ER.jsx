import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, fmtAgo } from "../api";
import { Card, PageHeader, StatusChip, Button, Input, Select, Field, ExportMenu } from "../components/ui";

const ER_COLUMNS = [
  { key: "triage_level", header: "Triage" },
  { key: "patient", header: "Patient", get: (v) => v.patient ? `${v.patient.first_name} ${v.patient.last_name}` : "Walk-in" },
  { key: "chief_complaint", header: "Complaint" },
  { key: "assigned_doctor", header: "Doctor", get: (v) => v.assigned_doctor?.full_name || "" },
  { key: "arrival_at", header: "Arrived", get: (v) => v.arrival_at ? new Date(v.arrival_at).toLocaleString() : "" },
  { key: "status", header: "Status" },
];

const triageColor = {
  1: "bg-rose-100 text-rose-700 border-rose-300",
  2: "bg-orange-100 text-orange-700 border-orange-300",
  3: "bg-amber-100 text-amber-700 border-amber-300",
  4: "bg-blue-100 text-blue-700 border-blue-300",
  5: "bg-emerald-100 text-emerald-700 border-emerald-300",
};
const triageLabel = {
  1: "Resuscitation", 2: "Emergent", 3: "Urgent", 4: "Less urgent", 5: "Non-urgent",
};

export default function ER() {
  const [visits, setVisits] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [patients, setPatients] = useState([]);
  const [orderSets, setOrderSets] = useState([]);
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({
    patient_id: "", chief_complaint: "", triage_level: 3, assigned_doctor_id: "",
  });

  // Wizard / dialog state
  const [startVisit, setStartVisit] = useState(null);     // visit row
  const [admitVisit, setAdmitVisit] = useState(null);
  const [dischargeVisit, setDischargeVisit] = useState(null);
  const nav = useNavigate();

  const load = async () => {
    const [v, d, p, os] = await Promise.all([
      api.get("/er/visits"),
      api.get("/doctors"),
      api.get("/patients", { params: { limit: 200 } }),
      api.get("/er/order-sets"),
    ]);
    setVisits(v.data); setDoctors(d.data); setPatients(p.data); setOrderSets(os.data || []);
  };
  useEffect(() => { load(); }, []);

  const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  visits.forEach((v) => { counts[v.triage_level] = (counts[v.triage_level] || 0) + 1; });

  const submit = async (e) => {
    e.preventDefault();
    await api.post("/er/visits", {
      ...form,
      triage_level: Number(form.triage_level),
      patient_id: form.patient_id ? Number(form.patient_id) : null,
      assigned_doctor_id: form.assigned_doctor_id ? Number(form.assigned_doctor_id) : null,
    });
    setShowNew(false);
    setForm({ patient_id: "", chief_complaint: "", triage_level: 3, assigned_doctor_id: "" });
    load();
  };

  const transition = async (id, status) => {
    await api.patch(`/er/visits/${id}`, { status });
    load();
  };

  const startNow = async (visit, body) => {
    const r = await api.post(`/er/visits/${visit.id}/start`, body);
    load();
    return r.data;
  };
  const admit = async (visit, body) => {
    const r = await api.post(`/er/visits/${visit.id}/admit`, body);
    load();
    return r.data;
  };
  const discharge = async (visit, body) => {
    const r = await api.post(`/er/visits/${visit.id}/discharge`, body);
    load();
    return r.data;
  };

  return (
    <>
      <PageHeader
        eyebrow="Emergency"
        title="ER Triage Mission Control"
        subtitle={`${visits.length} active visit${visits.length === 1 ? "" : "s"}`}
        actions={
          <>
            <ExportMenu filename="er-triage" title="ER Triage" columns={ER_COLUMNS} rows={visits} />
            <Button onClick={() => setShowNew((s) => !s)}>
              <span className="material-symbols-outlined text-[18px]">add</span>
              New Triage
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-5 gap-3 mb-6">
        {[1, 2, 3, 4, 5].map((lvl) => (
          <Card key={lvl} className="text-center">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">L{lvl}</p>
            <p className="font-display text-2xl font-semibold">{counts[lvl] || 0}</p>
            <p className="text-[11px] text-slate-500">{triageLabel[lvl]}</p>
          </Card>
        ))}
      </div>

      {showNew && (
        <Card className="mb-6">
          <form onSubmit={submit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Patient (optional)">
              <Select value={form.patient_id} onChange={(e) => setForm({ ...form, patient_id: e.target.value })}>
                <option value="">— Walk-in / unknown —</option>
                {patients.map((p) => <option key={p.id} value={p.id}>{p.first_name} {p.last_name} ({p.mrn})</option>)}
              </Select>
            </Field>
            <Field label="Triage level">
              <Select required value={form.triage_level} onChange={(e) => setForm({ ...form, triage_level: e.target.value })}>
                {[1, 2, 3, 4, 5].map((l) => <option key={l} value={l}>L{l} — {triageLabel[l]}</option>)}
              </Select>
            </Field>
            <Field label="Chief complaint">
              <Input required value={form.chief_complaint} onChange={(e) => setForm({ ...form, chief_complaint: e.target.value })} />
            </Field>
            <Field label="Assigned doctor">
              <Select value={form.assigned_doctor_id} onChange={(e) => setForm({ ...form, assigned_doctor_id: e.target.value })}>
                <option value="">— Unassigned —</option>
                {doctors.map((d) => <option key={d.id} value={d.id}>{d.full_name}</option>)}
              </Select>
            </Field>
            <div className="md:col-span-2 flex justify-end gap-3">
              <Button variant="secondary" type="button" onClick={() => setShowNew(false)}>Cancel</Button>
              <Button type="submit">Add to triage</Button>
            </div>
          </form>
        </Card>
      )}

      <Card className="!p-0">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="text-left px-5 py-3">Triage</th>
              <th className="text-left px-5 py-3">Patient</th>
              <th className="text-left px-5 py-3">Complaint</th>
              <th className="text-left px-5 py-3">Doctor</th>
              <th className="text-left px-5 py-3">Wait</th>
              <th className="text-left px-5 py-3">Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {visits.map((v) => (
              <tr key={v.id} className="border-t border-slate-100">
                <td className="px-5 py-3">
                  <span className={`px-2 py-1 rounded border text-[11px] font-bold ${triageColor[v.triage_level]}`}>
                    L{v.triage_level} · {triageLabel[v.triage_level]}
                  </span>
                </td>
                <td className="px-5 py-3 font-medium">
                  {v.patient ? `${v.patient.first_name} ${v.patient.last_name}` : "Walk-in"}
                </td>
                <td className="px-5 py-3 text-slate-600">{v.chief_complaint}</td>
                <td className="px-5 py-3 text-slate-600">{v.assigned_doctor?.full_name || "—"}</td>
                <td className="px-5 py-3 text-slate-500">{fmtAgo(v.arrival_at)}</td>
                <td className="px-5 py-3"><StatusChip status={v.status} /></td>
                <td className="px-5 py-3 text-right space-x-2">
                  {v.status === "waiting" && (
                    <button
                      onClick={() => setStartVisit(v)}
                      className="text-amber-700 text-xs font-semibold hover:underline"
                    >
                      Start
                    </button>
                  )}
                  {v.status === "in_treatment" && (
                    <>
                      {v.patient_id ? (
                        <button onClick={() => setAdmitVisit(v)} className="text-blue-700 text-xs font-semibold hover:underline">Admit…</button>
                      ) : (
                        <span className="text-xs text-slate-400" title="Walk-in needs registration first">Admit</span>
                      )}
                      {v.patient_id ? (
                        <button onClick={() => setDischargeVisit(v)} className="text-emerald-700 text-xs font-semibold hover:underline">Discharge…</button>
                      ) : (
                        <span className="text-xs text-slate-400">Discharge</span>
                      )}
                    </>
                  )}
                </td>
              </tr>
            ))}
            {visits.length === 0 && (
              <tr><td colSpan={7} className="px-5 py-12 text-center text-slate-400">No active ER visits.</td></tr>
            )}
          </tbody>
        </table>
      </Card>

      {startVisit && (
        <StartVisitModal
          visit={startVisit}
          orderSets={orderSets}
          onClose={() => setStartVisit(null)}
          onConfirm={async (body) => { await startNow(startVisit, body); setStartVisit(null); }}
        />
      )}

      {admitVisit && (
        <AdmitWizard
          visit={admitVisit}
          onClose={() => setAdmitVisit(null)}
          onConfirm={async (body) => {
            const out = await admit(admitVisit, body);
            setAdmitVisit(null);
            // Send the user straight to bed assignment with the request pre-selected.
            if (out?.next?.url) nav(out.next.url);
          }}
        />
      )}

      {dischargeVisit && (
        <DischargeWizard
          visit={dischargeVisit}
          doctors={doctors}
          onClose={() => setDischargeVisit(null)}
          onConfirm={async (body) => { await discharge(dischargeVisit, body); setDischargeVisit(null); }}
        />
      )}
    </>
  );
}


// ---------- Modal shell ----------

function Modal({ title, subtitle, onClose, children, footer, wide }) {
  return (
    <>
      <div className="fixed inset-0 bg-slate-900/40 z-40" onClick={onClose} />
      <div className={`fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none`}>
        <div className={`bg-white rounded-xl shadow-xl border border-slate-200 w-full ${wide ? "max-w-3xl" : "max-w-xl"} max-h-[90vh] flex flex-col pointer-events-auto`}>
          <header className="px-6 py-4 border-b border-slate-100 flex items-start justify-between">
            <div>
              <h3 className="font-display text-lg font-bold">{title}</h3>
              {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
            </div>
            <button onClick={onClose} className="text-slate-400 hover:text-slate-700 p-1">
              <span className="material-symbols-outlined">close</span>
            </button>
          </header>
          <div className="flex-1 overflow-y-auto px-6 py-4">{children}</div>
          {footer && <footer className="px-6 py-3 border-t border-slate-100 flex justify-end gap-3">{footer}</footer>}
        </div>
      </div>
    </>
  );
}


// ---------- Start visit (begin treatment + optional order set) ----------

function StartVisitModal({ visit, orderSets, onClose, onConfirm }) {
  const [note, setNote] = useState("");
  const [orderSet, setOrderSet] = useState("");
  const [busy, setBusy] = useState(false);
  const selected = useMemo(() => orderSets.find((s) => s.key === orderSet), [orderSets, orderSet]);

  const submit = async (e) => {
    e?.preventDefault?.();
    setBusy(true);
    try { await onConfirm({ note: note || null, order_set: orderSet || null }); }
    finally { setBusy(false); }
  };

  return (
    <Modal
      title="Begin treatment"
      subtitle={`L${visit.triage_level} · ${visit.chief_complaint}`}
      onClose={onClose}
      wide
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={busy}>{busy ? "Starting…" : "Start treatment"}</Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="Initial assessment (optional)">
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Vitals, focused exam, working differential…"
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm min-h-[100px] focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
          />
        </Field>

        <Field label="Order set (optional, signs immediately)">
          <Select value={orderSet} onChange={(e) => setOrderSet(e.target.value)}>
            <option value="">— No order set —</option>
            {orderSets.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </Select>
        </Field>

        {selected && (
          <Card className="!p-0 border border-slate-200">
            <p className="px-4 pt-3 text-[10px] uppercase tracking-widest font-bold text-slate-400">
              {selected.label} — {selected.items.length} orders will be signed
            </p>
            <ul className="px-4 py-3 space-y-1 text-sm">
              {selected.items.map(([kind, name, priority], i) => (
                <li key={i} className="flex items-center gap-2">
                  <span className={`text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded font-bold ${
                    priority === "stat" ? "bg-rose-100 text-rose-700" :
                    priority === "urgent" ? "bg-amber-100 text-amber-700" :
                    "bg-slate-100 text-slate-600"
                  }`}>{priority}</span>
                  <span className="text-[10px] uppercase tracking-wider text-slate-400">{kind}</span>
                  <span>{name}</span>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </form>
    </Modal>
  );
}


// ---------- Admit wizard (ED → ADMIT_PENDING + bed assignment) ----------

const SERVICES = ["Hospitalist", "Cardiology", "Neurology", "Surgery", "ICU", "Pediatrics", "OB/GYN"];
const LEVELS = [
  { v: "med-surg", label: "Med-Surg" },
  { v: "step-down", label: "Step-down" },
  { v: "telemetry", label: "Telemetry" },
  { v: "icu", label: "ICU" },
];

function AdmitWizard({ visit, onClose, onConfirm }) {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({ service: "Hospitalist", level: "med-surg", ward: "", reason: "" });
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!form.reason || form.reason.length < 3) { setStep(1); return; }
    setBusy(true);
    try { await onConfirm({ ...form, ward: form.ward || null }); }
    finally { setBusy(false); }
  };

  return (
    <Modal
      title="Admit from ED"
      subtitle={`L${visit.triage_level} · ${visit.chief_complaint}`}
      onClose={onClose}
      footer={
        step === 2 ? (
          <>
            <Button variant="secondary" onClick={() => setStep(1)}>Back</Button>
            <Button onClick={submit} disabled={busy}>{busy ? "Admitting…" : "Confirm admit"}</Button>
          </>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose}>Cancel</Button>
            <Button onClick={() => setStep(2)} disabled={!form.reason || form.reason.length < 3}>
              Review →
            </Button>
          </>
        )
      }
    >
      <div className="flex items-center gap-2 mb-4 text-xs">
        <span className={`px-2 py-0.5 rounded-full font-bold ${step === 1 ? "bg-primary text-white" : "bg-slate-100 text-slate-500"}`}>1. Details</span>
        <span className="text-slate-300">→</span>
        <span className={`px-2 py-0.5 rounded-full font-bold ${step === 2 ? "bg-primary text-white" : "bg-slate-100 text-slate-500"}`}>2. Confirm</span>
      </div>

      {step === 1 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Service">
            <Select value={form.service} onChange={(e) => setForm({ ...form, service: e.target.value })}>
              {SERVICES.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
          </Field>
          <Field label="Level of care">
            <Select value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })}>
              {LEVELS.map((l) => <option key={l.v} value={l.v}>{l.label}</option>)}
            </Select>
          </Field>
          <Field label="Preferred ward (optional)">
            <Input value={form.ward} onChange={(e) => setForm({ ...form, ward: e.target.value })} placeholder="e.g. 4B, ICU-N, telemetry" />
          </Field>
          <div />
          <div className="md:col-span-2">
            <Field label="Reason for admission">
              <textarea
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
                placeholder="Working diagnosis, decision rationale, key findings…"
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm min-h-[100px] focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
              />
            </Field>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-3">
          <p className="text-sm text-slate-700">
            This will move the patient into <strong>ADMIT_PENDING</strong>, fire an admission request, and route you to bed assignment.
          </p>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <Row label="Service" value={form.service} />
            <Row label="Level" value={LEVELS.find((l) => l.v === form.level)?.label} />
            <Row label="Ward" value={form.ward || "any available"} />
            <Row label="Phase →" value="ADMIT_PENDING" />
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-widest font-bold text-slate-400 mb-1">Reason</p>
            <p className="text-sm whitespace-pre-wrap">{form.reason}</p>
          </div>
        </div>
      )}
    </Modal>
  );
}


// ---------- Discharge wizard ----------

function DischargeWizard({ visit, doctors, onClose, onConfirm }) {
  const [form, setForm] = useState({
    diagnosis: "", instructions: "",
    follow_up_in_days: 7, follow_up_doctor_id: "",
    rxText: "",
  });
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (form.diagnosis.length < 2 || form.instructions.length < 5) return;
    setBusy(true);
    try {
      const prescriptions = form.rxText.split("\n").map((s) => s.trim()).filter(Boolean);
      await onConfirm({
        diagnosis: form.diagnosis,
        instructions: form.instructions,
        follow_up_in_days: form.follow_up_in_days ? Number(form.follow_up_in_days) : null,
        follow_up_doctor_id: form.follow_up_doctor_id ? Number(form.follow_up_doctor_id) : null,
        prescriptions,
      });
    } finally { setBusy(false); }
  };

  return (
    <Modal
      title="Discharge from ED"
      subtitle={`L${visit.triage_level} · ${visit.chief_complaint}`}
      onClose={onClose}
      wide
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={busy}>{busy ? "Discharging…" : "Sign discharge"}</Button>
        </>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Field label="Diagnosis">
          <Input value={form.diagnosis} onChange={(e) => setForm({ ...form, diagnosis: e.target.value })}
                 placeholder="e.g. Viral URI, simple laceration, …" />
        </Field>
        <Field label="Follow-up in (days)">
          <Input type="number" min="0" max="365" value={form.follow_up_in_days}
                 onChange={(e) => setForm({ ...form, follow_up_in_days: e.target.value })} />
        </Field>
        <div className="md:col-span-2">
          <Field label="After-care instructions (patient-facing)">
            <textarea
              value={form.instructions}
              onChange={(e) => setForm({ ...form, instructions: e.target.value })}
              placeholder="Activity, wound care, warning signs to return to ED, etc."
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm min-h-[120px] focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
            />
          </Field>
        </div>
        <Field label="Follow-up provider (optional)">
          <Select value={form.follow_up_doctor_id} onChange={(e) => setForm({ ...form, follow_up_doctor_id: e.target.value })}>
            <option value="">— No follow-up booking —</option>
            {doctors.map((d) => <option key={d.id} value={d.id}>{d.full_name} ({d.specialty})</option>)}
          </Select>
        </Field>
        <div />
        <div className="md:col-span-2">
          <Field label="Prescriptions (one per line — drug, dose, sig)">
            <textarea
              value={form.rxText}
              onChange={(e) => setForm({ ...form, rxText: e.target.value })}
              placeholder={"Acetaminophen 650 mg PO q6h prn pain × 5d\nIbuprofen 400 mg PO q8h prn pain × 5d"}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm min-h-[100px] font-mono focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
            />
          </Field>
        </div>
      </div>
      <div className="mt-3 text-[11px] text-slate-500">
        On confirm: discharge note signed, patient → DISCHARGED, follow-up appointment booked
        {form.follow_up_doctor_id && form.follow_up_in_days ? ` (${form.follow_up_in_days}d out)` : " (skipped)"}, prescriptions queued as orders.
      </div>
    </Modal>
  );
}

function Row({ label, value }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-widest font-bold text-slate-400">{label}</p>
      <p className="text-sm font-semibold">{value || "—"}</p>
    </div>
  );
}
