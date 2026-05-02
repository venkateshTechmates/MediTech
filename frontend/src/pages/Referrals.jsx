import { useEffect, useState } from "react";
import { api, fmtDate } from "../api";
import { Card, PageHeader, StatusChip, Select, Button, Input, Field, ExportMenu } from "../components/ui";

const REFERRAL_COLUMNS = [
  { key: "created_at", header: "Created", get: (r) => r.created_at ? new Date(r.created_at).toLocaleString() : "" },
  { key: "patient", header: "Patient", get: (r) => r.patient ? `${r.patient.first_name} ${r.patient.last_name}` : "" },
  { key: "from_provider", header: "From" },
  { key: "to_specialty", header: "To" },
  { key: "reason", header: "Reason" },
  { key: "status", header: "Status" },
];

export default function Referrals() {
  const [list, setList] = useState([]);
  const [patients, setPatients] = useState([]);
  const [status, setStatus] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({ patient_id: "", from_provider: "", to_specialty: "", reason: "" });

  const load = () => api.get("/referrals", { params: status ? { status } : {} }).then((r) => setList(r.data));
  useEffect(() => {
    load();
    api.get("/patients", { params: { limit: 200 } }).then((r) => setPatients(r.data));
    // eslint-disable-next-line
  }, [status]);

  const submit = async (e) => {
    e.preventDefault();
    await api.post("/referrals", { ...form, patient_id: Number(form.patient_id) });
    setShowNew(false);
    setForm({ patient_id: "", from_provider: "", to_specialty: "", reason: "" });
    load();
  };

  return (
    <>
      <PageHeader
        eyebrow="Care Coordination"
        title="Referrals"
        actions={
          <>
            <ExportMenu filename="referrals" title="Referrals" columns={REFERRAL_COLUMNS} rows={list} />
            <Button onClick={() => setShowNew((s) => !s)}>+ New Referral</Button>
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
            <Field label="To specialty"><Input required value={form.to_specialty} onChange={(e) => setForm({ ...form, to_specialty: e.target.value })} /></Field>
            <Field label="From provider"><Input required value={form.from_provider} onChange={(e) => setForm({ ...form, from_provider: e.target.value })} /></Field>
            <Field label="Reason"><Input required value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></Field>
            <div className="md:col-span-2 flex justify-end gap-3">
              <Button variant="secondary" type="button" onClick={() => setShowNew(false)}>Cancel</Button>
              <Button type="submit">Create</Button>
            </div>
          </form>
        </Card>
      )}

      <Card className="!p-0">
        <div className="p-4 border-b border-slate-100">
          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            <option value="open">Open</option>
            <option value="scheduled">Scheduled</option>
            <option value="completed">Completed</option>
            <option value="declined">Declined</option>
          </Select>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="text-left px-5 py-3">Created</th>
              <th className="text-left px-5 py-3">Patient</th>
              <th className="text-left px-5 py-3">From</th>
              <th className="text-left px-5 py-3">To</th>
              <th className="text-left px-5 py-3">Reason</th>
              <th className="text-left px-5 py-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.id} className="border-t border-slate-100">
                <td className="px-5 py-3 text-slate-500">{fmtDate(r.created_at)}</td>
                <td className="px-5 py-3 font-medium">{r.patient ? `${r.patient.first_name} ${r.patient.last_name}` : "—"}</td>
                <td className="px-5 py-3 text-slate-600">{r.from_provider}</td>
                <td className="px-5 py-3 text-slate-600">{r.to_specialty}</td>
                <td className="px-5 py-3 text-slate-600">{r.reason}</td>
                <td className="px-5 py-3"><StatusChip status={r.status === "open" ? "scheduled" : r.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
