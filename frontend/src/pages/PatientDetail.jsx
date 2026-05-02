import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { api, fmtDate, fmtMoney, fmtAgo } from "../api";
import { Card, PageHeader, StatusChip, Button, Field, Input, Select } from "../components/ui";
import PhaseChip from "../components/PhaseChip";
import WorkflowTimelineDrawer from "../components/WorkflowTimelineDrawer";
import { useRealtime } from "../realtime";

const PHASE_OPTIONS = [
  "OUTPATIENT", "ARRIVED", "TRIAGED", "ROOMED", "IN_TREATMENT",
  "DISPOSITION_PENDING", "ADMIT_PENDING", "ADMITTED", "DISCHARGE_PENDING",
  "DISCHARGED", "TRANSFERRED_OUT", "LWOT",
];

const TABS = ["Overview", "Vitals", "Allergies", "Notes", "Labs", "Prescriptions", "Invoices"];

const ALLERGY_TONE = {
  mild: "bg-slate-100 text-slate-600 border-slate-200",
  moderate: "bg-amber-50 text-amber-700 border-amber-200",
  severe: "bg-orange-50 text-orange-700 border-orange-200",
  anaphylaxis: "bg-rose-50 text-rose-700 border-rose-300",
};

export default function PatientDetail() {
  const { id } = useParams();
  const [p, setP] = useState(null);
  const [tab, setTab] = useState("Overview");
  const [notes, setNotes] = useState([]);
  const [vitals, setVitals] = useState([]);
  const [labs, setLabs] = useState([]);
  const [rx, setRx] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [allergies, setAllergies] = useState([]);
  const [newNote, setNewNote] = useState("");
  const [timelineOpen, setTimelineOpen] = useState(false);
  const [phaseBusy, setPhaseBusy] = useState(false);

  const loadAllergies = () =>
    api.get(`/patients/${id}/allergies`).then((r) => setAllergies(r.data));

  const load = async () => {
    const [pat, n, v, l, r, d, a] = await Promise.all([
      api.get(`/patients/${id}`),
      api.get(`/ehr/patients/${id}/notes`),
      api.get(`/ehr/patients/${id}/vitals`),
      api.get(`/lab/orders`, { params: { patient_id: id } }),
      api.get(`/prescriptions`, { params: { patient_id: id } }),
      api.get(`/doctors`),
      api.get(`/patients/${id}/allergies`),
    ]);
    setP(pat.data); setNotes(n.data); setVitals(v.data);
    setLabs(l.data); setRx(r.data); setDoctors(d.data);
    setAllergies(a.data);
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [id]);

  // Live: refresh on workflow phase change for this patient.
  useRealtime("meditech.patient.workflow.changed", (payload) => {
    if (payload && Number(payload.patient_id) === Number(id)) load();
  });

  const advancePhase = async (phase) => {
    if (!phase) return;
    setPhaseBusy(true);
    try {
      await api.patch(`/patients/${id}/workflow`, { phase });
      load();
    } finally { setPhaseBusy(false); }
  };

  if (!p) return <div className="text-slate-500">Loading…</div>;

  const discharge = async () => {
    if (!confirm("Discharge this patient?")) return;
    await api.post(`/patients/${id}/discharge`); load();
  };

  const addNote = async (e) => {
    e.preventDefault();
    if (!newNote.trim() || !doctors.length) return;
    await api.post(`/ehr/notes`, {
      patient_id: Number(id),
      author_id: doctors[0].id,
      kind: "progress",
      body: newNote,
    });
    setNewNote("");
    load();
  };

  const latest = vitals[0];

  return (
    <>
      {allergies.length > 0 && (
        <div
          className={`mb-4 rounded-lg border-l-4 px-4 py-2 flex items-center gap-3 ${
            allergies.some((a) => a.severity === "anaphylaxis")
              ? "bg-rose-50 border-rose-500 text-rose-800"
              : allergies.some((a) => a.severity === "severe")
              ? "bg-orange-50 border-orange-500 text-orange-800"
              : "bg-amber-50 border-amber-400 text-amber-800"
          }`}
        >
          <span className="material-symbols-outlined">warning</span>
          <div className="flex-1 min-w-0">
            <p className="text-xs uppercase tracking-wider font-bold">Allergies on file</p>
            <p className="text-sm font-semibold truncate">
              {allergies.map((a) => `${a.display} (${a.severity})`).join(" · ")}
            </p>
          </div>
        </div>
      )}

      <PageHeader
        eyebrow="Patient Profile / EHR"
        title={`${p.first_name} ${p.last_name}`}
        subtitle={`MRN ${p.mrn} · ${p.gender} · DOB ${p.dob}`}
        actions={
          <>
            <Button variant="secondary" onClick={() => setTimelineOpen(true)}>
              <span className="material-symbols-outlined text-[18px]">timeline</span>
              Timeline
            </Button>
            <Link to="/patients"><Button variant="secondary">Back</Button></Link>
            {p.status === "active" && (
              <Button onClick={discharge}>
                <span className="material-symbols-outlined text-[18px]">logout</span>
                Discharge
              </Button>
            )}
          </>
        }
      />

      {/* v3 §1.4 — workflow phase + advance bar */}
      <Card className="mb-4 flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <span className="text-xs uppercase tracking-wider font-bold text-slate-400">Phase</span>
          <PhaseChip phase={p.workflow_phase} since={p.phase_changed_at} />
        </div>
        <div className="flex items-center gap-2 ml-auto">
          <Select
            value=""
            disabled={phaseBusy}
            onChange={(e) => advancePhase(e.target.value)}
          >
            <option value="">Advance to…</option>
            {PHASE_OPTIONS.filter((ph) => ph !== p.workflow_phase).map((ph) => (
              <option key={ph} value={ph}>{ph.replace(/_/g, " ")}</option>
            ))}
          </Select>
        </div>
      </Card>

      <WorkflowTimelineDrawer patientId={id} open={timelineOpen} onClose={() => setTimelineOpen(false)} />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
        <Card>
          <p className="text-xs text-slate-500 mb-1">Status</p>
          <StatusChip status={p.status} />
          <p className="text-xs text-slate-500 mt-3">Ward / Room</p>
          <p className="font-medium">{p.ward ? `${p.ward} · ${p.room || "—"}` : "—"}</p>
          <p className="text-xs text-slate-500 mt-3">Attending</p>
          <p className="font-medium text-sm">{p.attending?.full_name || "—"}</p>
        </Card>
        {latest ? (
          <Card>
            <p className="text-xs text-slate-500 mb-2">Latest Vitals · {fmtAgo(latest.ts)}</p>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div><span className="text-slate-400">HR</span> <span className="font-semibold">{latest.heart_rate}</span> bpm</div>
              <div><span className="text-slate-400">SpO₂</span> <span className="font-semibold">{latest.spo2}</span>%</div>
              <div><span className="text-slate-400">BP</span> <span className="font-semibold">{latest.systolic}/{latest.diastolic}</span></div>
              <div><span className="text-slate-400">Temp</span> <span className="font-semibold">{latest.temp_c}°C</span></div>
            </div>
          </Card>
        ) : (
          <Card><p className="text-sm text-slate-400">No vitals yet</p></Card>
        )}
        <Card>
          <p className="text-xs text-slate-500 mb-1">Active prescriptions</p>
          <p className="font-display text-2xl font-semibold">{rx.filter((x) => x.status === "active").length}</p>
          <p className="text-xs text-slate-500 mt-3">Open lab orders</p>
          <p className="font-display text-2xl font-semibold">{labs.filter((l) => l.status !== "resulted").length}</p>
        </Card>
        <Card>
          <p className="text-xs text-slate-500 mb-1">Admitted</p>
          <p className="font-medium text-sm">{fmtDate(p.admitted_at)}</p>
          <p className="text-xs text-slate-500 mt-3">Discharged</p>
          <p className="font-medium text-sm">{fmtDate(p.discharged_at)}</p>
        </Card>
      </div>

      <div className="border-b border-slate-200 mb-4 flex gap-1">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium transition-colors ${
              tab === t ? "text-primary border-b-2 border-primary" : "text-slate-500 hover:text-primary"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "Overview" && (
        <Card>
          <h3 className="font-display text-lg font-semibold mb-3">Recent Appointments</h3>
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr><th className="text-left p-2">When</th><th className="text-left p-2">Doctor</th><th className="text-left p-2">Reason</th><th className="text-left p-2">Status</th></tr>
            </thead>
            <tbody>
              {p.recent_appointments.map((a) => (
                <tr key={a.id} className="border-t border-slate-100">
                  <td className="p-2">{fmtDate(a.scheduled_at)}</td>
                  <td className="p-2">{a.doctor?.full_name}</td>
                  <td className="p-2 text-slate-600">{a.reason}</td>
                  <td className="p-2"><StatusChip status={a.status} /></td>
                </tr>
              ))}
              {p.recent_appointments.length === 0 && <tr><td colSpan={4} className="p-6 text-center text-slate-400">No appointments</td></tr>}
            </tbody>
          </table>
          {p.notes && (
            <>
              <h4 className="font-display text-sm font-semibold mt-5 mb-2 uppercase tracking-wider text-on-surface-variant">Admission Notes</h4>
              <p className="text-sm text-slate-600">{p.notes}</p>
            </>
          )}
        </Card>
      )}

      {tab === "Vitals" && (
        <Card>
          <h3 className="font-display text-lg font-semibold mb-3">Vitals Trend (last 48 readings)</h3>
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="text-left p-2">Time</th>
                <th className="text-right p-2">HR</th>
                <th className="text-right p-2">BP</th>
                <th className="text-right p-2">SpO₂</th>
                <th className="text-right p-2">Temp</th>
                <th className="text-right p-2">RR</th>
              </tr>
            </thead>
            <tbody>
              {vitals.map((v) => (
                <tr key={v.id} className="border-t border-slate-100">
                  <td className="p-2 text-slate-500">{fmtDate(v.ts)}</td>
                  <td className="p-2 text-right">{v.heart_rate}</td>
                  <td className="p-2 text-right">{v.systolic}/{v.diastolic}</td>
                  <td className="p-2 text-right">{v.spo2}%</td>
                  <td className="p-2 text-right">{v.temp_c}°C</td>
                  <td className="p-2 text-right">{v.resp_rate}</td>
                </tr>
              ))}
              {vitals.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-slate-400">No vitals recorded</td></tr>}
            </tbody>
          </table>
        </Card>
      )}

      {tab === "Allergies" && (
        <AllergiesTab patientId={id} allergies={allergies} reload={loadAllergies} />
      )}

      {tab === "Notes" && (
        <Card>
          <form onSubmit={addNote} className="mb-4">
            <textarea
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm min-h-[80px] focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
              placeholder="Write a clinical note…"
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
            />
            <div className="flex justify-end mt-2">
              <Button type="submit">Add Note</Button>
            </div>
          </form>
          <div className="space-y-3">
            {notes.map((n) => (
              <div key={n.id} className="border-l-2 border-primary pl-4 py-1">
                <div className="flex justify-between text-xs text-slate-500">
                  <span className="uppercase tracking-wider font-bold">{n.kind}</span>
                  <span>{n.author?.full_name} · {fmtAgo(n.ts)}</span>
                </div>
                <p className="text-sm mt-1">{n.body}</p>
              </div>
            ))}
            {notes.length === 0 && <p className="text-center text-slate-400 text-sm py-6">No notes yet.</p>}
          </div>
        </Card>
      )}

      {tab === "Labs" && (
        <Card className="!p-0">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="text-left px-5 py-3">Test</th>
                <th className="text-left px-5 py-3">Panel</th>
                <th className="text-left px-5 py-3">Ordered</th>
                <th className="text-left px-5 py-3">Status</th>
                <th className="text-left px-5 py-3">Result</th>
              </tr>
            </thead>
            <tbody>
              {labs.map((o) => (
                <tr key={o.id} className={`border-t border-slate-100 ${o.flagged ? "bg-rose-50/30" : ""}`}>
                  <td className="px-5 py-3 font-medium">{o.test_name}</td>
                  <td className="px-5 py-3 text-slate-600 capitalize">{o.panel}</td>
                  <td className="px-5 py-3 text-slate-500">{fmtDate(o.ordered_at)}</td>
                  <td className="px-5 py-3"><StatusChip status={o.status} /></td>
                  <td className="px-5 py-3 text-slate-600">{o.result_summary || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {tab === "Prescriptions" && (
        <Card className="!p-0">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="text-left px-5 py-3">Issued</th>
                <th className="text-left px-5 py-3">Doctor</th>
                <th className="text-left px-5 py-3">Items</th>
                <th className="text-left px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {rx.map((r) => (
                <tr key={r.id} className="border-t border-slate-100 align-top">
                  <td className="px-5 py-3 text-slate-500">{fmtDate(r.issued_at)}</td>
                  <td className="px-5 py-3">{r.doctor?.full_name}</td>
                  <td className="px-5 py-3 text-slate-600">
                    <ul className="text-xs list-disc list-inside">
                      {r.items.map((it) => (
                        <li key={it.id}>{it.pharmacy_item?.name} {it.pharmacy_item?.strength} — {it.dose} {it.frequency} × {it.duration_days}d</li>
                      ))}
                    </ul>
                  </td>
                  <td className="px-5 py-3"><StatusChip status={r.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {tab === "Invoices" && (
        <Card className="!p-0">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="text-left px-5 py-3">Invoice</th>
                <th className="text-left px-5 py-3">Issued</th>
                <th className="text-right px-5 py-3">Total</th>
                <th className="text-left px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {p.recent_invoices.map((i) => (
                <tr key={i.id} className="border-t border-slate-100">
                  <td className="px-5 py-3"><Link to={`/billing/invoices/${i.id}`} className="text-primary font-semibold hover:underline">{i.number}</Link></td>
                  <td className="px-5 py-3 text-slate-500">{fmtDate(i.issued_at)}</td>
                  <td className="px-5 py-3 text-right font-semibold">{fmtMoney(i.total)}</td>
                  <td className="px-5 py-3"><StatusChip status={i.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}


function AllergiesTab({ patientId, allergies, reload }) {
  const [form, setForm] = useState({ substance: "", display: "", reaction: "", severity: "moderate" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      await api.post(`/patients/${patientId}/allergies`, {
        substance: form.substance,
        display: form.display || null,
        reaction: form.reaction || null,
        severity: form.severity,
      });
      setForm({ substance: "", display: "", reaction: "", severity: "moderate" });
      reload();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Could not record allergy");
    } finally { setBusy(false); }
  };

  const remove = async (id) => {
    if (!confirm("Mark this allergy inactive?")) return;
    await api.delete(`/patients/${patientId}/allergies/${id}`);
    reload();
  };

  return (
    <Card>
      <h3 className="font-display text-lg font-bold mb-1">Allergies</h3>
      <p className="text-xs text-slate-500 mb-4">
        Allergies are checked at order sign — severe and anaphylaxis allergies block matching medications until overridden with reason.
      </p>

      <div className="space-y-2 mb-6">
        {allergies.length === 0 && <p className="text-sm text-slate-400">No active allergies recorded.</p>}
        {allergies.map((a) => (
          <div key={a.id} className={`border-l-4 px-3 py-2 rounded flex items-center gap-3 ${ALLERGY_TONE[a.severity] || ALLERGY_TONE.moderate}`}>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold">{a.display}</p>
              <p className="text-xs">
                <span className="uppercase tracking-wider font-semibold">{a.severity}</span>
                {a.reaction ? ` · ${a.reaction}` : ""}
              </p>
              <p className="text-[10px] text-slate-500 mt-0.5">Recorded {fmtAgo(a.recorded_at)} · key: {a.substance}</p>
            </div>
            <button onClick={() => remove(a.id)} className="text-slate-400 hover:text-rose-600 p-1" title="Mark inactive">
              <span className="material-symbols-outlined text-[18px]">delete</span>
            </button>
          </div>
        ))}
      </div>

      <form onSubmit={submit} className="grid grid-cols-1 md:grid-cols-2 gap-3 border-t border-slate-100 pt-4">
        <Field label="Substance / ingredient">
          <Input
            required
            value={form.substance}
            onChange={(e) => setForm({ ...form, substance: e.target.value })}
            placeholder="penicillin, sulfa, NSAID, latex…"
            list="allergy-suggestions"
          />
          <datalist id="allergy-suggestions">
            {["penicillin", "sulfa", "nsaid", "aspirin", "morphine", "codeine", "iodine", "latex"].map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </Field>
        <Field label="Display name (optional)">
          <Input value={form.display} onChange={(e) => setForm({ ...form, display: e.target.value })} placeholder="Penicillin (β-lactam)" />
        </Field>
        <Field label="Reaction">
          <Input value={form.reaction} onChange={(e) => setForm({ ...form, reaction: e.target.value })} placeholder="Hives, anaphylaxis, GI upset…" />
        </Field>
        <Field label="Severity">
          <Select value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value })}>
            <option value="mild">Mild</option>
            <option value="moderate">Moderate</option>
            <option value="severe">Severe</option>
            <option value="anaphylaxis">Anaphylaxis</option>
          </Select>
        </Field>
        {err && <div className="md:col-span-2 text-sm text-rose-600">{err}</div>}
        <div className="md:col-span-2 flex justify-end">
          <Button type="submit" disabled={busy}>{busy ? "Recording…" : "Record allergy"}</Button>
        </div>
      </form>
    </Card>
  );
}
