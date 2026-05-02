import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api, fmtAgo } from "../api";
import { Button, Card, ExportMenu, Field, Input, PageHeader, Select, StatusChip } from "../components/ui";

const KINDS = ["medication", "lab", "imaging", "nursing", "diet", "consult"];

const COLUMNS = [
  { key: "created_at", header: "When", get: (o) => o.created_at ? new Date(o.created_at).toLocaleString() : "" },
  { key: "kind", header: "Kind" },
  { key: "name", header: "Order" },
  { key: "patient_id", header: "Patient" },
  { key: "priority", header: "Priority" },
  { key: "status", header: "Status" },
  { key: "allergy_overridden", header: "Override", get: (o) => o.allergy_overridden ? "yes" : "" },
  { key: "override_reason", header: "Override reason" },
];

export default function Orders() {
  const [orders, setOrders] = useState([]);
  const [patients, setPatients] = useState([]);
  const [showNew, setShowNew] = useState(false);

  const load = () => api.get("/orders").then((r) => setOrders(r.data));
  useEffect(() => {
    load();
    api.get("/patients", { params: { limit: 200 } }).then((r) => setPatients(r.data));
  }, []);

  const cancel = async (id) => {
    if (!confirm("Cancel this order?")) return;
    await api.post(`/orders/${id}/cancel`);
    load();
  };

  return (
    <>
      <PageHeader
        eyebrow="CPOE"
        title="Orders"
        subtitle={`${orders.length} order${orders.length === 1 ? "" : "s"} — allergy + safety checks run on sign`}
        actions={
          <>
            <ExportMenu filename="orders" title="Orders" columns={COLUMNS} rows={orders} />
            <Button onClick={() => setShowNew((s) => !s)}>
              <span className="material-symbols-outlined text-[18px]">edit_note</span>
              New Order
            </Button>
          </>
        }
      />

      {showNew && (
        <NewOrderForm
          patients={patients}
          onClose={() => setShowNew(false)}
          onSigned={() => { setShowNew(false); load(); }}
        />
      )}

      <Card className="!p-0">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="text-left px-5 py-3">When</th>
              <th className="text-left px-5 py-3">Kind</th>
              <th className="text-left px-5 py-3">Order</th>
              <th className="text-left px-5 py-3">Patient</th>
              <th className="text-left px-5 py-3">Priority</th>
              <th className="text-left px-5 py-3">Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id} className={`border-t border-slate-100 ${o.allergy_overridden ? "bg-orange-50/40" : ""}`}>
                <td className="px-5 py-3 text-slate-500">{fmtAgo(o.created_at)}</td>
                <td className="px-5 py-3 capitalize text-slate-600">{o.kind}</td>
                <td className="px-5 py-3 font-medium">
                  {o.name}
                  {o.allergy_overridden && (
                    <div className="text-[11px] text-orange-700 font-semibold mt-0.5">
                      ⚠ Allergy override — {o.override_reason}
                    </div>
                  )}
                  {o.details && <div className="text-[11px] text-slate-500 mt-0.5">{o.details}</div>}
                </td>
                <td className="px-5 py-3"><Link to={`/patients/${o.patient_id}`} className="text-primary text-xs font-semibold hover:underline">#{o.patient_id} →</Link></td>
                <td className="px-5 py-3">
                  <span className={`text-[11px] uppercase tracking-wider px-2 py-0.5 rounded-full font-bold ${
                    o.priority === "stat" ? "bg-rose-100 text-rose-700"
                      : o.priority === "urgent" ? "bg-amber-100 text-amber-700"
                      : "bg-slate-100 text-slate-600"
                  }`}>{o.priority}</span>
                </td>
                <td className="px-5 py-3"><StatusChip status={o.status === "signed" ? "active" : o.status} /></td>
                <td className="px-5 py-3 text-right">
                  {o.status === "signed" && (
                    <button onClick={() => cancel(o.id)} className="text-rose-600 text-xs font-semibold hover:underline">
                      Cancel
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {orders.length === 0 && (
              <tr><td colSpan={7} className="px-5 py-12 text-center text-slate-400">No orders yet.</td></tr>
            )}
          </tbody>
        </table>
      </Card>
    </>
  );
}


function NewOrderForm({ patients, onClose, onSigned }) {
  const [form, setForm] = useState({ patient_id: "", kind: "medication", name: "", code: "", details: "", priority: "routine" });
  const [alerts, setAlerts] = useState([]);
  const [override, setOverride] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const blocking = useMemo(() => alerts.filter((a) => a.severity === "block"), [alerts]);

  // Re-run safety check when patient/kind/name change.
  useEffect(() => {
    if (!form.patient_id || !form.name || form.kind !== "medication") {
      setAlerts([]); return;
    }
    const t = setTimeout(() => {
      api.post("/orders/check", {
        patient_id: Number(form.patient_id),
        kind: form.kind, name: form.name, code: form.code || null,
      })
      .then((r) => setAlerts(r.data.alerts || []))
      .catch(() => setAlerts([]));
    }, 250);
    return () => clearTimeout(t);
  }, [form.patient_id, form.kind, form.name, form.code]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      await api.post("/orders", {
        patient_id: Number(form.patient_id),
        kind: form.kind, name: form.name, code: form.code || null,
        details: form.details || null, priority: form.priority,
        override_reason: blocking.length ? override : (alerts.length ? override || null : null),
      });
      onSigned();
    } catch (err) {
      const det = err?.response?.data?.detail;
      if (det && typeof det === "object" && det.code === "ORDER_SAFETY_BLOCK") {
        setAlerts(det.alerts || []);
        setError("Blocking safety alerts must be acknowledged with an override reason.");
      } else {
        setError(typeof det === "string" ? det : "Could not sign order");
      }
    } finally { setBusy(false); }
  };

  return (
    <Card className="mb-6 border-primary/30">
      <h3 className="font-display text-lg font-bold mb-4">New order</h3>
      <form onSubmit={submit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Field label="Patient">
          <Select required value={form.patient_id} onChange={(e) => setForm({ ...form, patient_id: e.target.value })}>
            <option value="">— Select —</option>
            {patients.map((p) => <option key={p.id} value={p.id}>{p.first_name} {p.last_name} ({p.mrn})</option>)}
          </Select>
        </Field>
        <Field label="Kind">
          <Select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
            {KINDS.map((k) => <option key={k} value={k}>{k}</option>)}
          </Select>
        </Field>
        <Field label="Order name">
          <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                 placeholder={form.kind === "medication" ? "e.g. Amoxicillin 500mg PO TID" : "e.g. CBC w/ diff"} />
        </Field>
        <Field label="Code (optional)">
          <Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="RxNorm / LOINC / CPT" />
        </Field>
        <Field label="Priority">
          <Select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
            <option value="routine">Routine</option>
            <option value="urgent">Urgent</option>
            <option value="stat">STAT</option>
          </Select>
        </Field>
        <div />
        <div className="md:col-span-2">
          <Field label="Details / instructions">
            <Input value={form.details} onChange={(e) => setForm({ ...form, details: e.target.value })}
                   placeholder="Dose, route, frequency, instructions…" />
          </Field>
        </div>

        {alerts.length > 0 && (
          <div className="md:col-span-2 space-y-2">
            <p className="text-xs uppercase tracking-wider font-bold text-slate-500">Safety alerts</p>
            {alerts.map((a, i) => {
              const tone = a.severity === "block" ? "bg-rose-50 border-rose-300 text-rose-800"
                         : a.severity === "warn" ? "bg-amber-50 border-amber-300 text-amber-800"
                         : "bg-slate-50 border-slate-200 text-slate-700";
              return (
                <div key={i} className={`border-l-4 px-3 py-2 rounded ${tone}`}>
                  <p className="text-sm font-semibold">
                    {a.severity === "block" ? "BLOCK" : a.severity === "warn" ? "WARN" : "INFO"} · {a.code}
                  </p>
                  <p className="text-xs">{a.message}</p>
                </div>
              );
            })}
            {(blocking.length > 0 || alerts.length > 0) && (
              <Field label={blocking.length ? "Override reason (required)" : "Override reason (optional)"}>
                <Input
                  required={blocking.length > 0}
                  minLength={blocking.length ? 10 : 0}
                  value={override}
                  onChange={(e) => setOverride(e.target.value)}
                  placeholder="Justify the override — recorded in the audit log"
                />
              </Field>
            )}
          </div>
        )}

        {error && <div className="md:col-span-2 text-sm text-rose-600">{error}</div>}

        <div className="md:col-span-2 flex justify-end gap-3">
          <Button variant="secondary" type="button" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={busy || (blocking.length > 0 && override.length < 10)}>
            {busy ? "Signing…" : blocking.length ? "Override & Sign" : "Sign order"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
