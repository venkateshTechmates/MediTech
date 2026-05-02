import { useEffect, useState } from "react";
import { api, fmtDate } from "../api";
import { Card, PageHeader, StatusChip, Button, Select, Input, Field, ExportMenu } from "../components/ui";

const RX_COLUMNS = [
  { key: "id", header: "Rx" },
  { key: "patient", header: "Patient", get: (r) => r.patient ? `${r.patient.first_name} ${r.patient.last_name}` : "" },
  { key: "doctor", header: "Doctor", get: (r) => r.doctor?.full_name || "" },
  { key: "issued_at", header: "Issued", get: (r) => r.issued_at ? new Date(r.issued_at).toLocaleString() : "" },
  { key: "items", header: "Medications", get: (r) => (r.items || []).map((it) => `${it.pharmacy_item?.name || ""} ${it.pharmacy_item?.strength || ""} — ${it.dose} ${it.frequency} ×${it.duration_days}d`).join("; ") },
  { key: "status", header: "Status" },
  { key: "notes", header: "Notes" },
];

export default function Prescriptions() {
  const [list, setList] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [patients, setPatients] = useState([]);
  const [items, setItems] = useState([]);
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({
    patient_id: "", doctor_id: "", notes: "",
    items: [{ pharmacy_item_id: "", dose: "1 tab", frequency: "BID", duration_days: 7 }],
  });

  const load = () => api.get("/prescriptions").then((r) => setList(r.data));
  useEffect(() => {
    load();
    api.get("/doctors").then((r) => setDoctors(r.data));
    api.get("/patients", { params: { limit: 200 } }).then((r) => setPatients(r.data));
    api.get("/pharmacy/items").then((r) => setItems(r.data));
  }, []);

  const dispense = async (id) => { await api.post(`/prescriptions/${id}/dispense`); load(); };

  const addItem = () => setForm((f) => ({
    ...f, items: [...f.items, { pharmacy_item_id: "", dose: "1 tab", frequency: "BID", duration_days: 7 }]
  }));
  const updItem = (i, k, v) => setForm((f) => ({
    ...f, items: f.items.map((it, idx) => idx === i ? { ...it, [k]: v } : it)
  }));
  const rmItem = (i) => setForm((f) => ({ ...f, items: f.items.filter((_, idx) => idx !== i) }));

  const submit = async (e) => {
    e.preventDefault();
    await api.post("/prescriptions", {
      patient_id: Number(form.patient_id),
      doctor_id: Number(form.doctor_id),
      notes: form.notes || null,
      items: form.items.map((i) => ({
        pharmacy_item_id: Number(i.pharmacy_item_id),
        dose: i.dose, frequency: i.frequency, duration_days: Number(i.duration_days),
      })),
    });
    setShowNew(false);
    setForm({ patient_id: "", doctor_id: "", notes: "", items: [{ pharmacy_item_id: "", dose: "1 tab", frequency: "BID", duration_days: 7 }] });
    load();
  };

  return (
    <>
      <PageHeader
        eyebrow="Clinical"
        title="Prescriptions"
        actions={
          <>
            <ExportMenu filename="prescriptions" title="Prescriptions" columns={RX_COLUMNS} rows={list} />
            <Button onClick={() => setShowNew((s) => !s)}>
              <span className="material-symbols-outlined text-[18px]">edit_note</span>
              Write Prescription
            </Button>
          </>
        }
      />

      {showNew && (
        <Card className="mb-6">
          <form onSubmit={submit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="Patient">
                <Select required value={form.patient_id} onChange={(e) => setForm({ ...form, patient_id: e.target.value })}>
                  <option value="">— Select —</option>
                  {patients.map((p) => <option key={p.id} value={p.id}>{p.first_name} {p.last_name}</option>)}
                </Select>
              </Field>
              <Field label="Prescribing doctor">
                <Select required value={form.doctor_id} onChange={(e) => setForm({ ...form, doctor_id: e.target.value })}>
                  <option value="">— Select —</option>
                  {doctors.map((d) => <option key={d.id} value={d.id}>{d.full_name}</option>)}
                </Select>
              </Field>
            </div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">Medications</h4>
            {form.items.map((it, i) => (
              <div key={i} className="grid grid-cols-12 gap-2 items-end">
                <div className="col-span-4">
                  <Field label="Drug">
                    <Select required value={it.pharmacy_item_id} onChange={(e) => updItem(i, "pharmacy_item_id", e.target.value)}>
                      <option value="">—</option>
                      {items.map((m) => <option key={m.id} value={m.id}>{m.name} {m.strength}</option>)}
                    </Select>
                  </Field>
                </div>
                <div className="col-span-2"><Field label="Dose"><Input value={it.dose} onChange={(e) => updItem(i, "dose", e.target.value)} /></Field></div>
                <div className="col-span-2"><Field label="Freq"><Input value={it.frequency} onChange={(e) => updItem(i, "frequency", e.target.value)} /></Field></div>
                <div className="col-span-2"><Field label="Days"><Input type="number" value={it.duration_days} onChange={(e) => updItem(i, "duration_days", e.target.value)} /></Field></div>
                <div className="col-span-2 pb-2">
                  {form.items.length > 1 && (
                    <button type="button" className="text-rose-500 p-2" onClick={() => rmItem(i)}>
                      <span className="material-symbols-outlined text-[18px]">delete</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
            <Button variant="ghost" type="button" onClick={addItem}>
              <span className="material-symbols-outlined text-[18px]">add</span> Add medication
            </Button>
            <Field label="Notes">
              <Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Take with food…" />
            </Field>
            <div className="flex justify-end gap-3">
              <Button variant="secondary" type="button" onClick={() => setShowNew(false)}>Cancel</Button>
              <Button type="submit">Issue prescription</Button>
            </div>
          </form>
        </Card>
      )}

      <Card className="!p-0">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="text-left px-5 py-3">Rx</th>
              <th className="text-left px-5 py-3">Patient</th>
              <th className="text-left px-5 py-3">Doctor</th>
              <th className="text-left px-5 py-3">Issued</th>
              <th className="text-left px-5 py-3">Items</th>
              <th className="text-left px-5 py-3">Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {list.map((rx) => (
              <tr key={rx.id} className="border-t border-slate-100 align-top">
                <td className="px-5 py-3 font-mono text-xs">#{rx.id}</td>
                <td className="px-5 py-3 font-medium">{rx.patient ? `${rx.patient.first_name} ${rx.patient.last_name}` : "—"}</td>
                <td className="px-5 py-3 text-slate-600">{rx.doctor?.full_name}</td>
                <td className="px-5 py-3 text-slate-500">{fmtDate(rx.issued_at)}</td>
                <td className="px-5 py-3 text-slate-600">
                  <ul className="list-disc list-inside text-xs">
                    {rx.items.map((it) => (
                      <li key={it.id}>
                        {it.pharmacy_item?.name} {it.pharmacy_item?.strength} — {it.dose} {it.frequency} × {it.duration_days}d
                      </li>
                    ))}
                  </ul>
                </td>
                <td className="px-5 py-3"><StatusChip status={rx.status} /></td>
                <td className="px-5 py-3 text-right">
                  {rx.status === "active" && (
                    <button onClick={() => dispense(rx.id)} className="text-emerald-700 text-xs font-semibold hover:underline">Dispense</button>
                  )}
                </td>
              </tr>
            ))}
            {list.length === 0 && <tr><td colSpan={7} className="px-5 py-12 text-center text-slate-400">No prescriptions.</td></tr>}
          </tbody>
        </table>
      </Card>
    </>
  );
}
