import { useEffect, useState } from "react";
import { api, fmtAgo } from "../api";
import { Card, PageHeader, StatusChip, Button, Select, Input, Field, ExportMenu } from "../components/ui";

const LAB_COLUMNS = [
  { key: "test_name", header: "Test" },
  { key: "panel", header: "Panel" },
  { key: "patient", header: "Patient", get: (o) => o.patient ? `${o.patient.first_name} ${o.patient.last_name}` : "" },
  { key: "doctor", header: "Doctor", get: (o) => o.doctor?.full_name || "" },
  { key: "priority", header: "Priority" },
  { key: "ordered_at", header: "Ordered", get: (o) => o.ordered_at ? new Date(o.ordered_at).toLocaleString() : "" },
  { key: "status", header: "Status" },
  { key: "result_summary", header: "Result" },
  { key: "flagged", header: "Flagged", get: (o) => (o.flagged ? "yes" : "") },
];

export default function Lab() {
  const [orders, setOrders] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [patients, setPatients] = useState([]);
  const [filter, setFilter] = useState({ status: "", panel: "" });
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({ patient_id: "", doctor_id: "", test_name: "", panel: "chemistry", priority: "routine" });

  const load = () => {
    const params = {};
    if (filter.status) params.status = filter.status;
    if (filter.panel) params.panel = filter.panel;
    api.get("/lab/orders", { params }).then((r) => setOrders(r.data));
  };
  useEffect(() => {
    load();
    api.get("/doctors").then((r) => setDoctors(r.data));
    api.get("/patients", { params: { limit: 200 } }).then((r) => setPatients(r.data));
    // eslint-disable-next-line
  }, [filter]);

  const submit = async (e) => {
    e.preventDefault();
    await api.post("/lab/orders", { ...form, patient_id: Number(form.patient_id), doctor_id: Number(form.doctor_id) });
    setShowNew(false);
    load();
  };

  const result = async (id) => {
    const summary = prompt("Result summary:", "Within reference range.");
    if (!summary) return;
    const flagged = confirm("Flag as abnormal?");
    await api.post(`/lab/orders/${id}/result`, { result_summary: summary, flagged });
    load();
  };

  const collect = async (id) => { await api.post(`/lab/orders/${id}/collect`); load(); };

  return (
    <>
      <PageHeader
        eyebrow="Diagnostics"
        title="Lab Order Management"
        subtitle={`${orders.length} order${orders.length === 1 ? "" : "s"}`}
        actions={
          <>
            <ExportMenu filename="lab-orders" title="Lab Orders" columns={LAB_COLUMNS} rows={orders} />
            <Button onClick={() => setShowNew((s) => !s)}>
              <span className="material-symbols-outlined text-[18px]">add</span>
              Order Test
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
            <Field label="Ordering doctor">
              <Select required value={form.doctor_id} onChange={(e) => setForm({ ...form, doctor_id: e.target.value })}>
                <option value="">— Select —</option>
                {doctors.map((d) => <option key={d.id} value={d.id}>{d.full_name}</option>)}
              </Select>
            </Field>
            <Field label="Test name">
              <Input required value={form.test_name} onChange={(e) => setForm({ ...form, test_name: e.target.value })} placeholder="e.g. CBC" />
            </Field>
            <Field label="Panel">
              <Select value={form.panel} onChange={(e) => setForm({ ...form, panel: e.target.value })}>
                <option value="hematology">Hematology</option>
                <option value="chemistry">Chemistry</option>
                <option value="imaging">Imaging</option>
                <option value="microbiology">Microbiology</option>
              </Select>
            </Field>
            <Field label="Priority">
              <Select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                <option value="routine">Routine</option>
                <option value="urgent">Urgent</option>
                <option value="stat">STAT</option>
              </Select>
            </Field>
            <div className="md:col-span-2 flex justify-end gap-3">
              <Button variant="secondary" type="button" onClick={() => setShowNew(false)}>Cancel</Button>
              <Button type="submit">Order</Button>
            </div>
          </form>
        </Card>
      )}

      <Card className="!p-0">
        <div className="p-4 flex gap-3 border-b border-slate-100">
          <Select value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value })}>
            <option value="">All statuses</option>
            <option value="ordered">Ordered</option>
            <option value="collected">Collected</option>
            <option value="in_progress">In progress</option>
            <option value="resulted">Resulted</option>
          </Select>
          <Select value={filter.panel} onChange={(e) => setFilter({ ...filter, panel: e.target.value })}>
            <option value="">All panels</option>
            <option value="hematology">Hematology</option>
            <option value="chemistry">Chemistry</option>
            <option value="imaging">Imaging</option>
            <option value="microbiology">Microbiology</option>
          </Select>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="text-left px-5 py-3">Test</th>
              <th className="text-left px-5 py-3">Panel</th>
              <th className="text-left px-5 py-3">Patient</th>
              <th className="text-left px-5 py-3">Priority</th>
              <th className="text-left px-5 py-3">Ordered</th>
              <th className="text-left px-5 py-3">Status</th>
              <th className="text-left px-5 py-3">Result</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id} className={`border-t border-slate-100 ${o.flagged ? "bg-rose-50/30" : ""}`}>
                <td className="px-5 py-3 font-medium">{o.test_name} {o.flagged && <span className="text-rose-600">⚠</span>}</td>
                <td className="px-5 py-3 text-slate-600 capitalize">{o.panel}</td>
                <td className="px-5 py-3 text-slate-600">{o.patient ? `${o.patient.first_name} ${o.patient.last_name}` : "—"}</td>
                <td className="px-5 py-3">
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                    o.priority === "stat" ? "bg-rose-100 text-rose-700" :
                    o.priority === "urgent" ? "bg-amber-100 text-amber-700" :
                    "bg-slate-100 text-slate-600"
                  }`}>{o.priority.toUpperCase()}</span>
                </td>
                <td className="px-5 py-3 text-slate-500">{fmtAgo(o.ordered_at)}</td>
                <td className="px-5 py-3"><StatusChip status={o.status} /></td>
                <td className="px-5 py-3 text-slate-600 max-w-xs truncate">{o.result_summary || "—"}</td>
                <td className="px-5 py-3 text-right space-x-2">
                  {o.status === "ordered" && (
                    <button onClick={() => collect(o.id)} className="text-blue-700 text-xs font-semibold hover:underline">Collect</button>
                  )}
                  {(o.status === "collected" || o.status === "in_progress") && (
                    <button onClick={() => result(o.id)} className="text-emerald-700 text-xs font-semibold hover:underline">Result</button>
                  )}
                </td>
              </tr>
            ))}
            {orders.length === 0 && (
              <tr><td colSpan={8} className="px-5 py-12 text-center text-slate-400">No lab orders.</td></tr>
            )}
          </tbody>
        </table>
      </Card>
    </>
  );
}
