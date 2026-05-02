import { useEffect, useState } from "react";
import { api, fmtAgo } from "../api";
import { Card, PageHeader, StatusChip, Button, Select, Input, Field, ExportMenu } from "../components/ui";

const TRANSPORT_COLUMNS = [
  { key: "patient", header: "Patient", get: (t) => t.patient ? `${t.patient.first_name} ${t.patient.last_name}` : "" },
  { key: "from_location", header: "From" },
  { key: "to_location", header: "To" },
  { key: "priority", header: "Priority" },
  { key: "crew", header: "Crew" },
  { key: "requested_at", header: "Requested", get: (t) => t.requested_at ? new Date(t.requested_at).toLocaleString() : "" },
  { key: "status", header: "Status" },
];

export default function Transport() {
  const [list, setList] = useState([]);
  const [patients, setPatients] = useState([]);
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({ patient_id: "", from_location: "", to_location: "", priority: "routine" });

  const load = () => api.get("/transport").then((r) => setList(r.data));
  useEffect(() => {
    load();
    api.get("/patients", { params: { limit: 200 } }).then((r) => setPatients(r.data));
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    await api.post("/transport", { ...form, patient_id: Number(form.patient_id) });
    setShowNew(false);
    setForm({ patient_id: "", from_location: "", to_location: "", priority: "routine" });
    load();
  };

  const update = async (id, status, crew = null) => {
    await api.patch(`/transport/${id}`, { status, crew });
    load();
  };

  return (
    <>
      <PageHeader
        eyebrow="Operations"
        title="Patient Transport"
        actions={
          <>
            <ExportMenu filename="transport" title="Patient Transport" columns={TRANSPORT_COLUMNS} rows={list} />
            <Button onClick={() => setShowNew((s) => !s)}>
              <span className="material-symbols-outlined text-[18px]">add</span>
              New Request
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
            <Field label="Priority">
              <Select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                <option value="routine">Routine</option>
                <option value="urgent">Urgent</option>
                <option value="stat">STAT</option>
              </Select>
            </Field>
            <Field label="From">
              <Input required value={form.from_location} onChange={(e) => setForm({ ...form, from_location: e.target.value })} />
            </Field>
            <Field label="To">
              <Input required value={form.to_location} onChange={(e) => setForm({ ...form, to_location: e.target.value })} />
            </Field>
            <div className="md:col-span-2 flex justify-end gap-3">
              <Button variant="secondary" type="button" onClick={() => setShowNew(false)}>Cancel</Button>
              <Button type="submit">Request</Button>
            </div>
          </form>
        </Card>
      )}

      <Card className="!p-0">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="text-left px-5 py-3">Patient</th>
              <th className="text-left px-5 py-3">Route</th>
              <th className="text-left px-5 py-3">Priority</th>
              <th className="text-left px-5 py-3">Crew</th>
              <th className="text-left px-5 py-3">Requested</th>
              <th className="text-left px-5 py-3">Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {list.map((t) => (
              <tr key={t.id} className="border-t border-slate-100">
                <td className="px-5 py-3 font-medium">{t.patient?.first_name} {t.patient?.last_name}</td>
                <td className="px-5 py-3 text-slate-600">{t.from_location} → {t.to_location}</td>
                <td className="px-5 py-3">
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                    t.priority === "stat" ? "bg-rose-100 text-rose-700" :
                    t.priority === "urgent" ? "bg-amber-100 text-amber-700" :
                    "bg-slate-100 text-slate-600"
                  }`}>{t.priority.toUpperCase()}</span>
                </td>
                <td className="px-5 py-3 text-slate-600">{t.crew || "—"}</td>
                <td className="px-5 py-3 text-slate-500">{fmtAgo(t.requested_at)}</td>
                <td className="px-5 py-3"><StatusChip status={t.status} /></td>
                <td className="px-5 py-3 text-right space-x-2">
                  {t.status === "pending" && (
                    <button
                      onClick={() => {
                        const crew = prompt("Assign crew:", "Tom & Aisha");
                        if (crew) update(t.id, "dispatched", crew);
                      }}
                      className="text-blue-700 text-xs font-semibold hover:underline">Dispatch</button>
                  )}
                  {t.status === "dispatched" && (
                    <button onClick={() => update(t.id, "completed")} className="text-emerald-700 text-xs font-semibold hover:underline">Complete</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
