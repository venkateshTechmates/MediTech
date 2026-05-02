import { useEffect, useState } from "react";
import { api, fmtDate } from "../api";
import { Card, PageHeader, StatusChip, Button, Select, Input, Field, ExportMenu } from "../components/ui";

const SURGERY_COLUMNS = [
  { key: "scheduled_at", header: "When", get: (s) => s.scheduled_at ? new Date(s.scheduled_at).toLocaleString() : "" },
  { key: "procedure", header: "Procedure" },
  { key: "patient", header: "Patient", get: (s) => s.patient ? `${s.patient.first_name} ${s.patient.last_name}` : "" },
  { key: "surgeon", header: "Surgeon", get: (s) => s.surgeon?.full_name || "" },
  { key: "ot", header: "OT", get: (s) => s.ot?.code || "" },
  { key: "duration_minutes", header: "Duration (min)" },
  { key: "status", header: "Status" },
];

export default function Surgeries() {
  const [list, setList] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [patients, setPatients] = useState([]);
  const [ots, setOts] = useState([]);
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({
    patient_id: "", surgeon_id: "", ot_id: "", procedure: "",
    scheduled_at: "", duration_minutes: 60,
  });

  const load = async () => {
    const [s, d, p, dash] = await Promise.all([
      api.get("/surgeries"),
      api.get("/doctors"),
      api.get("/patients", { params: { limit: 200 } }),
      api.get("/dashboard/summary"),
    ]);
    setList(s.data); setDoctors(d.data); setPatients(p.data);
    // OTs come from dashboard summary; we need IDs — fetch separately
    setOts(dash.data.operating_theatres);
  };
  useEffect(() => { load(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    await api.post("/surgeries", {
      ...form,
      patient_id: Number(form.patient_id),
      surgeon_id: Number(form.surgeon_id),
      ot_id: Number(form.ot_id),
      duration_minutes: Number(form.duration_minutes),
      scheduled_at: new Date(form.scheduled_at).toISOString(),
    });
    setShowNew(false);
    load();
  };

  return (
    <>
      <PageHeader
        eyebrow="Surgical Suite"
        title="Operating Room Schedule"
        actions={
          <>
            <ExportMenu filename="surgeries" title="Surgery Schedule" columns={SURGERY_COLUMNS} rows={list} />
            <Button onClick={() => setShowNew((s) => !s)}>
              <span className="material-symbols-outlined text-[18px]">add</span>
              Schedule Surgery
            </Button>
          </>
        }
      />

      {showNew && (
        <Card className="mb-6">
          <form onSubmit={submit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Patient">
              <Select required value={form.patient_id} onChange={(e) => setForm({ ...form, patient_id: e.target.value })}>
                <option value="">— Select —</option>
                {patients.map((p) => <option key={p.id} value={p.id}>{p.first_name} {p.last_name}</option>)}
              </Select>
            </Field>
            <Field label="Surgeon">
              <Select required value={form.surgeon_id} onChange={(e) => setForm({ ...form, surgeon_id: e.target.value })}>
                <option value="">— Select —</option>
                {doctors.map((d) => <option key={d.id} value={d.id}>{d.full_name}</option>)}
              </Select>
            </Field>
            <Field label="OT">
              <Select required value={form.ot_id} onChange={(e) => setForm({ ...form, ot_id: e.target.value })}>
                <option value="">— Select —</option>
                {ots.map((o, i) => <option key={i} value={i + 1}>{o.code} ({o.status})</option>)}
              </Select>
            </Field>
            <Field label="Procedure">
              <Input required value={form.procedure} onChange={(e) => setForm({ ...form, procedure: e.target.value })} />
            </Field>
            <Field label="Scheduled at">
              <Input type="datetime-local" required value={form.scheduled_at} onChange={(e) => setForm({ ...form, scheduled_at: e.target.value })} />
            </Field>
            <Field label="Duration (minutes)">
              <Input type="number" value={form.duration_minutes} onChange={(e) => setForm({ ...form, duration_minutes: e.target.value })} />
            </Field>
            <div className="md:col-span-2 flex justify-end gap-3">
              <Button variant="secondary" type="button" onClick={() => setShowNew(false)}>Cancel</Button>
              <Button type="submit">Schedule</Button>
            </div>
          </form>
        </Card>
      )}

      <Card className="!p-0">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="text-left px-5 py-3">When</th>
              <th className="text-left px-5 py-3">Procedure</th>
              <th className="text-left px-5 py-3">Patient</th>
              <th className="text-left px-5 py-3">Surgeon</th>
              <th className="text-left px-5 py-3">Duration</th>
              <th className="text-left px-5 py-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {list.map((s) => (
              <tr key={s.id} className="border-t border-slate-100">
                <td className="px-5 py-3">{fmtDate(s.scheduled_at)}</td>
                <td className="px-5 py-3 font-medium">{s.procedure}</td>
                <td className="px-5 py-3 text-slate-600">{s.patient ? `${s.patient.first_name} ${s.patient.last_name}` : "—"}</td>
                <td className="px-5 py-3 text-slate-600">{s.surgeon?.full_name}</td>
                <td className="px-5 py-3 text-slate-600">{s.duration_minutes}m</td>
                <td className="px-5 py-3"><StatusChip status={s.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
